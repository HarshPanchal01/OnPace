import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { createMiddleware } from "hono/factory";

/**
 * Checks that a request came through Cloudflare Access, signed in as the owner.
 *
 * Access already stops everyone else before they get here. This is the second
 * check, so that switching Access off by mistake doesn't open the API.
 */
export const requireLogin = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  // There is no Access in front of `npm run dev`. The live build leaves this out.
  if (import.meta.env.DEV) return next();

  const { ACCESS_TEAM_DOMAIN, ACCESS_AUD, ALLOWED_EMAIL } = c.env;
  if (!ACCESS_TEAM_DOMAIN || !ACCESS_AUD || !ALLOWED_EMAIL) {
    // Without these, the checks below would be skipped rather than fail.
    throw new Error("A login setting is missing, so every request is refused");
  }

  const token = c.req.header("Cf-Access-Jwt-Assertion");
  if (!token) return c.json({ error: "Sign in first" }, 401);

  let email: unknown;
  try {
    const { payload } = await jwtVerify(token, signingKeys(ACCESS_TEAM_DOMAIN), {
      issuer: ACCESS_TEAM_DOMAIN,
      audience: ACCESS_AUD,
      algorithms: ["RS256"],
      requiredClaims: ["exp"],
    });
    email = payload.email;
  } catch (error) {
    if (!isBadToken(error)) throw error;
    console.warn("Refused a login token:", error.code);
    return c.json({ error: "Sign in again" }, 401);
  }

  if (typeof email !== "string" || !sameEmail(email, ALLOWED_EMAIL)) {
    return c.json({ error: "This account isn't allowed" }, 403);
  }

  return next();
});

/** Cloudflare's public keys. Kept between requests, and fetched again when they change. */
let cachedKeys: { teamDomain: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;

function signingKeys(teamDomain: string) {
  if (cachedKeys?.teamDomain !== teamDomain) {
    const url = new URL("/cdn-cgi/access/certs", teamDomain);
    cachedKeys = { teamDomain, keys: createRemoteJWKSet(url) };
  }
  return cachedKeys.keys;
}

/** False when the keys couldn't be fetched, which is our problem and not the caller's. */
function isBadToken(error: unknown): error is errors.JOSEError {
  return (
    error instanceof errors.JOSEError &&
    !(error instanceof errors.JWKSTimeout) &&
    error.code !== errors.JOSEError.code
  );
}

function sameEmail(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
