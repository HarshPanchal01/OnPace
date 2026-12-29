import { expect, test } from "vitest";
import { todayInToronto, weekdayOf } from "./dates.ts";
import { recentDays, summarizeHabits, whyHabitRefused, type Habit } from "./habits.ts";

const today = "2027-03-03"; // A Wednesday
const done = (habit: Habit, ...dates: string[]) => dates.map((date) => ({ date, habit }));
const summaryOf = (habit: Habit, days: ReturnType<typeof done>, on = today) =>
  summarizeHabits(days, on).habits.find((summary) => summary.habit === habit);

test.each([
  ["a Monday", "2027-03-01", "2027-02-01", "2027-03-07"],
  ["a Wednesday", "2027-03-03", "2027-02-01", "2027-03-07"],
  ["a Sunday", "2027-03-07", "2027-02-01", "2027-03-07"],
  ["the next Monday", "2027-03-08", "2027-02-08", "2027-03-14"],
  ["a day early in the year", "2027-01-01", "2026-11-30", "2027-01-03"],
])("on %s, the recent weeks are five whole weeks ending with this one", (_, day, first, last) => {
  const days = recentDays(day);
  expect(days).toHaveLength(35);
  expect([days[0], days.at(-1)]).toEqual([first, last]);
  expect(weekdayOf(days[0]!)).toBe(1);
});

test("the last 7 days include today and the 6 before it", () => {
  const days = done("stretching", "2027-02-24", "2027-02-25", "2027-03-02", "2027-03-03");
  expect(summaryOf("stretching", days)?.lastSeven).toBe(3); // February 24 is the eighth day back
});

test("a day without a tap today still counts the 6 days before it", () => {
  expect(summaryOf("reading", done("reading", "2027-02-25", "2027-03-02"))?.lastSeven).toBe(2);
});

test("each habit has only its own days, oldest first", () => {
  const days = [...done("reading", "2027-03-02", "2027-02-10"), ...done("stretching", "2027-03-01")];
  expect(summarizeHabits(days, today)).toEqual({
    today,
    habits: [
      { habit: "stretching", days: ["2027-03-01"], lastSeven: 1 },
      { habit: "reading", days: ["2027-02-10", "2027-03-02"], lastSeven: 1 },
    ],
  });
});

test("days outside the recent weeks are left out", () => {
  expect(summaryOf("reading", done("reading", "2027-01-31", "2027-02-01", "2027-03-04"))?.days).toEqual(["2027-02-01"]);
});

test("both habits are there before anything is logged", () => {
  expect(summarizeHabits([], today).habits).toEqual([
    { habit: "stretching", days: [], lastSeven: 0 },
    { habit: "reading", days: [], lastSeven: 0 },
  ]);
});

test("today and earlier can be logged, but not tomorrow, even when it's already tomorrow in UTC", () => {
  const evening = todayInToronto(new Date("2027-03-04T03:30:00Z")); // 10:30 pm on March 3 in Toronto
  expect(whyHabitRefused("2027-03-03", evening)).toBeUndefined();
  expect(whyHabitRefused("2026-01-01", evening)).toBeUndefined();
  expect(whyHabitRefused("2027-03-04", evening)).toMatch("hasn't happened yet");
});
