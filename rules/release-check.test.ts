import { expect, test } from "vitest";

// Fails on purpose, to check that a failing test stops a release. Undo this commit afterwards.
test("a failing test stops the release", () => {
  expect("released").toBe("stopped");
});
