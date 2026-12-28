import type { Day, Month } from "../rules/dates.ts";
import type { DayState, Entry, MonthDay } from "../rules/month.ts";

/** The words the page uses for dates, states and choices. */

/** For example, "February 2027". */
export const monthName = (month: Month) => format(`${month}-01`, { month: "long", year: "numeric" });

/** For example, "Monday, February 15". */
export const dayName = (day: Day) => format(day, { weekday: "long", month: "long", day: "numeric" });

/** For example, "Mon, Feb 15". */
export const shortDayName = (day: Day) => format(day, { weekday: "short", month: "short", day: "numeric" });

/** For example, "Monday, March 1, 2027". */
export const fullDayName = (day: Day) =>
  format(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

/** For example, "Mar 1, 2027". */
export const shortDate = (day: Day) => format(day, { month: "short", day: "numeric", year: "numeric" });

/** For example, "1 day" or "3 days". */
export const countDays = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** Names a day's button, so that its choices can open next to it. */
export const dayButtonId = (day: Day) => `day-${day}`;

function format(day: Day, options: Intl.DateTimeFormatOptions): string {
  // A day has no time zone. Reading and writing it in UTC keeps it from moving to the day before.
  return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

export const STATE_NAMES: Record<DayState, string> = {
  confirmed: "In the office",
  planned: "Planned",
  "needs-answer": "Needs an answer",
  skipped: "Not going",
  "day-off": "Day off",
  none: "Not planned",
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
