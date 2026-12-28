import { expect, test } from "vitest";
import { whyRefused } from "./changes.ts";

const limits = { today: "2027-02-10", startDate: "2027-02-03" };

test("a day can be confirmed up to and including today", () => {
  expect(whyRefused("confirmed", "2027-02-09", limits)).toBeUndefined();
  expect(whyRefused("confirmed", "2027-02-10", limits)).toBeUndefined();
  expect(whyRefused("confirmed", "2027-02-11", limits)).toMatch("hasn't happened yet");
});

test("a day can be planned from the start date, but not before it", () => {
  expect(whyRefused("added", "2027-02-02", limits)).toMatch("before tracking starts on 2027-02-03");
  expect(whyRefused("added", "2027-02-03", limits)).toBeUndefined();
});

test("a day before the start date can still be confirmed, because it happened", () => {
  expect(whyRefused("confirmed", "2027-02-02", limits)).toBeUndefined();
});

test("only weekdays can be days off", () => {
  expect(whyRefused("day-off", "2027-02-12", limits)).toBeUndefined(); // Friday
  expect(whyRefused("day-off", "2027-02-13", limits)).toMatch("Only weekdays"); // Saturday
  expect(whyRefused("day-off", "2027-02-14", limits)).toMatch("Only weekdays"); // Sunday
});

test("a weekend can be planned or confirmed by hand", () => {
  expect(whyRefused("added", "2027-02-13", limits)).toBeUndefined();
  expect(whyRefused("confirmed", "2027-02-06", limits)).toBeUndefined();
});

test("a future day can be skipped or taken off", () => {
  expect(whyRefused("skipped", "2027-02-15", limits)).toBeUndefined();
  expect(whyRefused("day-off", "2027-02-15", limits)).toBeUndefined();
});
