import { isWeekend, type Day } from "./dates.ts";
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
