import { addDays, isWeekend, type Day } from "./dates.ts";
import type { Entry, MonthDay } from "./month.ts";

/** Why an entry can't be saved for a day, in words for the owner. Undefined if it can. */
export function whyRefused(
  entry: Entry,
  date: Day,
  { today, startDate }: { today: Day; startDate: Day },
): string | undefined {
  // Dates written YYYY-MM-DD sort in calendar order, so they can be compared as text.
  if (entry === "confirmed" && date > today) {
    return "You can't confirm a day that hasn't happened yet";
  }
  if (entry === "added" && date < startDate) {
    // The day would be saved, but the rules never plan it, so nothing would seem to happen.
    return `You can't plan a day before tracking starts on ${startDate}`;
  }
  if (entry === "day-off" && isWeekend(date)) {
    return "Only weekdays can be days off";
  }
  return undefined;
}

/** The likeliest answer first. */
const IN_ORDER: readonly Entry[] = ["confirmed", "added", "skipped", "day-off"];

/** The entries worth offering for a day: allowed, and different from what the day already says. */
export function choicesFor(day: MonthDay, limits: { today: Day; startDate: Day }): Entry[] {
  return IN_ORDER.filter((entry) => {
    if (entry === day.entry || whyRefused(entry, day.date, limits)) return false;
    switch (entry) {
      case "confirmed":
        return true;
      case "added":
        // Adding a past day would only turn it into a question.
        return day.date >= limits.today && day.state !== "planned" && day.state !== "confirmed";
      case "skipped":
        return day.state !== "none";
      case "day-off":
        // A holiday is a day off already. If it was changed, clearing the change brings that back.
        return day.holiday === undefined;
    }
  });
}

/** What the owner wants a day to say. "clear" removes their entry, so the plan decides again. */
export type DayChange = { date: Day; entry: Entry | "clear" };

/** Enough for a long vacation, and small enough that a wrong year is caught. */
export const MAX_DAYS_AT_ONCE = 100;

/** Why days can't be changed from one date to another, in words for the owner. Undefined if they can. */
export function whyRangeRefused(first: Day, last: Day): string | undefined {
  if (last < first) return "The last day is before the first day";
  if (last > addDays(first, MAX_DAYS_AT_ONCE - 1)) {
    return `Choose ${MAX_DAYS_AT_ONCE} days or fewer at a time`;
  }
  return undefined;
}

/**
 * The changes that make a run of days into days off. Weekends, public holidays and days that are
 * already off need none. Confirmed days are kept, because the owner said they were in.
 */
export function markDaysOff(days: readonly MonthDay[]): { changes: DayChange[]; kept: Day[] } {
  const weekdays = days.filter(({ date }) => !isWeekend(date));
  return {
    changes: weekdays
      .filter(({ state }) => state !== "day-off" && state !== "confirmed")
      // A holiday is a day off already, so removing what the owner changed is enough.
      .map(({ date, holiday }) => ({ date, entry: holiday ? "clear" : "day-off" })),
    kept: weekdays.filter(({ state }) => state === "confirmed").map(({ date }) => date),
  };
}

/** The changes that put days off back to what the plan says. Public holidays stay days off. */
export function clearDaysOff(days: readonly MonthDay[]): DayChange[] {
  return days.filter(({ entry }) => entry === "day-off").map(({ date }) => ({ date, entry: "clear" }));
}
