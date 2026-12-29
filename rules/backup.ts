import { addDays, type Day } from "./dates.ts";
import type { HabitDay, HabitGoal } from "./habits.ts";
import type { Entry } from "./month.ts";
import type { PlanPeriod } from "./plans.ts";
import type { Aim } from "./routine.ts";
import type { Unit, Weight } from "./weight.ts";

/**
 * Goes up when an older copy of OnPace could no longer restore the file without losing something.
 * Version 2 added the habits, version 3 their goals, version 4 the weights, version 5 the gym as a habit,
 * and version 6 which way the weight should go.
 * Older files still restore, without what they lack.
 */
export const BACKUP_VERSION = 6;

/** Everything OnPace stores, as one file. Totals aren't in it, because they're worked out again. */
export type Backup = {
  app: "onpace";
  version: typeof BACKUP_VERSION;
  downloadedOn: Day;
  startDate: Day;
  plans: PlanPeriod[];
  days: { date: Day; entry: Entry }[];
  habitDays: HabitDay[];
  habitGoals: HabitGoal[];
  weights: Weight[];
  /** Missing if it was never chosen. */
  weightUnit?: Unit;
  /** Missing if it was never chosen. */
  weightAim?: Aim;
};

/** Enough about a file, or about what is stored now, for the owner to tell them apart. */
export type BackupSummary = Pick<Backup, "downloadedOn" | "startDate"> & {
  days: number;
  habitDays: number;
  weights: number;
};

/** What replacing the stored data with a file would do. */
export type BackupComparison = { file: BackupSummary; now: BackupSummary };

export function summarizeBackup({ downloadedOn, startDate, days, habitDays, weights }: Backup): BackupSummary {
  return { downloadedOn, startDate, days: days.length, habitDays: habitDays.length, weights: weights.length };
}

/** How long a download stays recent enough. */
const DAYS_BETWEEN_BACKUPS = 30;

/**
 * Whether to remind the owner to download their data. Before the first download, the time
 * counts from the start date, so that a new copy doesn't ask straight away.
 */
export function backupDue({ today, startDate, lastDownload }: { today: Day; startDate: Day; lastDownload?: Day }) {
  return (lastDownload ?? startDate) < addDays(today, -DAYS_BETWEEN_BACKUPS);
}
