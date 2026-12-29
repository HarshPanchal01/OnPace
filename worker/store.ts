import type { Backup } from "../rules/backup.ts";
import type { DayChange } from "../rules/changes.ts";
import type { Day } from "../rules/dates.ts";
import type { Habit, HabitDay, HabitGoal } from "../rules/habits.ts";
import type { Entry } from "../rules/month.ts";
import type { PlanPeriod, PlanWeekday } from "../rules/plans.ts";
import type { Aim } from "../rules/routine.ts";
import type { Unit, Weight } from "../rules/weight.ts";

/** The only file that talks to the database. Values always go in through `bind`, never into the SQL text. */

/** Every weekly plan with its target days, oldest first, and the first day of tracking. */
export type Settings = {
  plans: PlanPeriod[];
  startDate: Day;
  /** The day all the data was last downloaded. Missing if it never was. */
  lastDownload?: Day;
  /** The unit for weights. Missing until the owner chooses one. */
  weightUnit?: Unit;
  /** Which way the weight should go. Missing until the owner chooses. */
  weightAim?: Aim;
};

type SettingsRow = { start_date: Day; last_download: Day | null; weight_unit: Unit | null; weight_aim: Aim | null };
type PlanRow = { from_date: Day; weekdays: string; target_weekdays: string };
type DayRow = { date: Day; entry: Entry };
type GoalRow = { habit: Habit; from_date: Day; days: number };

/** The settings, or undefined if OnPace hasn't been set up yet. */
export async function readSettings(db: D1Database): Promise<Settings | undefined> {
  const [settings, plans] = await Promise.all([
    db.prepare("SELECT start_date, last_download, weight_unit, weight_aim FROM settings").first<SettingsRow>(),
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
    weightUnit: settings.weight_unit ?? undefined,
    weightAim: settings.weight_aim ?? undefined,
  };
}

/** Weekdays are stored as digits, so '135' becomes [1, 3, 5]. */
const fromDigits = (digits: string) => Array.from(digits, (digit) => Number(digit) as PlanWeekday);

/** Replaces the plans and the start date. A batch saves everything or nothing. */
export async function saveSettings(db: D1Database, { plans, startDate }: Pick<Settings, "plans" | "startDate">) {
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
  { startDate, downloadedOn, plans, days, habitDays, habitGoals, weights, weightUnit, weightAim }: Backup,
  { replace }: { replace: boolean },
) {
  const tables = ["weights", "habit_goals", "habit_days", "office_days", "weekly_plans", "settings"];
  await db.batch([
    ...(replace ? tables.map((table) => db.prepare(`DELETE FROM ${table}`)) : []),
    db
      .prepare("INSERT INTO settings (id, start_date, last_download, weight_unit, weight_aim) VALUES (1, ?, ?, ?, ?)")
      .bind(startDate, downloadedOn, weightUnit ?? null, weightAim ?? null),
    addPlans(db, plans),
    db
      .prepare("INSERT INTO office_days (date, entry) SELECT value ->> 'date', value ->> 'entry' FROM json_each(?)")
      .bind(JSON.stringify(days)),
    db
      .prepare("INSERT INTO habit_days (date, habit) SELECT value ->> 'date', value ->> 'habit' FROM json_each(?)")
      .bind(JSON.stringify(habitDays)),
    db
      .prepare(
        `INSERT INTO habit_goals (habit, from_date, days)
         SELECT value ->> 'habit', value ->> 'from', value ->> 'days' FROM json_each(?)`,
      )
      .bind(JSON.stringify(habitGoals)),
    db
      .prepare("INSERT INTO weights (date, grams) SELECT value ->> 'date', value ->> 'grams' FROM json_each(?)")
      .bind(JSON.stringify(weights)),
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

/** Every day any habit was done since the beginning, and every goal. That's at most two rows a day. */
export async function readHabits(db: D1Database): Promise<{ habitDays: HabitDay[]; habitGoals: HabitGoal[] }> {
  const [days, goals] = await Promise.all([
    db.prepare("SELECT date, habit FROM habit_days ORDER BY date, habit").all<HabitDay>(),
    db.prepare("SELECT habit, from_date, days FROM habit_goals ORDER BY from_date, habit").all<GoalRow>(),
  ]);
  return {
    habitDays: days.results,
    habitGoals: goals.results.map(({ habit, from_date, days }) => ({ habit, from: from_date, days })),
  };
}

/** Saves a goal, replacing any that started in the same week. */
export async function saveHabitGoal(db: D1Database, { habit, from, days }: HabitGoal) {
  await db
    .prepare(
      `INSERT INTO habit_goals (habit, from_date, days) VALUES (?, ?, ?)
       ON CONFLICT (habit, from_date) DO UPDATE SET days = excluded.days`,
    )
    .bind(habit, from, days)
    .run();
}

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

/** Every weight since the beginning, oldest first. That's one row a day at most. */
export async function readWeights(db: D1Database): Promise<Weight[]> {
  const { results } = await db.prepare("SELECT date, grams FROM weights ORDER BY date").all<Weight>();
  return results;
}

/** Saves a weight, replacing any the day already has. */
export async function saveWeight(db: D1Database, { date, grams }: Weight) {
  await db
    .prepare("INSERT INTO weights (date, grams) VALUES (?, ?) ON CONFLICT (date) DO UPDATE SET grams = excluded.grams")
    .bind(date, grams)
    .run();
}

export async function deleteWeight(db: D1Database, date: Day) {
  await db.prepare("DELETE FROM weights WHERE date = ?").bind(date).run();
}

export async function saveWeightUnit(db: D1Database, unit: Unit) {
  await db.prepare("UPDATE settings SET weight_unit = ?").bind(unit).run();
}

export async function saveWeightAim(db: D1Database, aim: Aim) {
  await db.prepare("UPDATE settings SET weight_aim = ?").bind(aim).run();
}
