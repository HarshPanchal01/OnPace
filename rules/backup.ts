import { addDays, type Day } from "./dates.ts";
import type { Entry } from "./month.ts";
import type { PlanPeriod } from "./plans.ts";

/** Goes up when an older copy of OnPace could no longer restore the file without losing something. */
export const BACKUP_VERSION = 1;

/** Everything OnPace stores, as one file. Totals aren't in it, because they're worked out again. */
export type Backup = {
  app: "onpace";
  version: typeof BACKUP_VERSION;
  downloadedOn: Day;
  startDate: Day;
  plans: PlanPeriod[];
  days: { date: Day; entry: Entry }[];
};

/** How long a download stays recent enough. */
const DAYS_BETWEEN_BACKUPS = 30;

/**
 * Whether to remind the owner to download their data. Before the first download, the time
 * counts from the start date, so that a new copy doesn't ask straight away.
 */
export function backupDue({ today, startDate, lastDownload }: { today: Day; startDate: Day; lastDownload?: Day }) {
  return (lastDownload ?? startDate) < addDays(today, -DAYS_BETWEEN_BACKUPS);
}
