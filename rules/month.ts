import { daysInMonth, weekdayOf, type Day, type Month, type Weekday } from "./dates.ts";
import { holidaysIn } from "./holidays.ts";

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

/** The app never plans weekends on its own, so the plan can't hold them. */
export type PlanWeekday = Exclude<Weekday, 0 | 6>;

export type MonthInput = {
  month: Month;
  today: Day;
  /** The weekly plan. Monday is 1 and Friday is 5. */
  plan: readonly PlanWeekday[];
  /** The first day of tracking. Earlier days are never planned or asked about. */
  startDate: Day;
  entries: ReadonlyMap<Day, Entry>;
};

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
};

/** Tuesday, Wednesday and Thursday set the target. */
const TARGET_WEEKDAYS: readonly Weekday[] = [2, 3, 4];

/** Works out everything the app shows about a month from the stored facts. */
export function summarizeMonth(input: MonthInput): MonthSummary {
  const holidays = holidaysIn(Number(input.month.slice(0, 4)));
  const days = daysInMonth(input.month).map((date): MonthDay => {
    const holiday = holidays.get(date);
    const entry = input.entries.get(date);
    return {
      date,
      state: stateOf(date, holiday !== undefined, input),
      ...(entry && { entry }),
      ...(holiday && { holiday }),
    };
  });

  const count = (state: DayState) => days.filter((day) => day.state === state).length;
  const done = count("confirmed");
  const planned = count("planned");
  const target = days.filter(
    (day) => TARGET_WEEKDAYS.includes(weekdayOf(day.date)) && day.state !== "day-off",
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

function stateOf(date: Day, isHoliday: boolean, input: MonthInput): DayState {
  // The owner's own entry comes first, so it can override a public holiday.
  const entry = input.entries.get(date);
  if (entry === "confirmed" || entry === "skipped" || entry === "day-off") return entry;

  if (entry !== "added") {
    if (isHoliday) return "day-off";
    const plan: readonly Weekday[] = input.plan;
    if (!plan.includes(weekdayOf(date))) return "none";
  }

  // Dates written YYYY-MM-DD sort in calendar order, so they can be compared as text.
  if (date < input.startDate) return "none";
  return date < input.today ? "needs-answer" : "planned";
}

function resultOf(done: number, planned: number, target: number): Result {
  if (done >= target) return { kind: "target-met" };
  if (done + planned >= target) return { kind: "on-pace" };
  return { kind: "short", by: target - done - planned };
}

/** For example, "7 done, 5 planned, target 12: on pace". */
export function headline(summary: MonthSummary): string {
  const { done, planned, target, needAnswer, result } = summary;
  const text = `${done} done, ${planned} planned, target ${target}: ${describe(result)}`;
  if (needAnswer === 0) return text;
  return `${text}. ${needAnswer} ${needAnswer === 1 ? "day needs" : "days need"} an answer`;
}

function describe(result: Result): string {
  switch (result.kind) {
    case "target-met":
      return "target met";
    case "on-pace":
      return "on pace";
    case "short":
      return `short by ${result.by}`;
  }
}
