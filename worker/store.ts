import type { Backup } from "../rules/backup.ts";
import type { DayChange } from "../rules/changes.ts";
import type { Day } from "../rules/dates.ts";
import type { HabitDay } from "../rules/habits.ts";
import type { Entry } from "../rules/month.ts";
import type { PlanPeriod, PlanWeekday } from "../rules/plans.ts";

/** The only file that talks to the database. Values always go in through `bind`, never into the SQL text. */

/** Every weekly plan with its target days, oldest first, and the first day of tracking. */
export type Settings = {
  plans: PlanPeriod[];
  startDate: Day;
  /** The day all the data was last downloaded. Missing if it never was. */
  lastDownload?: Day;
};

type SettingsRow = { start_date: Day; last_download: Day | null };
type PlanRow = { from_date: Day; weekdays: string; target_weekdays: string };
type DayRow = { date: Day; entry: Entry };

/** The settings, or undefined if OnPace hasn't been set up yet. */
export async function readSettings(db: D1Database): Promise<Settings | undefined> {
  const [settings, plans] = await Promise.all([
    db.prepare("SELECT start_date, last_download FROM settings").first<SettingsRow>(),
    db.prepare("SELECT from_date, weekdays, target_weekdays FROM weekly_plans ORDER BY from_date").all<PlanRow>(),
  ]);
  if (!settings) return undefined;
  return {
    plans: plans.results.map((row) => ({
      from: row.from_date,
      weeklyPlan: fromDigits(row.weekdays),
      targetDays: fromDigits(row.target_weekdays),
    })),
    startDate: settings.start_date,
    lastDownload: settings.last_download ?? undefined,
  };
}

/** Weekdays are stored as digits, so '135' becomes [1, 3, 5]. */
const fromDigits = (digits: string) => Array.from(digits, (digit) => Number(digit) as PlanWeekday);

/** Replaces the plans and the start date. A batch saves everything or nothing. */
export async function saveSettings(db: D1Database, { plans, startDate }: Omit<Settings, "lastDownload">) {
  await db.batch([
    db.prepare("DELETE FROM weekly_plans"),
    addPlans(db, plans),
    db
      .prepare(
        `INSERT INTO settings (id, start_date) VALUES (1, ?)
         ON CONFLICT (id) DO UPDATE SET start_date = excluded.start_date`,
      )
      .bind(startDate),
  ]);
}

/** Every plan goes in as one JSON value, because the free plan limits how many queries a request can make. */
function addPlans(db: D1Database, plans: readonly PlanPeriod[]) {
  const rows = plans.map(({ from, weeklyPlan, targetDays }) => ({
    from,
    weekdays: weeklyPlan.join(""),
    targets: targetDays.join(""),
  }));
  return db
    .prepare(
      `INSERT INTO weekly_plans (from_date, weekdays, target_weekdays)
       SELECT value ->> 'from', value ->> 'weekdays', value ->> 'targets' FROM json_each(?)`,
    )
    .bind(JSON.stringify(rows));
}

/** Notes that all the data was downloaded. */
export async function saveLastDownload(db: D1Database, today: Day) {
  await db.prepare("UPDATE settings SET last_download = ?").bind(today).run();
}

/**
 * Fills the database from a backup, removing what is there first only if `replace` is true. Otherwise
 * the database refuses to store a row that exists. A batch saves everything or nothing, so a
 * failure also brings back what was removed.
 */
export async function restoreBackup(
  db: D1Database,
  { startDate, downloadedOn, plans, days, habitDays }: Backup,
  { replace }: { replace: boolean },
) {
  const tables = ["habit_days", "office_days", "weekly_plans", "settings"];
  await db.batch([
    ...(replace ? tables.map((table) => db.prepare(`DELETE FROM ${table}`)) : []),
    db.prepare("INSERT INTO settings (id, start_date, last_download) VALUES (1, ?, ?)").bind(startDate, downloadedOn),
    addPlans(db, plans),
    db
      .prepare("INSERT INTO office_days (date, entry) SELECT value ->> 'date', value ->> 'entry' FROM json_each(?)")
      .bind(JSON.stringify(days)),
    db
      .prepare("INSERT INTO habit_days (date, habit) SELECT value ->> 'date', value ->> 'habit' FROM json_each(?)")
      .bind(JSON.stringify(habitDays)),
  ]);
}

/** The entries from the first day to the last, counting both, in order. */
export async function readEntries(db: D1Database, first: Day, last: Day): Promise<Map<Day, Entry>> {
  const { results } = await db
    .prepare("SELECT date, entry FROM office_days WHERE date BETWEEN ? AND ? ORDER BY date")
    .bind(first, last)
    .all<DayRow>();
  return new Map(results.map((row) => [row.date, row.entry]));
}

/** Every entry since the beginning. That's a few hundred rows a year, well within the free plan. */
export const readAllEntries = (db: D1Database) => readEntries(db, "1000-01-01", "9999-12-31");

/** Saves several changes. A batch saves everything or nothing. */
export async function saveChanges(db: D1Database, changes: readonly DayChange[]) {
  // Each list goes in as one JSON value, because a query can't take one value per day for this many days.
  const saved = JSON.stringify(changes.filter(({ entry }) => entry !== "clear"));
  const cleared = JSON.stringify(changes.filter(({ entry }) => entry === "clear").map(({ date }) => date));
  await db.batch([
    db
      .prepare(
        // Without WHERE, SQLite would read ON CONFLICT as part of the SELECT.
        `INSERT INTO office_days (date, entry)
         SELECT value ->> 'date', value ->> 'entry' FROM json_each(?) WHERE true
         ON CONFLICT (date) DO UPDATE SET entry = excluded.entry`,
      )
      .bind(saved),
    db.prepare("DELETE FROM office_days WHERE date IN (SELECT value FROM json_each(?))").bind(cleared),
  ]);
}

/** Saves an entry, replacing any the day already has. */
export async function saveEntry(db: D1Database, date: Day, entry: Entry) {
  await db
    .prepare(
      `INSERT INTO office_days (date, entry) VALUES (?, ?)
       ON CONFLICT (date) DO UPDATE SET entry = excluded.entry`,
    )
    .bind(date, entry)
    .run();
}

/** Removes a day's entry, so that the day goes back to what the weekly plan says. */
export async function deleteEntry(db: D1Database, date: Day) {
  await db.prepare("DELETE FROM office_days WHERE date = ?").bind(date).run();
}

/** The days any habit was done, from one day on, in order. */
export async function readHabitDays(db: D1Database, first: Day): Promise<HabitDay[]> {
  const { results } = await db
    .prepare("SELECT date, habit FROM habit_days WHERE date >= ? ORDER BY date, habit")
    .bind(first)
    .all<HabitDay>();
  return results;
}

/** Every day any habit was done since the beginning. */
export const readAllHabitDays = (db: D1Database) => readHabitDays(db, "1000-01-01");

/** Notes that a habit was done. Saving it again changes nothing. */
export async function saveHabitDay(db: D1Database, { date, habit }: HabitDay) {
  await db
    .prepare("INSERT INTO habit_days (date, habit) VALUES (?, ?) ON CONFLICT (date, habit) DO NOTHING")
    .bind(date, habit)
    .run();
}

export async function deleteHabitDay(db: D1Database, { date, habit }: HabitDay) {
  await db.prepare("DELETE FROM habit_days WHERE date = ? AND habit = ?").bind(date, habit).run();
}
