import { env } from "cloudflare:workers";
import { base64url, exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import app from "./index.ts";

/**
 * These tests make their own signing keys and stand in for the address where Cloudflare publishes its own.
 * Everything else is the real check, on the real app.
 */

type Keys = Awaited<ReturnType<typeof generateKeyPair>>;

const AUD = "made-up-audience";
const OWNER = "owner@example.com";
// An address the API doesn't have, so that an answer of 404 means the login let the request through.
const NOWHERE = "/api/nowhere";

let cloudflare: Keys;
let stranger: Keys;
let teamDomain: string;
let published: () => Promise<Response>;
let teams = 0;

beforeAll(async () => {
  [cloudflare, stranger] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256")]);
});

beforeEach(() => {
  // The other API tests rely on the check being skipped, as it is in `npm run dev`. Here it has to run.
  vi.stubEnv("DEV", false);
  // The keys are kept between requests, so a new team in each test starts without any.
  teamDomain = `https://team-${++teams}.example.com`;
  published = () => publish(["key-1", cloudflare]);
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== `${teamDomain}/cdn-cgi/access/certs`) throw new Error(`Unexpected request to ${url}`);
    return published();
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function publish(...keys: [kid: string, Keys][]) {
  const list = keys.map(async ([kid, { publicKey }]) => ({ ...(await exportJWK(publicKey)), kid, alg: "RS256", use: "sig" }));
  return Response.json({ keys: await Promise.all(list) });
}

const now = () => Math.floor(Date.now() / 1000);
/** What Cloudflare says about the owner. A claim set to undefined is left out. */
const claims = (changes: JWTPayload = {}): JWTPayload => ({ iss: teamDomain, aud: [AUD], email: OWNER, iat: now(), exp: now() + 3600, ...changes });
const sign = (payload = claims(), { privateKey } = cloudflare, kid = "key-1") =>
  new SignJWT(payload).setProtectedHeader({ alg: "RS256", kid }).sign(privateKey);

async function open(token?: string, settings: Partial<Env> = {}, path = NOWHERE, method = "GET") {
  const headers: Record<string, string> = token === undefined ? {} : { "Cf-Access-Jwt-Assertion": token };
  const login = { ACCESS_TEAM_DOMAIN: teamDomain, ACCESS_AUD: AUD, ALLOWED_EMAIL: OWNER };
  return (await app.request(path, { method, headers }, { ...env, ...login, ...settings })).status;
}

describe("the owner", () => {
  test("gets in with a token from Cloudflare", async () => {
    expect(await open(await sign())).toBe(404);
  });

  test("gets in when the email is written with other capitals or spaces", async () => {
    expect(await open(await sign(claims({ email: "Owner@Example.com" })), { ALLOWED_EMAIL: ` ${OWNER} ` })).toBe(404);
  });

  test("still gets in after Cloudflare changes its keys", async () => {
    expect(await open(await sign())).toBe(404);
    published = () => publish(["key-2", stranger]);
    // The keys aren't fetched again straight away, so that bad tokens can't cause a flood of requests.
    vi.useFakeTimers({ now: Date.now() + 60_000, toFake: ["Date"] });
    expect(await open(await sign(claims(), stranger, "key-2"))).toBe(404);
  });
});

describe("without a good token", () => {
  test("every address in the API is refused", async () => {
    const routes = app.routes.filter(({ method }) => method !== "ALL");
    expect(routes.length).toBeGreaterThan(15);
    for (const { method, path } of routes) expect([method, path, await open(undefined, {}, path, method)]).toEqual([method, path, 401]);
  });

  test("signed by someone else, it's refused", async () => {
    expect(await open(await sign(claims(), stranger))).toBe(401);
    expect(await open(await sign(claims(), stranger, "key-of-a-stranger"))).toBe(401);
  });

  test("changed after it was signed, it's refused", async () => {
    const [header, , signature] = (await sign(claims({ email: "someone@example.com" }))).split(".");
    expect(await open([header, base64url.encode(JSON.stringify(claims())), signature].join("."))).toBe(401);
  });

  test("not signed at all, it's refused", async () => {
    const part = (value: object) => base64url.encode(JSON.stringify(value));
    expect(await open(`${part({ alg: "none" })}.${part(claims())}.`)).toBe(401);
  });

  test("signed with the public key as if it were a password, it's refused", async () => {
    const password = new TextEncoder().encode(JSON.stringify(await exportJWK(cloudflare.publicKey)));
    expect(await open(await new SignJWT(claims()).setProtectedHeader({ alg: "HS256", kid: "key-1" }).sign(password))).toBe(401);
  });

  test.each<[string, () => JWTPayload]>([
    ["that has expired", () => ({ iat: now() - 7200, exp: now() - 60 })],
    ["that never expires", () => ({ exp: undefined })],
    ["that isn't valid yet", () => ({ nbf: now() + 3600 })],
    ["for another app", () => ({ aud: ["another-app"] })],
    ["for no app", () => ({ aud: undefined })],
    ["from another team", () => ({ iss: "https://another-team.example.com" })],
  ])("one %s is refused", async (_, changes) => {
    expect(await open(await sign(claims(changes())))).toBe(401);
  });

  test.each(["", "hello", "a.b.c"])("%j is refused", async (token) => {
    expect(await open(token)).toBe(401);
  });
});

test.each([
  ["someone else's", "someone@example.com"],
  ["one that only contains the owner's", `${OWNER}.example.net`],
  ["an empty", ""],
  ["no", undefined],
])("a good token with %s email is refused", async (_, email) => {
  expect(await open(await sign(claims({ email })))).toBe(403);
});

describe("when the check itself can't be done, the owner is refused too", () => {
  test.each(["ACCESS_TEAM_DOMAIN", "ACCESS_AUD", "ALLOWED_EMAIL"])("without the setting %s", async (name) => {
    expect(await open(await sign(), { [name]: "" })).toBe(500);
    expect(await open(await sign(), { [name]: undefined })).toBe(500);
  });

  test("while Cloudflare's keys can't be reached", async () => {
    published = () => Promise.reject(new TypeError("No connection"));
    expect(await open(await sign())).toBe(500);
  });

  test("while Cloudflare answers with an error", async () => {
    published = async () => new Response("Down", { status: 503 });
    expect(await open(await sign())).toBe(500);
  });
});
