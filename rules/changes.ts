import { isWeekend, type Day } from "./dates.ts";
import type { Entry } from "./month.ts";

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
