import { describe, expect, test } from "vitest";
import { addDays, todayInToronto, weekdayOf } from "./dates.ts";
import { habitsMetCheck, isFullDay, recentDays, summarizeHabits, whyHabitRefused, type Habit, type HabitGoal } from "./habits.ts";

const today = "2027-03-03"; // A Wednesday
const done = (habit: Habit, ...dates: string[]) => dates.map((date) => ({ date, habit }));
const summaryOf = (habit: Habit, days: ReturnType<typeof done>, on = today) =>
  summarizeHabits(days, [], on).habits.find((summary) => summary.habit === habit);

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
  expect(summarizeHabits(days, [], today)).toEqual({
    today,
    habits: [
      { habit: "stretching", days: ["2027-03-01"], lastSeven: 1, thisWeek: 1, streak: 0 },
      { habit: "reading", days: ["2027-02-10", "2027-03-02"], lastSeven: 1, thisWeek: 1, streak: 0 },
      { habit: "gym", days: [], lastSeven: 0, thisWeek: 0, streak: 0 },
    ],
    goals: [],
  });
});

test("old days are kept for the calendar, and later ones are left out", () => {
  const days = done("reading", "2025-01-31", "2027-02-01", "2027-03-04");
  expect(summaryOf("reading", days)).toMatchObject({ days: ["2025-01-31", "2027-02-01"], lastSeven: 0, thisWeek: 0 });
});

test.each([
  ["confirmed", true],
  ["none", true],
  ["day-off", true],
  ["skipped", false],
  ["planned", false],
  ["needs-answer", false],
] as const)("when the habits did their part, a day that is %s is full: %s", (state, full) => {
  expect(isFullDay(state, true)).toBe(full);
  expect(isFullDay(state, false)).toBe(false);
});

describe("the habits' part in a full day", () => {
  /** The days of the week from Monday, March 1 that did their part. Each habit is written as a week, such as "x.x.x..". */
  const [mon, tue, wed, thu, fri, sat, sun] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const names = [mon, tue, wed, thu, fri, sat, sun];
  const on = (habit: Habit, week: string, monday = "2027-03-01") =>
    done(habit, ...[...week].flatMap((mark, index) => (mark === "x" ? [addDays(monday, index)] : [])));
  const goal = (habit: Habit, days: number, from = "2027-02-01"): HabitGoal => ({ habit, from, days });
  const met = (days: ReturnType<typeof done>, goals: HabitGoal[]) => {
    const check = habitsMetCheck(summarizeHabits(days, goals, "2027-03-07"));
    return names.filter((_, index) => check(addDays("2027-03-01", index)));
  };
  const every = "xxxxxxx";

  test("is doing each one, until its goal for the week is met", () => {
    const goals = [goal("stretching", 7), goal("reading", 5), goal("gym", 3)];
    const gym = on("gym", "x.x.x..");
    expect(met([...on("stretching", every), ...on("reading", "xxxxx.."), ...gym], goals)).toEqual([mon, wed, fri, sat, sun]);
    // One day of reading fewer, so the weekend still needed it.
    expect(met([...on("stretching", every), ...on("reading", "xxxx..."), ...gym], goals)).toEqual([mon, wed]);
    // A goal of 7 is never met before Sunday, so each day needs it.
    expect(met([...on("stretching", "xxxxxx."), ...on("reading", every), ...gym], goals)).toEqual([mon, wed, fri, sat]);
  });

  test("isn't changed by what is done later in the week", () => {
    const goals = [goal("stretching", 2), goal("reading", 2), goal("gym", 1)];
    const late = [...on("stretching", "x...xx."), ...on("reading", "x...xx."), ...on("gym", "....x..")];
    expect(met(late, goals)).toEqual([fri, sat]);
  });

  test("needs something done that day, even when every goal is met", () => {
    const goals = [goal("stretching", 1), goal("reading", 1), goal("gym", 1)];
    const monday = [...on("stretching", "x......"), ...on("reading", "x......"), ...on("gym", "x......")];
    expect(met(monday, goals)).toEqual([mon]);
    expect(met([...monday, ...on("reading", "..x....")], goals)).toEqual([mon, wed]);
  });

  test("starts over every Monday", () => {
    const goals = [goal("stretching", 7), goal("reading", 3), goal("gym", 3)];
    const lastWeek = [...on("reading", every, "2027-02-22"), ...on("gym", every, "2027-02-22")];
    expect(met([...lastWeek, ...on("stretching", every)], goals)).toEqual([]);
  });

  test("without a goal, is stretching and reading every day, but not the gym", () => {
    const days = [...on("stretching", "xx.x..."), ...on("reading", "x.xx..."), ...on("gym", "...xxx.")];
    expect(met(days, [])).toEqual([mon, thu]);
    // The same when a goal was removed, or only starts next week.
    expect(met(days, (["stretching", "reading", "gym"] as const).flatMap((habit) => [goal(habit, 1), goal(habit, 0, "2027-03-01")]))).toEqual([mon, thu]);
    expect(met(days, (["stretching", "reading", "gym"] as const).map((habit) => goal(habit, 1, "2027-03-08")))).toEqual([mon, thu]);
  });

  test("follows the goal that was in use that week, in whatever order they come", () => {
    const goals = [goal("gym", 1, "2027-03-08"), goal("gym", 2)];
    expect(met([...on("stretching", every), ...on("reading", every), ...on("gym", "x.x....")], goals)).toEqual([mon, wed, thu, fri, sat, sun]);
  });
});

test("every habit is there before anything is logged", () => {
  expect(summarizeHabits([], [], today).habits).toEqual([
    { habit: "stretching", days: [], lastSeven: 0, thisWeek: 0, streak: 0 },
    { habit: "reading", days: [], lastSeven: 0, thisWeek: 0, streak: 0 },
    { habit: "gym", days: [], lastSeven: 0, thisWeek: 0, streak: 0 },
  ]);
});

test("today and earlier can be logged, but not tomorrow, even when it's already tomorrow in UTC", () => {
  const evening = todayInToronto(new Date("2027-03-04T03:30:00Z")); // 10:30 pm on March 3 in Toronto
  expect(whyHabitRefused("2027-03-03", evening)).toBeUndefined();
  expect(whyHabitRefused("2026-01-01", evening)).toBeUndefined();
  expect(whyHabitRefused("2027-03-04", evening)).toMatch("hasn't happened yet");
});

describe("a weekly goal", () => {
  /** The first few days of the weeks that start on these Mondays. */
  const weeks = (...list: [monday: string, count: number][]) =>
    list.flatMap(([monday, count]) => Array.from({ length: count }, (_, i) => ({ date: addDays(monday, i), habit: "reading" as const })));
  const goal = (from: string, days: number, habit: Habit = "reading") => ({ habit, from, days });
  const reading = (days: ReturnType<typeof weeks>, goals: HabitGoal[], on = today) =>
    summarizeHabits(days, goals, on).habits.find(({ habit }) => habit === "reading");
  // Today is Wednesday, March 3, so this week starts on March 1.
  const [w1, w2, w3, now] = ["2027-02-08", "2027-02-15", "2027-02-22", "2027-03-01"] as const;

  test("is counted from Monday, not over the last 7 days", () => {
    expect(reading(weeks([w3, 7], [now, 2]), [goal(w1, 4)])).toMatchObject({ goal: 4, thisWeek: 2, lastSeven: 6 });
  });

  test("is missing when there is none, or when it was removed", () => {
    expect(reading([], [])).not.toHaveProperty("goal");
    expect(reading([], [goal(w1, 3), goal(now, 0)])).not.toHaveProperty("goal");
    expect(reading([], [goal(w1, 3, "stretching")])).not.toHaveProperty("goal");
  });

  test.each([
    ["counts weeks that met it", weeks([w1, 3], [w2, 5], [w3, 3]), [goal(w1, 3)], 3],
    ["adds this week as soon as it's met", weeks([w1, 3], [w2, 3], [w3, 3], [now, 3]), [goal(w1, 3)], 4],
    ["ends at a week that missed it", weeks([w1, 3], [w2, 2], [w3, 3]), [goal("2027-02-01", 3)], 1],
    ["ends at a week with nothing logged", weeks([w1, 3], [w2, 3]), [goal(w1, 3)], 0],
    ["isn't ended by the week the goal was set in", weeks([w1, 1], [w2, 3], [w3, 3]), [goal(w1, 3)], 2],
    ["isn't ended by the week the goal was raised in", weeks([w1, 3], [w2, 3], [w3, 3]), [goal(w1, 3), goal(w3, 5)], 2],
    ["judges each week by the goal it had", weeks([w1, 3], [w2, 3], [w3, 5]), [goal(w1, 3), goal(w3, 5)], 3],
    ["passes over weeks without a goal", weeks([w1, 3], [w3, 3]), [goal(w1, 3), goal(w2, 0), goal(w3, 3)], 2],
    ["starts with the first goal, not before it", weeks([w1, 7], [w2, 7], [w3, 3]), [goal(w3, 3)], 1],
    ["is nothing without a goal", weeks([w1, 7], [w2, 7]), [], 0],
    ["takes the goals in any order", weeks([w1, 3], [w2, 3], [w3, 5]), [goal(w3, 5), goal(w1, 3)], 3],
  ])("the streak %s", (_, days, goals, streak) => {
    expect(reading(days, goals)?.streak).toBe(streak);
  });

  test("a streak is only lost once the week is over", () => {
    const days = weeks([w2, 3], [w3, 3]);
    expect(reading(days, [goal(w2, 3)], "2027-03-07")?.streak).toBe(2); // Sunday, with nothing logged
    expect(reading(days, [goal(w2, 3)], "2027-03-08")?.streak).toBe(0); // Monday
  });
});

test.each([
  [9, undefined],
  [10, 10],
  [49, 25],
  [50, 50],
  [120, 100],
])("after %i days, the milestone is %s", (count, milestone) => {
  const days = Array.from({ length: count }, (_, i) => ({ date: addDays(today, -i), habit: "reading" as const }));
  expect(summaryOf("reading", days)?.milestone).toBe(milestone);
  expect(summaryOf("stretching", days)?.milestone).toBeUndefined();
});
