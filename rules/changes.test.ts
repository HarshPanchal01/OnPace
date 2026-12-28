import { describe, expect, test } from "vitest";
import { choicesFor, clearDaysOff, markDaysOff, whyRangeRefused, whyRefused } from "./changes.ts";
import type { MonthDay } from "./month.ts";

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

describe("the choices offered for a day", () => {
  // Today is Wednesday, February 10, and tracking starts on February 3.
  test.each<[string, MonthDay, string[]]>([
    ["a past day that needs an answer", { date: "2027-02-08", state: "needs-answer" }, ["confirmed", "skipped", "day-off"]],
    ["a past day that wasn't planned", { date: "2027-02-09", state: "none" }, ["confirmed", "day-off"]],
    ["a day before the start date", { date: "2027-02-02", state: "none" }, ["confirmed", "day-off"]],
    ["a past day already confirmed", { date: "2027-02-08", state: "confirmed", entry: "confirmed" }, ["skipped", "day-off"]],
    ["today, when planned", { date: "2027-02-10", state: "planned" }, ["confirmed", "skipped", "day-off"]],
    ["today, when not planned", { date: "2027-02-10", state: "none" }, ["confirmed", "added", "day-off"]],
    ["today, already confirmed", { date: "2027-02-10", state: "confirmed", entry: "confirmed" }, ["skipped", "day-off"]],
    ["a planned day to come", { date: "2027-02-12", state: "planned" }, ["skipped", "day-off"]],
    ["a day to come that isn't planned", { date: "2027-02-11", state: "none" }, ["added", "day-off"]],
    ["a weekend to come", { date: "2027-02-13", state: "none" }, ["added"]],
    ["a past weekend", { date: "2027-02-06", state: "none" }, ["confirmed"]],
    ["a holiday to come", { date: "2027-02-15", state: "day-off", holiday: "Family Day" }, ["added", "skipped"]],
    [
      "a holiday that is now a working day",
      { date: "2027-02-15", state: "planned", entry: "added", holiday: "Family Day" },
      ["skipped"],
    ],
    ["a day off to come", { date: "2027-02-16", state: "day-off", entry: "day-off" }, ["added", "skipped"]],
  ])("%s", (_, day, choices) => {
    expect(choicesFor(day, limits)).toEqual(choices);
  });
});

describe("marking several days off", () => {
  // Friday, February 12 to Thursday, February 18. Monday the 15th is Family Day.
  const days: MonthDay[] = [
    { date: "2027-02-12", state: "confirmed", entry: "confirmed" },
    { date: "2027-02-13", state: "none" },
    { date: "2027-02-14", state: "planned", entry: "added" },
    { date: "2027-02-15", state: "day-off", holiday: "Family Day" },
    { date: "2027-02-16", state: "none" },
    { date: "2027-02-17", state: "skipped", entry: "skipped" },
    { date: "2027-02-18", state: "day-off", entry: "day-off" },
  ];

  test("changes only weekdays that aren't off yet, and keeps confirmed days", () => {
    expect(markDaysOff(days)).toEqual({
      changes: [
        { date: "2027-02-16", entry: "day-off" },
        { date: "2027-02-17", entry: "day-off" },
      ],
      kept: ["2027-02-12"],
    });
  });

  test("turns a holiday that was changed to a working day back into a holiday", () => {
    const changed: MonthDay = { date: "2027-02-15", state: "planned", entry: "added", holiday: "Family Day" };
    expect(markDaysOff([changed]).changes).toEqual([{ date: "2027-02-15", entry: "clear" }]);
  });

  test("can be undone, which leaves every other entry and holiday alone", () => {
    expect(clearDaysOff(days)).toEqual([{ date: "2027-02-18", entry: "clear" }]);
  });

  test("needs the days in order, and not too many", () => {
    expect(whyRangeRefused("2027-02-12", "2027-02-12")).toBeUndefined();
    expect(whyRangeRefused("2027-02-12", "2027-02-11")).toMatch("before the first day");
    expect(whyRangeRefused("2027-01-01", "2027-04-10")).toBeUndefined(); // 100 days
    expect(whyRangeRefused("2027-01-01", "2027-04-11")).toMatch("100 days or fewer");
  });
});
