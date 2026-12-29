import { addDays, daysBetween, daysInMonth, weekdayOf, type Day, type Month, type Weekday } from "./dates.ts";
import { holidaysIn } from "./holidays.ts";
import { planOn, type PlanPeriod } from "./plans.ts";
import type { NextStep, Rewards } from "./progress.ts";

/** What the owner has said about a day. These are the only facts stored about days. */
export const ENTRIES = ["added", "confirmed", "skipped", "day-off"] as const;
export type Entry = (typeof ENTRIES)[number];

export type DayState =
  | "planned"
  | "needs-answer"
  | "confirmed"
  | "skipped"
  | "day-off"
  /** Not planned, and nothing to ask about. */
  | "none";

/** What the state of a day is worked out from. */
export type Facts = {
  today: Day;
  /** Every weekly plan with its target days, oldest first. The last ones can start in the future. */
  plans: readonly PlanPeriod[];
  /** The first day of tracking. Earlier days are never planned or asked about. */
  startDate: Day;
  entries: ReadonlyMap<Day, Entry>;
};

export type MonthInput = Facts & { month: Month };

export type MonthDay = {
  date: Day;
  state: DayState;
  /** What the owner said about this day. Missing when the state comes from the plan or a holiday. */
  entry?: Entry;
  /** The public holiday on this day, even when the owner's own entry overrides it. */
  holiday?: string;
};

export type Result =
  | { kind: "target-met" }
  | { kind: "on-pace" }
  | { kind: "short"; by: number };

export type MonthSummary = {
  days: MonthDay[];
  target: number;
  done: number;
  planned: number;
  needAnswer: number;
  result: Result;
};

/** What the API sends to the page about a month. */
export type MonthView = MonthSummary & {
  month: Month;
  today: Day;
  startDate: Day;
  headline: string;
  /** Days that need an answer, oldest first. They can be from any month. */
  questions: Day[];
  /** What would help most. Only the current month can have one. */
  nextStep?: NextStep;
  /** The streak and milestones so far. They're the same whichever month this is. */
  rewards: Rewards;
  /** Whether to remind the owner to download their data. */
  backupDue: boolean;
};

/** Works out everything the app shows about a month from the stored facts. */
export function summarizeMonth(input: MonthInput): MonthSummary {
  const days = describeDays(daysInMonth(input.month), input);

  const count = (state: DayState) => days.filter((day) => day.state === state).length;
  const done = count("confirmed");
  const planned = count("planned");
  const target = days.filter(
    ({ date, state }) => state !== "day-off" && includes(planOn(input.plans, date)?.targetDays, weekdayOf(date)),
  ).length;

  return {
    days,
    target,
    done,
    planned,
    needAnswer: count("needs-answer"),
    result: resultOf(done, planned, target),
  };
}

/** How much of the target is done. It goes past 100 with extra days, and a month that asks for nothing is complete. */
export function percentDone(done: number, target: number): number {
  return target === 0 ? 100 : Math.round((done / target) * 100);
}

/** The state of each day, with the owner's entry and the public holiday if it has them. */
export function describeDays(dates: readonly Day[], facts: Facts): MonthDay[] {
  const years = new Set(dates.map((date) => Number(date.slice(0, 4))));
  const holidays = new Map([...years].flatMap((year) => [...holidaysIn(year)]));
  return dates.map((date) => {
    const holiday = holidays.get(date);
    const entry = facts.entries.get(date);
    return {
      date,
      state: stateOf(date, holiday !== undefined, facts),
      ...(entry && { entry }),
      ...(holiday && { holiday }),
    };
  });
}

/** The first day worth asking about. A year is far enough, and keeps the work on each page load small. */
function firstQuestionDay({ today, startDate }: Pick<Facts, "today" | "startDate">): Day {
  const yearAgo = addDays(today, -365);
  return startDate > yearAgo ? startDate : yearAgo;
}

/** Past days that were planned and never answered, oldest first. */
export function unansweredDays(facts: Facts): Day[] {
  const past = daysBetween(firstQuestionDay(facts), addDays(facts.today, -1));
  return describeDays(past, facts)
    .filter(({ state }) => state === "needs-answer")
    .map(({ date }) => date);
}

function stateOf(date: Day, isHoliday: boolean, facts: Facts): DayState {
  // The owner's own entry comes first, so it can override a public holiday.
  const entry = facts.entries.get(date);
  if (entry === "confirmed" || entry === "skipped" || entry === "day-off") return entry;

  if (entry !== "added") {
    if (isHoliday) return "day-off";
    if (!includes(planOn(facts.plans, date)?.weeklyPlan, weekdayOf(date))) return "none";
  }

  // Dates written YYYY-MM-DD sort in calendar order, so they can be compared as text.
  if (date < facts.startDate) return "none";
  return date < facts.today ? "needs-answer" : "planned";
}

const includes = (days: readonly Weekday[] = [], weekday: Weekday) => days.includes(weekday);

function resultOf(done: number, planned: number, target: number): Result {
  if (done >= target) return { kind: "target-met" };
  if (done + planned >= target) return { kind: "on-pace" };
  return { kind: "short", by: target - done - planned };
}

/** For example, "7 done, 5 planned, target 12: on pace". */
export function headline(summary: MonthSummary): string {
  const { done, planned, target, needAnswer, result } = summary;
  const text = `${done} done, ${planned} planned, target ${target}: ${describeResult(result)}`;
  if (needAnswer === 0) return text;
  return `${text}. ${describeOpenDays(needAnswer)}`;
}

/** For example, "1 day needs an answer". */
export const describeOpenDays = (count: number) => `${count} ${count === 1 ? "day needs" : "days need"} an answer`;

/** For example, "short by 4". */
export function describeResult(result: Result): string {
  switch (result.kind) {
    case "target-met":
      return "target met";
    case "on-pace":
      return "on pace";
    case "short":
      return `short by ${result.by}`;
  }
}
