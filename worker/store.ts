import type { Day, Month } from "../rules/dates.ts";
import type { Entry, PlanWeekday } from "../rules/month.ts";

/** The only file that talks to the database. Values always go in through `bind`, never into the SQL text. */

export type Settings = { weeklyPlan: PlanWeekday[]; startDate: Day };

type SettingsRow = { weekly_plan: string; start_date: string };
type DayRow = { date: Day; entry: Entry };

/** The settings, or undefined if OnPace hasn't been set up yet. */
export async function readSettings(db: D1Database): Promise<Settings | undefined> {
  const row = await db.prepare("SELECT weekly_plan, start_date FROM settings").first<SettingsRow>();
  if (!row) return undefined;
  return {
    // Stored as digits, so '135' becomes [1, 3, 5].
    weeklyPlan: Array.from(row.weekly_plan, (digit) => Number(digit) as PlanWeekday),
    startDate: row.start_date,
  };
}

export async function saveSettings(db: D1Database, { weeklyPlan, startDate }: Settings) {
  await db
    .prepare(
      `INSERT INTO settings (id, weekly_plan, start_date) VALUES (1, ?, ?)
       ON CONFLICT (id) DO UPDATE SET weekly_plan = excluded.weekly_plan, start_date = excluded.start_date`,
    )
    .bind(weeklyPlan.join(""), startDate)
    .run();
}

export async function readEntries(db: D1Database, month: Month): Promise<Map<Day, Entry>> {
  const { results } = await db
    .prepare("SELECT date, entry FROM office_days WHERE date BETWEEN ? AND ?")
    // No month has a day after 31, and dates sort as text, so this covers every month.
    .bind(`${month}-01`, `${month}-31`)
    .all<DayRow>();
  return new Map(results.map((row) => [row.date, row.entry]));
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
