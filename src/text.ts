import type { Day, Month } from "../rules/dates.ts";
import type { Habit, HabitSummary } from "../rules/habits.ts";
import type { DayState, Entry, MonthDay } from "../rules/month.ts";
import type { NextStep } from "../rules/progress.ts";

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

/** What was done on a day, for example "Stretched and read". */
export function describeHabitsDone(done: readonly Habit[]): string {
  const words = done.map((habit) => HABIT_NAMES[habit].done.toLowerCase()).join(" and ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** How a habit is going, for example "3 of 5" days this week. Without a goal, it's "3 of 7 days". */
export function describeHabit({ goal, thisWeek, lastSeven }: HabitSummary): string {
  return goal ? `${thisWeek} of ${goal}` : `${lastSeven} of 7 days`;
}

/** What a habit is called, and what its button says. */
export const HABIT_NAMES: Record<Habit, { name: string; done: string }> = {
  stretching: { name: "Stretching", done: "Stretched" },
  reading: { name: "Reading", done: "Read" },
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
