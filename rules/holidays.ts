import { addDays, isWeekend, weekdayOf, type Day, type Weekday } from "./dates.ts";

/**
 * Ontario's public holidays, plus the Civic Holiday. To use OnPace somewhere else,
 * change this list.
 */
function holidayRules(year: number): [name: string, day: Day][] {
  return [
    ["New Year's Day", `${year}-01-01`],
    ["Family Day", nthWeekday(year, "02", MONDAY, 3)],
    ["Good Friday", addDays(easterSunday(year), -2)],
    ["Victoria Day", lastWeekdayUpTo(`${year}-05-24`, MONDAY)],
    ["Canada Day", `${year}-07-01`],
    ["Civic Holiday", nthWeekday(year, "08", MONDAY, 1)],
    ["Labour Day", nthWeekday(year, "09", MONDAY, 1)],
    ["Thanksgiving", nthWeekday(year, "10", MONDAY, 2)],
    ["Christmas Day", `${year}-12-25`],
    ["Boxing Day", `${year}-12-26`],
  ];
}

const MONDAY: Weekday = 1;

/** Kept once worked out, because the streak asks about the same year for every month in it. */
const known = new Map<number, ReadonlyMap<Day, string>>();

/**
 * The weekdays given as holidays in a year, with their names.
 *
 * One that falls on a weekend moves to the next weekday that isn't already a holiday.
 * A workplace may choose another day, so the owner's own entries override these.
 */
export function holidaysIn(year: number): ReadonlyMap<Day, string> {
  const holidays = known.get(year) ?? workOut(year);
  known.set(year, holidays);
  return holidays;
}

function workOut(year: number): Map<Day, string> {
  const rules = holidayRules(year);
  const holidays = new Map<Day, string>();

  // Weekday holidays go first, so that one moved from a weekend can't take their place.
  for (const [name, day] of rules) {
    if (!isWeekend(day)) holidays.set(day, name);
  }
  for (const [name, day] of rules) {
    if (!isWeekend(day)) continue;
    let moved = day;
    while (isWeekend(moved) || holidays.has(moved)) moved = addDays(moved, 1);
    holidays.set(moved, name);
  }
  return holidays;
}

function nthWeekday(year: number, month: string, weekday: Weekday, n: number): Day {
  const first = `${year}-${month}-01`;
  const daysUntil = (weekday - weekdayOf(first) + 7) % 7;
  return addDays(first, daysUntil + (n - 1) * 7);
}

function lastWeekdayUpTo(day: Day, weekday: Weekday): Day {
  return addDays(day, -((weekdayOf(day) - weekday + 7) % 7));
}

/** The standard formula for the Gregorian calendar (Meeus/Jones/Butcher). */
function easterSunday(year: number): Day {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const daysAfterMarch1 = h + l - 7 * m + 21;
  return addDays(`${year}-03-01`, daysAfterMarch1);
}
