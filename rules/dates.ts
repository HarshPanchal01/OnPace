/** A calendar day, written YYYY-MM-DD. It has no time and no time zone. */
export type Day = string;

/** A calendar month, written YYYY-MM. */
export type Month = string;

/** 0 is Sunday and 6 is Saturday, as in JavaScript's own dates. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Today's date in Toronto, whatever time zone the computer uses.
 *
 * The only place where a moment in time becomes a day. Everything else works on days.
 */
export function todayInToronto(now: Date): Day {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function weekdayOf(day: Day): Weekday {
  return toUtc(day).getUTCDay() as Weekday;
}

export function isWeekend(day: Day): boolean {
  const weekday = weekdayOf(day);
  return weekday === 0 || weekday === 6;
}

export function addDays(day: Day, count: number): Day {
  const date = toUtc(day);
  date.setUTCDate(date.getUTCDate() + count);
  return fromUtc(date);
}

/** The Monday of a day's week. A Monday is its own. */
export function mondayOf(day: Day): Day {
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

export function addMonths(month: Month, count: number): Month {
  const date = toUtc(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return fromUtc(date).slice(0, 7);
}

export function daysInMonth(month: Month): Day[] {
  const days: Day[] = [];
  for (let day = `${month}-01`; day.startsWith(`${month}-`); day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

/** The month to show when a new day starts. Only a page that was on the current month moves on with it. */
export function monthOnNewDay(shown: Month, before: Day, today: Day): Month {
  return shown === before.slice(0, 7) ? today.slice(0, 7) : shown;
}

/** Every day from the first to the last, counting both. Empty if the last comes before the first. */
export function daysBetween(first: Day, last: Day): Day[] {
  const days: Day[] = [];
  // Dates written YYYY-MM-DD sort in calendar order, so they can be compared as text.
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

/** How many days the second day is after the first. */
export function daysApart(first: Day, last: Day): number {
  return (toUtc(last).getTime() - toUtc(first).getTime()) / 86_400_000;
}

/** Whether text from outside the app is a real date, written YYYY-MM-DD. */
export function isDay(text: string): boolean {
  return parse(text) !== undefined;
}

/** Whether text from outside the app is a real month, written YYYY-MM. */
export function isMonth(text: string): boolean {
  return isDay(`${text}-01`);
}

/**
 * JavaScript has no built-in type for a day alone, so sums are done at midnight UTC.
 * UTC never changes its clocks, so every day there is exactly 24 hours long.
 */
function toUtc(day: Day): Date {
  const date = parse(day);
  if (!date) throw new Error(`Not a real date: ${day}`);
  return date;
}

/** Midnight UTC on a day, or undefined if it isn't a real date. Runs thousands of times for each month sent. */
function parse(text: string): Date | undefined {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(text)) return undefined;
  const month = Number(text.slice(5, 7)) - 1;
  const date = new Date(Date.UTC(Number(text.slice(0, 4)), month, Number(text.slice(8))));
  // This catches days like February 30, which JavaScript turns into March 2.
  return date.getUTCMonth() === month ? date : undefined;
}

function fromUtc(date: Date): Day {
  return date.toISOString().slice(0, 10);
}
