import type { Backup, BackupComparison } from "../rules/backup.ts";
import type { DayChange } from "../rules/changes.ts";
import type { Day, Month } from "../rules/dates.ts";
import type { Habit, HabitDay, HabitsView } from "../rules/habits.ts";
import type { Entry, MonthDay, MonthView } from "../rules/month.ts";
import type { SettingsChange, SettingsView } from "../rules/plans.ts";
import type { Aim, WeightPageView } from "../rules/routine.ts";
import type { Unit } from "../rules/weight.ts";

/** The only file that talks to the API. */

/** Something went wrong, with a message that can be shown to the owner. */
export class ApiError extends Error {
  readonly code: "not-set-up" | "signed-out" | "other";

  constructor(message: string, code: ApiError["code"] = "other") {
    super(message);
    this.code = code;
  }
}

export function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  console.error(error);
  return new ApiError("Something went wrong. Try again.");
}

export function loadMonth(month: Month, signal?: AbortSignal): Promise<MonthView> {
  return send("GET", `/api/months/${month}`, undefined, signal);
}

/** Saves what the owner said about a day, or removes it. Answers with the day's whole month. */
export function changeDay(date: Day, entry: Entry | "clear"): Promise<MonthView> {
  if (entry === "clear") return send("DELETE", `/api/days/${date}`);
  return send("PUT", `/api/days/${date}`, { entry });
}

/** The days from the first to the last, which can be in different months. */
export async function loadDays(from: Day, to: Day, signal?: AbortSignal): Promise<MonthDay[]> {
  const { days } = await send<{ days: MonthDay[] }>("GET", `/api/days?from=${from}&to=${to}`, undefined, signal);
  return days;
}

/** Saves changes to several days together, or none of them. */
export function changeDays(changes: DayChange[]): Promise<unknown> {
  return send("PUT", "/api/days", { changes });
}

export function loadHabits(signal?: AbortSignal): Promise<HabitsView> {
  return send("GET", "/api/habits", undefined, signal);
}

/** Logs a habit for a day, or undoes it. Answers with what is stored now. */
export function changeHabit({ habit, date }: HabitDay, done: boolean): Promise<HabitsView> {
  return send(done ? "PUT" : "DELETE", `/api/habits/${habit}/${date}`);
}

/** Changes how many days a week a habit should be done, from this week on. 0 removes the goal. */
export function changeHabitGoal(habit: Habit, days: number): Promise<HabitsView> {
  return send("PUT", `/api/habit-goals/${habit}`, { days });
}

export function loadWeights(signal?: AbortSignal): Promise<WeightPageView> {
  return send("GET", "/api/weights", undefined, signal);
}

/** Saves a day's weight, or removes it if there are no grams. Answers with what is stored now. */
export function changeWeight(date: Day, grams: number | undefined): Promise<WeightPageView> {
  if (grams === undefined) return send("DELETE", `/api/weights/${date}`);
  return send("PUT", `/api/weights/${date}`, { grams });
}

/** Changes the unit weights are typed and shown in. */
export function changeWeightUnit(unit: Unit): Promise<WeightPageView> {
  return send("PUT", "/api/weight-unit", { unit });
}

/** Changes which way the weight should go. */
export function changeWeightAim(aim: Aim): Promise<WeightPageView> {
  return send("PUT", "/api/weight-aim", { aim });
}

export function loadSettings(signal?: AbortSignal): Promise<SettingsView> {
  return send("GET", "/api/settings", undefined, signal);
}

export function saveSettings(settings: SettingsChange): Promise<SettingsView> {
  return send("PUT", "/api/settings", settings);
}

/** Cancels a change to the plan and target that hasn't started. */
export function cancelUpcoming(from: Day): Promise<SettingsView> {
  return send("DELETE", `/api/settings/upcoming/${from}`);
}

/** Everything that is stored, to keep as a file. */
export function loadBackup(): Promise<Backup> {
  return send("GET", "/api/backup");
}

/** Notes that the file has arrived, so that the next reminder is a month away. */
export function noteDownload(): Promise<SettingsView> {
  return send("PUT", "/api/backup/downloaded");
}

/** Checks a file and compares it with what is stored. Changes nothing. */
export function compareBackup(file: unknown): Promise<BackupComparison> {
  return send("POST", "/api/backup/compare", file);
}

/** Restores a file. Without `replace`, the API refuses if anything is stored already. */
export function restoreBackup(file: unknown, { replace = false } = {}): Promise<unknown> {
  return send("PUT", `/api/backup${replace ? "?replace=true" : ""}`, file);
}

/** How long to wait for an answer. Without a limit, a save on a dead connection would say "Saving…" for minutes. */
const LIMIT = 15_000;
/** A backup is much larger than anything else that's sent. */
const BACKUP_LIMIT = 60_000;

async function send<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  let answer: unknown;
  const limit = AbortSignal.timeout(path.startsWith("/api/backup") ? BACKUP_LIMIT : LIMIT);
  try {
    response = await fetch(path, {
      method,
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        // Makes Cloudflare Access answer 401 when the sign-in has expired. Without it, the
        // request is sent to the login page, which looks the same as having no connection.
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    // Access answers with a web page rather than JSON, so an unreadable answer isn't an error yet.
    answer = await response.json().catch((error) => {
      if (!(error instanceof SyntaxError)) throw error;
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    console.error(error);
    throw new ApiError("Couldn't reach OnPace. Check your connection and try again.");
  }

  if (response.status === 401) throw new ApiError("Your sign-in has expired.", "signed-out");
  if (response.ok && answer !== undefined) return answer as T;

  const { error, code } = (answer ?? {}) as { error?: string; code?: string };
  throw new ApiError(error ?? "Something went wrong. Try again.", code === "not-set-up" ? code : "other");
}
