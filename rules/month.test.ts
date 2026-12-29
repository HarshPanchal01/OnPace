import { describe, expect, test } from "vitest";
import type { Day } from "./dates.ts";
import {
  describeDays,
  headline,
  percentDone,
  summarizeMonth,
  unansweredDays,
  type Entry,
  type Facts,
  type MonthInput,
} from "./month.ts";
import type { PlanWeekday } from "./plans.ts";

const MON_WED_FRI = [1, 3, 5] as const;
const TUE_WED_THU = [2, 3, 4] as const;

/** A month with a Monday, Wednesday and Friday plan, seen from its first day. */
function summarize(
  month: string,
  { entries = {}, ...rest }: Partial<Omit<MonthInput, "entries">> & { entries?: Record<Day, Entry> } = {},
) {
  return summarizeMonth({
    month,
    today: `${month}-01`,
    plans: [{ from: "2027-01-01", weeklyPlan: MON_WED_FRI, targetDays: TUE_WED_THU }],
    startDate: "2027-01-01",
    entries: new Map(Object.entries(entries)),
    ...rest,
  });
}

const stateOn = (summary: ReturnType<typeof summarize>, date: Day) =>
  summary.days.find((day) => day.date === date)?.state;

/** Gives the same entry to several days. */
const mark = (entry: Entry, ...days: Day[]): Record<Day, Entry> =>
  Object.fromEntries(days.map((day) => [day, entry]));

describe("the examples in SPEC.md", () => {
  test.each([
    ["2027-01", 12, 12],
    ["2027-02", 12, 11],
    ["2027-03", 14, 13],
    ["2027-04", 13, 13],
    ["2027-05", 12, 12],
    ["2027-06", 14, 13],
    ["2027-07", 12, 13],
    ["2027-08", 13, 12],
    ["2027-09", 14, 12],
    ["2027-10", 12, 12],
    ["2027-11", 13, 13],
    ["2027-12", 13, 13],
  ])("%s has target %i and %i planned", (month, target, planned) => {
    expect(summarize(month)).toMatchObject({ target, planned });
  });

  test("the headline on February 1", () => {
    expect(headline(summarize("2027-02"))).toBe("0 done, 11 planned, target 12: short by 1");
  });

  test("three days off turn 7 out of 12 into 7 out of 9", () => {
    const summary = summarize("2027-02", {
      today: "2027-02-28",
      entries: {
        ...mark("confirmed", "2027-02-01", "2027-02-03", "2027-02-05", "2027-02-08"),
        ...mark("confirmed", "2027-02-10", "2027-02-12", "2027-02-17"),
        ...mark("day-off", "2027-02-23", "2027-02-24", "2027-02-25"),
        ...mark("skipped", "2027-02-19", "2027-02-22", "2027-02-26"),
      },
    });
    expect(summary).toMatchObject({ done: 7, target: 9, needAnswer: 0 });
    expect(headline(summary)).toBe("7 done, 0 planned, target 9: short by 2");
  });
});

describe("the state of a day", () => {
  test("a planned day is planned up to and including today, then needs an answer", () => {
    expect(stateOn(summarize("2027-02", { today: "2027-02-03" }), "2027-02-03")).toBe("planned");
    expect(stateOn(summarize("2027-02", { today: "2027-02-04" }), "2027-02-03")).toBe("needs-answer");
  });

  test("a day outside the plan is never asked about", () => {
    expect(stateOn(summarize("2027-02", { today: "2027-02-28" }), "2027-02-02")).toBe("none");
  });

  test("a day added by hand is planned, then needs an answer", () => {
    const entries = mark("added", "2027-02-04");
    expect(stateOn(summarize("2027-02", { entries }), "2027-02-04")).toBe("planned");
    expect(stateOn(summarize("2027-02", { entries, today: "2027-02-05" }), "2027-02-04")).toBe("needs-answer");
  });

  test("days before the start date are never planned or asked about", () => {
    const summary = summarize("2027-02", { startDate: "2027-02-10", today: "2027-02-11" });
    expect(stateOn(summary, "2027-02-08")).toBe("none");
    expect(stateOn(summary, "2027-02-10")).toBe("needs-answer");
    expect(summary.needAnswer).toBe(1);
  });

  test("a new plan leaves days with an entry alone", () => {
    const entries = {
      ...mark("confirmed", "2027-02-08"),
      ...mark("skipped", "2027-02-10"),
      ...mark("added", "2027-02-11"),
      ...mark("day-off", "2027-02-17"),
    };
    const states = (weekdays: readonly PlanWeekday[]) => {
      const plans = [{ from: "2027-02-08", weeklyPlan: weekdays, targetDays: TUE_WED_THU }];
      const summary = summarize("2027-02", { entries, plans, today: "2027-02-08" });
      return Object.keys(entries).map((date) => stateOn(summary, date));
    };
    expect(states([2])).toEqual(["confirmed", "skipped", "planned", "day-off"]);
    expect(states([2])).toEqual(states(MON_WED_FRI));
  });

  test("a new plan partway through a month changes neither the questions nor the days before it", () => {
    const plans = [
      { from: "2027-02-01", weeklyPlan: MON_WED_FRI, targetDays: TUE_WED_THU },
      { from: "2027-02-10", weeklyPlan: [2, 4] as const, targetDays: TUE_WED_THU },
    ];
    const summary = summarize("2027-02", { plans, today: "2027-02-10" });
    expect(stateOn(summary, "2027-02-08")).toBe("needs-answer"); // Monday, in the old plan
    expect(stateOn(summary, "2027-02-09")).toBe("none"); // Tuesday, only in the new plan
    expect(stateOn(summary, "2027-02-10")).toBe("none"); // Wednesday, no longer in the plan
    expect(stateOn(summary, "2027-02-11")).toBe("planned"); // Thursday
  });
});

describe("days that need an answer", () => {
  const facts = (rest: Partial<Facts> = {}): Facts => ({
    today: "2027-02-04",
    plans: [{ from: "2027-01-01", weeklyPlan: MON_WED_FRI, targetDays: TUE_WED_THU }],
    startDate: "2027-01-27",
    entries: new Map(),
    ...rest,
  });

  test("come from every month since the start date, oldest first", () => {
    expect(unansweredDays(facts())).toEqual(["2027-01-27", "2027-01-29", "2027-02-01", "2027-02-03"]);
  });

  test("leave out today, and days that have been answered", () => {
    const entries = new Map(Object.entries({ ...mark("confirmed", "2027-01-27"), ...mark("skipped", "2027-02-01") }));
    expect(unansweredDays(facts({ entries, today: "2027-02-03" }))).toEqual(["2027-01-29"]);
  });

  test("include a weekend day added by hand", () => {
    const entries = new Map(Object.entries(mark("added", "2027-01-30")));
    expect(unansweredDays(facts({ entries }))).toContain("2027-01-30");
  });

  test("are none before tracking has started", () => {
    expect(unansweredDays(facts({ startDate: "2027-02-04" }))).toEqual([]);
    expect(unansweredDays(facts({ startDate: "2027-03-01" }))).toEqual([]);
  });

  test("go back a year at most", () => {
    const questions = unansweredDays(facts({ startDate: "2020-01-01" }));
    expect(questions[0]).toBe("2026-02-04"); // A Wednesday, 365 days earlier
  });
});

test("days across a new year get each year's holidays", () => {
  const days = describeDays(["2026-12-25", "2027-01-01"], {
    today: "2026-12-01",
    plans: [],
    startDate: "2026-12-01",
    entries: new Map(),
  });
  expect(days.map((day) => day.holiday)).toEqual(["Christmas Day", "New Year's Day"]);
});

describe("what counts", () => {
  test("a day off lowers the target only on a Tuesday, Wednesday or Thursday", () => {
    const targetWithDayOff = (day: Day) => summarize("2027-02", { entries: mark("day-off", day) }).target;
    expect(targetWithDayOff("2027-02-08")).toBe(12); // Monday
    expect(targetWithDayOff("2027-02-09")).toBe(11); // Tuesday
    expect(targetWithDayOff("2027-02-10")).toBe(11); // Wednesday
    expect(targetWithDayOff("2027-02-11")).toBe(11); // Thursday
    expect(targetWithDayOff("2027-02-12")).toBe(12); // Friday
  });

  test("any day in the office counts, even a weekend", () => {
    const entries = mark("confirmed", "2027-02-05", "2027-02-06");
    expect(summarize("2027-02", { entries }).done).toBe(2);
  });

  test("a skipped day leaves the target alone", () => {
    const summary = summarize("2027-02", { entries: mark("skipped", "2027-02-03") });
    expect(summary).toMatchObject({ target: 12, planned: 10, done: 0 });
  });

  test("unanswered days count as nothing", () => {
    const summary = summarize("2027-02", { today: "2027-02-28" });
    expect(summary).toMatchObject({ done: 0, planned: 0, needAnswer: 11 });
  });
});

describe("a target set by other weekdays", () => {
  const MON_TO_THU = [1, 2, 3, 4] as const;
  const plans = [
    { from: "2027-01-01", weeklyPlan: MON_WED_FRI, targetDays: TUE_WED_THU },
    { from: "2027-03-01", weeklyPlan: MON_TO_THU, targetDays: MON_TO_THU },
  ];

  test("counts from the day it starts, and leaves earlier months alone", () => {
    expect(summarize("2027-02", { plans })).toMatchObject({ target: 12, planned: 11 });
    // Five Mondays, five Tuesdays, five Wednesdays and four Thursdays.
    expect(summarize("2027-03", { plans })).toMatchObject({ target: 19, planned: 19 });
  });

  test("can start partway through a month, and each day follows the rule it had", () => {
    const halfway = [plans[0]!, { ...plans[1]!, from: "2027-03-15" }];
    // Three Mondays more than the 14 of a whole month of Tuesdays to Thursdays: the 15th, 22nd and 29th.
    expect(summarize("2027-03", { plans: halfway }).target).toBe(17);
  });

  test("is lowered by a day off or a holiday on any of them", () => {
    expect(summarize("2027-03", { plans, entries: mark("day-off", "2027-03-08") }).target).toBe(18);
    // Five Mondays less Victoria Day, then four each of Tuesdays, Wednesdays and Thursdays.
    expect(summarize("2027-05", { plans }).target).toBe(16);
  });
});

describe("overriding a public holiday", () => {
  test("a holiday given on the Friday instead of the Thursday", () => {
    const summary = summarize("2027-07", {
      entries: { ...mark("added", "2027-07-01"), ...mark("day-off", "2027-07-02") },
    });
    expect(stateOn(summary, "2027-07-01")).toBe("planned");
    expect(stateOn(summary, "2027-07-02")).toBe("day-off");
    // Thursday counts towards the target again, and a Friday off doesn't lower it.
    expect(summary).toMatchObject({ target: 13, planned: 13 });
  });

  test("working on a holiday counts as done and restores the target", () => {
    const summary = summarize("2027-07", { entries: mark("confirmed", "2027-07-01") });
    expect(summary).toMatchObject({ done: 1, target: 13 });
  });

  test("skipping a holiday makes it a normal day not worked", () => {
    const summary = summarize("2027-07", { entries: mark("skipped", "2027-07-01") });
    expect(summary).toMatchObject({ done: 0, target: 13 });
  });

  test("the holiday's name is kept, so the page can still show it", () => {
    const summary = summarize("2027-07", { entries: mark("confirmed", "2027-07-01") });
    expect(summary.days[0]).toEqual({
      date: "2027-07-01",
      state: "confirmed",
      entry: "confirmed",
      holiday: "Canada Day",
    });
  });
});

describe("how much of the target is done", () => {
  test.each([
    [0, 14, 0],
    [12, 14, 86],
    [14, 14, 100],
    [15, 14, 107],
  ])("%i of %i days is %i%%", (done, target, percent) => {
    expect(percentDone(done, target)).toBe(percent);
  });

  test("a month that asks for no days is complete", () => {
    expect(percentDone(0, 0)).toBe(100);
    expect(percentDone(2, 0)).toBe(100);
  });
});

describe("the headline", () => {
  const everyPlannedDay = ["01", "03", "05", "08", "10", "12", "17", "19", "22", "24", "26"].map((d) => `2027-02-${d}`);

  test("on pace when done plus planned reaches the target", () => {
    const summary = summarize("2027-02", { entries: mark("added", "2027-02-04") });
    expect(headline(summary)).toBe("0 done, 12 planned, target 12: on pace");
  });

  test("target met once enough days are confirmed", () => {
    const summary = summarize("2027-02", {
      today: "2027-02-28",
      entries: mark("confirmed", ...everyPlannedDay, "2027-02-25"),
    });
    expect(headline(summary)).toBe("12 done, 0 planned, target 12: target met");
  });

  test("says how many days need an answer", () => {
    expect(headline(summarize("2027-02", { today: "2027-02-02" }))).toBe(
      "0 done, 10 planned, target 12: short by 2. 1 day needs an answer",
    );
    expect(headline(summarize("2027-02", { today: "2027-02-04" }))).toBe(
      "0 done, 9 planned, target 12: short by 3. 2 days need an answer",
    );
  });
});
