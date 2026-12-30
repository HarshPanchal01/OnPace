import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError, changeDay, loadBackup, loadMonth } from "./api.ts";

/** Stands in for the clock, so that no test has to wait for the real limit. */
let timer: AbortController;
let limits: number[];

beforeEach(() => {
  timer = new AbortController();
  limits = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(AbortSignal, "timeout").mockImplementation((milliseconds) => {
    limits.push(milliseconds);
    return timer.signal;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const timeIsUp = () => timer.abort(new DOMException("Too slow", "TimeoutError"));
const answerWith = (body: BodyInit, status = 200) => vi.stubGlobal("fetch", async () => new Response(body, { status }));

/** A connection that takes the request and never answers. */
const neverAnswer = () =>
  vi.stubGlobal(
    "fetch",
    (_: string, { signal }: RequestInit) =>
      new Promise((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason))),
  );

test("a save on a dead connection gives up after 15 seconds, and says so", async () => {
  neverAnswer();
  const saving = expect(changeDay("2027-02-10", "confirmed")).rejects.toThrow("Couldn't reach OnPace");
  expect(limits).toEqual([15_000]);
  timeIsUp();
  await saving;
});

test("so does an answer that stops halfway", async () => {
  answerWith(
    new ReadableStream({
      start(answer) {
        answer.enqueue(new TextEncoder().encode('{"month":'));
        timer.signal.addEventListener("abort", () => answer.error(timer.signal.reason));
      },
    }),
  );
  const loading = expect(loadMonth("2027-02")).rejects.toThrow("Couldn't reach OnPace");
  timeIsUp();
  await loading;
});

test("a backup gets longer, because it's much larger", async () => {
  answerWith("{}");
  await loadBackup();
  expect(limits).toEqual([60_000]);
});

test("a request the page no longer needs isn't reported as a lost connection", async () => {
  neverAnswer();
  const request = new AbortController();
  const loading = loadMonth("2027-02", request.signal).catch((error) => error);
  request.abort();
  expect(await loading).not.toBeInstanceOf(ApiError);
});

test("an answer that isn't JSON is explained", async () => {
  answerWith("<h1>Sign in</h1>", 401);
  await expect(loadMonth("2027-02")).rejects.toMatchObject({ code: "signed-out" });
  answerWith("<h1>Error</h1>", 500);
  await expect(loadMonth("2027-02")).rejects.toThrow("Something went wrong");
});
