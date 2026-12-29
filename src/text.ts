import type { Day, Month } from "../rules/dates.ts";
import type { Habit } from "../rules/habits.ts";
import type { DayState, Entry, MonthDay } from "../rules/month.ts";
import type { NextStep } from "../rules/progress.ts";
import { directionOf, FEWEST_WEEKS, type Aim, type RoutineAnswer } from "../rules/routine.ts";
import { inUnit, type Unit } from "../rules/weight.ts";

/** The words the page uses for dates, states and choices. */

/** For example, "February 2027". */
export const monthName = (month: Month) => monthAndYear(`${month}-01`);
const monthAndYear = formatter({ month: "long", year: "numeric" });

/** For example, "February". */
const monthAlone = formatter({ month: "long" });

/** For example, "Monday, February 15". */
export const dayName = formatter({ weekday: "long", month: "long", day: "numeric" });

/** For example, "Mon, Feb 15". */
export const shortDayName = formatter({ weekday: "short", month: "short", day: "numeric" });

/** For example, "Monday, March 1, 2027". */
export const fullDayName = formatter({ weekday: "long", month: "long", day: "numeric", year: "numeric" });

/** For example, "Mar 1, 2027". */
export const shortDate = formatter({ month: "short", day: "numeric", year: "numeric" });

/** For example, "1 day" or "3 days". */
export const countDays = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** For example, "2 more days and December is done". */
export function describeNextStep({ kind, days }: NextStep, month: Month): string {
  const more = `${days} more ${days === 1 ? "day" : "days"}`;
  return kind === "finish" ? `${more} and ${monthAlone(`${month}-01`)} is done` : `Plan ${more} to get back on pace`;
}

/** For example, "72.0 kg". Always one decimal, so that the numbers line up. */
export const writeWeight = (grams: number, unit: Unit) => `${inUnit(grams, unit).toFixed(1)} ${unit}`;

/** How far the trend moved. Taken from the rounded numbers, so that it agrees with the ones on the page. */
export const weightChange = (from: number, to: number, unit: Unit) => Math.round((inUnit(to, unit) - inUnit(from, unit)) * 10) / 10;

/** Which way the weight should go, as a choice. */
export const AIM_NAMES: Record<Aim, string> = { down: "Down", steady: "Steady", up: "Up" };

/** Says whether the routine is working: a short result, and the rest of the same sentence. */
export function describeRoutine(answer: RoutineAnswer, unit: Unit): [result: string, why: string] {
  switch (answer.kind) {
    case "no-gym":
      return ["Not enough data yet", "log your gym days on the month page to see whether they go with your weight."];
    case "too-early":
      return [
        "Not enough data yet",
        `this needs ${FEWEST_WEEKS} full weeks with a weight and the gym tracked, and there ${answer.weeksSoFar === 1 ? "is" : "are"} ${answer.weeksSoFar} so far.`,
      ];
    case "no-recent-weight":
      return ["Not enough data lately", "there's no weight from the last 2 full weeks."];
  }

  const { kind, weeks, gymDays, weeksKept, from, to } = answer;
  const direction = directionOf(to.trend - from.trend);
  const moved = Math.abs(weightChange(from.trend, to.trend, unit)).toFixed(1);
  const trend = direction === "steady" ? "stayed about the same" : `went ${direction} ${moved} ${unit}`;
  if (kind === "cant-tell") {
    return ["Can't tell", `you kept up the gym in ${weeksKept} of the last ${weeks} full weeks, while your trend ${trend}.`];
  }
  // One decimal, and none when it's a whole number.
  const perWeek = Math.round((gymDays / weeks) * 10) / 10;
  const often = `you went to the gym ${perWeek === 1 ? "1 day" : `${perWeek} days`} a week`;
  return [kind === "yes" ? "Yes, so far" : "Not yet", `${often} over the last ${weeks} full weeks, ${kind === "yes" ? "and" : "but"} your trend ${trend}.`];
}

/** Names a day's button, so that its choices can open next to it. */
export const dayButtonId = (day: Day) => `day-${day}`;

/** Prepares a way of writing days once, because that's slow on a phone and the calendar writes 31 of them. */
function formatter(options: Intl.DateTimeFormatOptions): (day: Day) => string {
  // A day has no time zone. Reading and writing it in UTC keeps it from moving to the day before.
  const { format } = new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "UTC" });
  return (day) => format(new Date(`${day}T00:00:00Z`));
}

export const STATE_NAMES: Record<DayState, string> = {
  confirmed: "In the office",
  planned: "Planned",
  "needs-answer": "Needs an answer",
  skipped: "Not going",
  "day-off": "Day off",
  none: "Not planned",
};

/** What was done on a day, for example "Stretched, read and went to the gym". */
export function describeHabitsDone(done: readonly Habit[]): string {
  const each = done.map((habit) => HABIT_NAMES[habit].did);
  const words = [...(each.length > 1 ? [each.slice(0, -1).join(", ")] : []), ...each.slice(-1)].join(" and ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What a habit is called, what its button says, and what a sentence says once it's done. */
export const HABIT_NAMES: Record<Habit, { name: string; done: string; did: string }> = {
  stretching: { name: "Stretching", done: "Stretched", did: "stretched" },
  reading: { name: "Reading", done: "Read", did: "read" },
  gym: { name: "Gym", done: "Gym", did: "went to the gym" },
};

/** The state of a day in words, with the holiday's name if it has one. */
export function describeDay({ date, state, holiday }: MonthDay, today: Day): string {
  const name = state === "skipped" && date < today ? "Wasn't in" : STATE_NAMES[state];
  return holiday ? `${name} · ${holiday}` : name;
}

/** The few words that fit inside a day on a wide screen. A holiday's name says more than "Day off". */
export function shortState(day: MonthDay, today: Day): string {
  if (day.state === "none") return "";
  if (day.state === "day-off" && day.holiday) return day.holiday;
  return describeDay({ ...day, holiday: undefined }, today);
}

export function choiceName(entry: Entry, { date, state }: MonthDay, today: Day): string {
  switch (entry) {
    case "confirmed":
      return date === today ? "I'm in today" : "I was in";
    case "added":
      return "I plan to go in";
    case "skipped": {
      const words = date < today ? "I wasn't in" : "I'm not going";
      // On a day off, this also puts the day back in the target, so say so.
      return state === "day-off" ? `Working day, but ${words}` : words;
    }
    case "day-off":
      return "Day off";
  }
}
