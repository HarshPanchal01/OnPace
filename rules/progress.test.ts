import { describe, expect, test } from "vitest";
import { addMonths, daysInMonth, isWeekend, weekdayOf, type Day, type Month } from "./dates.ts";
import { summarizeMonth, type Entry, type Facts } from "./month.ts";
import { nextStep, rewardsSoFar } from "./progress.ts";

type Changes = Partial<Omit<Facts, "entries">> & { entries?: Record<Day, Entry> };

/** A Monday, Wednesday and Friday plan with Tuesday, Wednesday and Thursday as target days. */
const factsWith = ({ entries = {}, ...rest }: Changes = {}): Facts => ({
  today: "2027-02-01",
  plans: [{ from: "2027-01-01", weeklyPlan: [1, 3, 5], targetDays: [2, 3, 4] }],
  startDate: "2027-01-01",
  entries: new Map(Object.entries(entries)),
  ...rest,
});

const mark = (entry: Entry, days: Day[]): Record<Day, Entry> => Object.fromEntries(days.map((day) => [day, entry]));
const weekdays = (month: Month) => daysInMonth(month).filter((day) => !isWeekend(day));

/** In on every target day, so the target is met exactly. */
const met = (month: Month) => mark("confirmed", weekdays(month).filter((day) => [2, 3, 4].includes(weekdayOf(day))));
/** Every day answered, and none of them in the office. */
const missed = (month: Month) => mark("skipped", weekdays(month));
const monthOff = (month: Month) => mark("day-off", weekdays(month));

describe("the next step", () => {
  const step = (month: Month, changes: Changes) => {
    const facts = factsWith(changes);
    return nextStep(summarizeMonth({ ...facts, month }), month, facts);
  };

  test("counts the days left when the plan is enough", () => {
    expect(step("2027-01", { today: "2027-01-01" })).toEqual({ kind: "finish", days: 12 });
    const entries = mark("confirmed", ["2027-01-04", "2027-01-06"]);
    expect(step("2027-01", { today: "2027-01-07", entries })).toEqual({ kind: "finish", days: 10 });
  });

  test("counts the days to add when the plan is short", () => {
    expect(step("2027-02", { today: "2027-02-01" })).toEqual({ kind: "plan", days: 1 });
  });

  test("is missing once the target is met", () => {
    expect(step("2027-02", { today: "2027-02-26", entries: met("2027-02") })).toBeUndefined();
  });

  test("is only for the current month", () => {
    expect(step("2027-01", { today: "2027-02-01" })).toBeUndefined();
    expect(step("2027-03", { today: "2027-02-01" })).toBeUndefined();
  });

  test("waits for the answers when the month is short", () => {
    expect(step("2027-02", { today: "2027-02-02" })).toBeUndefined();
  });

  describe("at the end of a short month", () => {
    // February ends on a Sunday. Three weekdays are left, and the month is short by 2.
    const february = { ...missed("2027-02"), ...mark("confirmed", weekdays("2027-02").slice(0, 10)) };
    const today = "2027-02-24";

    test("suggests days that are still free, even if they were skipped before", () => {
      expect(step("2027-02", { today, entries: february })).toEqual({ kind: "plan", days: 2 });
    });

    test("says nothing when too few days are left, without counting the weekend", () => {
      expect(step("2027-02", { today: "2027-02-26", entries: february })).toBeUndefined();
    });

    test("never suggests a day off", () => {
      // Taking Friday off doesn't lower the target. Two days are left for the two that are missing.
      const fridayOff = { ...february, ...mark("day-off", ["2027-02-26"]) };
      expect(step("2027-02", { today, entries: fridayOff })).toEqual({ kind: "plan", days: 2 });
      expect(step("2027-02", { today: "2027-02-25", entries: fridayOff })).toBeUndefined();
    });
  });

  test("never suggests a day before the start date, which can't be planned", () => {
    const plans = [{ from: "2027-02-25", weeklyPlan: [], targetDays: [4] }] as const;
    // The target is four Thursdays, and only Thursday the 25th and Friday the 26th can be planned.
    expect(step("2027-02", { today: "2027-02-01", startDate: "2027-02-25", plans })).toBeUndefined();
    expect(step("2027-02", { today: "2027-02-01", startDate: "2027-02-23", plans })).toEqual({ kind: "plan", days: 4 });
  });
});

describe("the streak", () => {
  const streak = (changes: Changes) => rewardsSoFar(factsWith(changes)).streak;

  test("counts the months that met their target", () => {
    expect(streak({ today: "2027-04-01", entries: { ...met("2027-01"), ...met("2027-02"), ...met("2027-03") } })).toBe(3);
  });

  test("starts again after a missed month", () => {
    expect(streak({ today: "2027-04-01", entries: { ...met("2027-01"), ...missed("2027-02"), ...met("2027-03") } })).toBe(1);
    expect(streak({ today: "2027-03-01", entries: { ...met("2027-01"), ...missed("2027-02") } })).toBe(0);
  });

  test("counts the current month once its target is met, and never breaks because of it", () => {
    const january = met("2027-01");
    expect(streak({ today: "2027-02-28", entries: { ...january, ...met("2027-02") } })).toBe(2);
    expect(streak({ today: "2027-02-28", entries: { ...january, ...missed("2027-02") } })).toBe(1);
    expect(streak({ today: "2027-03-01", entries: { ...january, ...missed("2027-02") } })).toBe(0);
  });

  test("isn't broken by a vacation, which lowers the target", () => {
    const twoWeeksOff = mark("day-off", weekdays("2027-02").slice(0, 10));
    const entries = { ...met("2027-01"), ...met("2027-02"), ...twoWeeksOff, ...met("2027-03") };
    expect(streak({ today: "2027-04-01", entries })).toBe(3);
  });

  test("passes over a whole month off", () => {
    const entries = { ...met("2027-01"), ...monthOff("2027-02"), ...met("2027-03") };
    expect(streak({ today: "2027-04-01", entries })).toBe(2);
    expect(streak({ today: "2027-03-01", entries: monthOff("2027-02"), startDate: "2027-02-01" })).toBe(0);
  });

  test("waits for a past month whose answers could still meet the target", () => {
    // February's plan has 11 days for a target of 12, so one more day in makes the answers matter.
    const open = mark("confirmed", ["2027-02-02"]);
    const entries = { ...met("2027-01"), ...open, ...met("2027-03") };
    expect(streak({ today: "2027-04-01", entries })).toBe(2);
    // Without it, no answer could be enough.
    expect(streak({ today: "2027-04-01", entries: { ...met("2027-01"), ...met("2027-03") } })).toBe(1);
  });

  test("isn't broken by a first month that started partway through, but counts it if it's met", () => {
    const startDate = "2027-01-18";
    const today = "2027-03-01";
    expect(streak({ startDate, today, entries: { ...missed("2027-01"), ...met("2027-02") } })).toBe(1);
    expect(streak({ startDate, today, entries: { ...met("2027-01"), ...met("2027-02") } })).toBe(2);
  });

  test("treats a first month as whole if only a weekend came before the start", () => {
    // May 2027 begins on a Saturday.
    const entries = { ...missed("2027-05"), ...met("2027-06") };
    expect(streak({ startDate: "2027-05-03", today: "2027-06-30", entries })).toBe(1);
    expect(streak({ startDate: "2027-05-03", today: "2027-06-01", entries: missed("2027-05") })).toBe(0);
    const before = { ...met("2027-04"), ...entries };
    expect(streak({ startDate: "2027-04-01", today: "2027-06-30", entries: before })).toBe(1);
  });

  test("is 0 before tracking starts", () => {
    expect(streak({ startDate: "2027-05-01", today: "2027-02-01" })).toBe(0);
  });

  test("changes when an old day is corrected", () => {
    const entries = { ...met("2027-01"), ...met("2027-02"), ...met("2027-03") };
    const corrected = { ...entries, ...mark("skipped", ["2027-02-02"]), ...mark("skipped", ["2027-02-01"]) };
    // Every other planned day in February is answered too, so nothing is left that could make up for it.
    const answered = { ...missed("2027-02"), ...corrected };
    expect(streak({ today: "2027-04-01", entries })).toBe(3);
    expect(streak({ today: "2027-04-01", entries: answered })).toBe(1);
  });
});

describe("milestones", () => {
  const milestones = (changes: Changes) => rewardsSoFar(factsWith(changes)).milestones;

  /** Only the count matters here, so the days are simply one after another. */
  const daysIn = (count: number) =>
    mark("confirmed", Array.from({ length: 12 }, (_, i) => daysInMonth(addMonths("2027-01", i))).flat().slice(0, count));

  test.each([
    [9, undefined],
    [10, 10],
    [24, 10],
    [25, 25],
    [49, 25],
    [50, 50],
    [99, 50],
    [100, 100],
    [149, 100],
    [150, 150],
  ])("%i office days reach %s", (count, expected) => {
    expect(milestones({ today: "2027-12-31", entries: daysIn(count) }).officeDays).toBe(expected);
  });

  test("only confirmed days count", () => {
    const entries = { ...daysIn(9), ...mark("added", ["2027-11-01"]), ...mark("skipped", ["2027-11-02"]) };
    expect(milestones({ today: "2027-12-31", entries }).officeDays).toBeUndefined();
  });

  test.each([
    [0, undefined],
    [1, 1],
    [5, 1],
    [6, 6],
    [11, 6],
    [12, 12],
  ])("%i months on target reach %s", (count, expected) => {
    const months = Array.from({ length: count }, (_, index) => addMonths("2027-01", index));
    const entries = Object.assign({}, ...months.map(met));
    expect(milestones({ today: "2027-12-31", entries }).months).toBe(expected);
  });

  test("months on target stay after a missed one, unlike the streak", () => {
    const entries = { ...met("2027-01"), ...missed("2027-02") };
    expect(rewardsSoFar(factsWith({ today: "2027-03-01", entries }))).toMatchObject({ streak: 0, milestones: { months: 1 } });
  });
});
