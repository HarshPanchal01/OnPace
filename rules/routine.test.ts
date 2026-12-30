import { describe, expect, test } from "vitest";
import { addDays, type Day } from "./dates.ts";
import type { HabitDay, HabitGoal } from "./habits.ts";
import { directionOf, summarizeRoutine, type Aim } from "./routine.ts";
import type { WeightPoint } from "./weight.ts";

// A Wednesday. The last eight whole weeks are from Monday, January 4 to Sunday, February 28.
const today = "2027-03-03";
const thisMonday = "2027-03-01";
const mondays = Array.from({ length: 8 }, (_, week) => addDays("2027-01-04", 7 * week));

const point = (date: Day, trend: number): WeightPoint => ({ date, grams: trend, trend });
/** A weight every Monday, going evenly from one trend to another. */
const steps = (from: number, to: number, days = mondays) =>
  days.map((date, index) => point(date, Math.round(from + ((to - from) * index) / (days.length - 1))));
const gym = (monday: Day, days: number): HabitDay[] =>
  Array.from({ length: days }, (_, day) => ({ date: addDays(monday, 2 * day), habit: "gym" }));
const goal = (days: number, from = "2026-12-28"): HabitGoal => ({ habit: "gym", from, days });

const always = [...gym("2026-12-28", 3), ...mondays.flatMap((monday) => gym(monday, 3))];
const falling = steps(81_000, 80_000);

type Facts = { points?: WeightPoint[]; habitDays?: HabitDay[]; habitGoals?: HabitGoal[]; aim?: Aim | undefined; today?: Day };
const routine = (facts: Facts = {}) =>
  summarizeRoutine({ points: falling, habitDays: always, habitGoals: [goal(3)], aim: "down", today, ...facts });
const kind = (facts?: Facts) => routine(facts).answer?.kind;

describe("is the routine working?", () => {
  test("yes, when the gym was kept up and the trend went the right way", () => {
    expect(routine().answer).toEqual({
      kind: "yes",
      weeks: 8,
      gymDays: 24,
      weeksKept: 8,
      from: point("2027-01-04", 81_000),
      to: point("2027-02-22", 80_000),
    });
  });

  test.each<[Aim, to: number, kind: string]>([
    ["down", 80_000, "yes"],
    ["down", 81_000, "not-yet"],
    ["down", 82_000, "not-yet"],
    ["steady", 80_000, "not-yet"],
    ["steady", 81_300, "yes"],
    ["steady", 82_000, "not-yet"],
    ["up", 80_000, "not-yet"],
    ["up", 81_000, "not-yet"],
    ["up", 82_000, "yes"],
  ])("aiming for %s, from 81 kg to %i grams: %s", (aim, to, expected) => {
    expect(kind({ aim, points: steps(81_000, to) })).toBe(expected);
  });

  test("can't tell when the gym wasn't kept up, whichever way the trend went", () => {
    const nowAndThen = [...gym("2026-12-28", 3), ...mondays.flatMap((monday, week) => gym(monday, week < 4 ? 3 : 1))];
    expect(routine({ habitDays: nowAndThen }).answer).toMatchObject({ kind: "cant-tell", weeksKept: 4, gymDays: 16 });
    expect(kind({ habitDays: nowAndThen, points: steps(81_000, 82_000) })).toBe("cant-tell");
  });

  test("an odd week off doesn't matter, so a holiday or an illness doesn't change the answer", () => {
    const withBreak = [...gym("2026-12-28", 3), ...mondays.flatMap((monday, week) => gym(monday, week < 5 ? 3 : 0))];
    expect(routine({ habitDays: withBreak }).answer).toMatchObject({ kind: "yes", weeksKept: 5 });
  });

  test("without a goal, one gym day in a week is enough", () => {
    const once = [...gym("2026-12-28", 1), ...mondays.flatMap((monday) => gym(monday, 1))];
    expect(kind({ habitDays: once })).toBe("cant-tell");
    expect(kind({ habitDays: once, habitGoals: [] })).toBe("yes");
    expect(kind({ habitDays: once, habitGoals: [goal(3), goal(0, "2027-01-04")] })).toBe("yes");
  });

  test("without a goal, a week without a gym day isn't kept", () => {
    const halfTheWeeks = [...gym("2026-12-28", 1), ...mondays.flatMap((monday, week) => gym(monday, week < 4 ? 1 : 0))];
    expect(routine({ habitGoals: [], habitDays: halfTheWeeks }).answer).toMatchObject({ kind: "cant-tell", weeksKept: 4 });
  });

  test("each week is held to the goal it had, and goals for other habits don't matter", () => {
    const twice = [...gym("2026-12-28", 2), ...mondays.flatMap((monday) => gym(monday, 2))];
    const habitGoals = [goal(2), goal(5, "2027-02-15"), { habit: "reading" as const, from: "2026-12-28", days: 7 }];
    expect(routine({ habitDays: twice, habitGoals }).answer).toMatchObject({ kind: "yes", weeksKept: 6 });
  });

  test("other habits don't count as the gym", () => {
    const reading = always.map(({ date }) => ({ date, habit: "reading" as const }));
    expect(routine({ habitDays: reading })).toEqual({ aim: "down", answer: { kind: "no-gym" } });
  });

  test("without an aim there's no answer", () => {
    expect(routine({ aim: undefined })).toEqual({});
  });
});

describe("the weeks it covers", () => {
  test("this week doesn't count until it's over", () => {
    const points = [...falling, point(thisMonday, 90_000), point(today, 95_000)];
    const habitDays = [...always, ...gym(thisMonday, 2)];
    expect(routine({ points, habitDays }).answer).toEqual(routine().answer);
    // The Monday after, the oldest week makes room for it.
    expect(routine({ points, habitDays, today: "2027-03-08" }).answer).toMatchObject({
      kind: "not-yet",
      weeks: 8,
      gymDays: 23,
      from: { date: "2027-01-11" },
      to: { date: today },
    });
  });

  test("the answer is the same from Monday to Sunday", () => {
    for (let day = 0; day < 7; day++) expect(routine({ today: addDays(thisMonday, day) }).answer).toEqual(routine().answer);
  });

  test("older weights and gym days are left out", () => {
    const points = [point("2026-06-01", 95_000), ...falling];
    expect(routine({ points }).answer).toEqual(routine().answer);
  });

  test("weeks before the gym was first logged are left out, and so is the one it started in", () => {
    // First logged on a Wednesday, so the first whole week starts on January 18.
    const late = always.filter(({ date }) => date >= "2027-01-13");
    expect(routine({ habitDays: late }).answer).toMatchObject({ weeks: 6, gymDays: 18, from: { date: "2027-01-18" } });
    const onMonday = always.filter(({ date }) => date >= "2027-01-18");
    expect(routine({ habitDays: onMonday }).answer).toMatchObject({ weeks: 6, from: { date: "2027-01-18" } });
  });

  test("weeks before the first weight are left out for the gym too", () => {
    const answer = routine({ points: falling.slice(3) }).answer;
    expect(answer).toMatchObject({ weeks: 5, gymDays: 15, from: { date: "2027-01-25" } });
  });
});

describe("not enough data yet", () => {
  test("counts the whole weeks with a weight, and needs four", () => {
    expect(routine({ points: [] }).answer).toEqual({ kind: "too-early", weeksSoFar: 0 });
    expect(routine({ points: falling.slice(-3) }).answer).toEqual({ kind: "too-early", weeksSoFar: 3 });
    expect(kind({ points: steps(81_000, 80_000, mondays.slice(-4)) })).toBe("yes");
  });

  test("several weights in one week are one week", () => {
    const oneWeek = Array.from({ length: 7 }, (_, day) => point(addDays("2027-02-22", day), 80_000));
    expect(routine({ points: oneWeek }).answer).toEqual({ kind: "too-early", weeksSoFar: 1 });
  });

  test("the gym started this week", () => {
    expect(routine({ habitDays: gym(thisMonday, 1) }).answer).toEqual({ kind: "too-early", weeksSoFar: 0 });
  });

  test("a week without a weight in between doesn't matter, but none for two whole weeks does", () => {
    expect(kind({ points: falling.filter((_, week) => week !== 3 && week !== 7) })).toBe("yes");
    expect(kind({ points: falling.slice(0, 6) })).toBe("no-recent-weight");
  });

  test("the gym started today", () => {
    expect(kind({ habitDays: [{ date: today, habit: "gym" }] })).toBe("too-early");
  });

  test("the first gym day is never one in the future", () => {
    expect(kind({ habitDays: gym("2027-03-08", 1) })).toBe("no-gym");
  });
});

test.each<[number, Aim]>([
  [-500, "down"],
  [-499, "steady"],
  [0, "steady"],
  [499, "steady"],
  [500, "up"],
])("a change of %i grams is %s", (grams, direction) => {
  expect(directionOf(grams)).toBe(direction);
});

test("a gym day on a Sunday belongs to the week that ends then, in whatever order the days come", () => {
  const sundays = mondays.map((monday): HabitDay => ({ date: addDays(monday, 6), habit: "gym" }));
  const habitDays = [...sundays.toReversed(), ...gym("2026-12-28", 1)];
  expect(routine({ habitDays, habitGoals: [] }).answer).toMatchObject({ weeks: 8, gymDays: 8, weeksKept: 8 });
});
