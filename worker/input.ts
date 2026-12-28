import { MAX_DAYS_AT_ONCE, type DayChange } from "../rules/changes.ts";
import { isDay } from "../rules/dates.ts";
import { ENTRIES, type Entry } from "../rules/month.ts";
import type { PlanWeekday, SettingsChange } from "../rules/plans.ts";

/** Turns what a request sent into values the rules can trust, or says what's wrong with it. */
type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export function checkEntry(body: unknown): Checked<Entry> {
  const entry = ENTRIES.find((known) => known === field(body, "entry"));
  if (!entry) return { ok: false, error: `Send an entry that is one of: ${ENTRIES.join(", ")}` };
  return { ok: true, value: entry };
}

export function checkChanges(body: unknown): Checked<DayChange[]> {
  const list = field(body, "changes");
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_DAYS_AT_ONCE) {
    return { ok: false, error: `Send a list of 1 to ${MAX_DAYS_AT_ONCE} changes` };
  }
  const changes: DayChange[] = [];
  for (const item of list) {
    const date = field(item, "date");
    if (typeof date !== "string" || !isDay(date)) {
      return { ok: false, error: "Every day must be a real date, written YYYY-MM-DD" };
    }
    const clear = field(item, "entry") === "clear";
    const entry = clear ? { ok: true as const, value: "clear" as const } : checkEntry(item);
    if (!entry.ok) return entry;
    changes.push({ date, entry: entry.value });
  }
  if (new Set(changes.map(({ date }) => date)).size < changes.length) {
    return { ok: false, error: "Send each day only once" };
  }
  return { ok: true, value: changes };
}

export function checkSettings(body: unknown): Checked<SettingsChange> {
  const weeklyPlan = checkWeekdays(field(body, "weeklyPlan"));
  if (!weeklyPlan) {
    return { ok: false, error: "The weekly plan must be a list of weekdays, from 1 (Monday) to 5 (Friday)" };
  }
  const targetDays = checkWeekdays(field(body, "targetDays"));
  if (!targetDays) {
    return { ok: false, error: "The target days must be a list of weekdays, from 1 (Monday) to 5 (Friday)" };
  }
  // A target of nothing would always be met.
  if (targetDays.length === 0) return { ok: false, error: "Choose at least one day that sets the target" };

  const startDate = field(body, "startDate");
  if (typeof startDate !== "string" || !isDay(startDate)) {
    return { ok: false, error: "The start date must be a real date, written YYYY-MM-DD" };
  }
  const from = field(body, "from");
  if (from === undefined) return { ok: true, value: { weeklyPlan, targetDays, startDate } };
  if (typeof from !== "string" || !isDay(from)) {
    return { ok: false, error: "The day a change starts must be a real date, written YYYY-MM-DD" };
  }
  return { ok: true, value: { weeklyPlan, targetDays, startDate, from } };
}

/** The weekdays in order and without repeats, or undefined if it isn't a list of them. */
function checkWeekdays(value: unknown): PlanWeekday[] | undefined {
  if (!Array.isArray(value) || !value.every(isPlanWeekday)) return undefined;
  return [...new Set(value)].sort();
}

function isPlanWeekday(value: unknown): value is PlanWeekday {
  return typeof value === "number" && [1, 2, 3, 4, 5].includes(value);
}

function field(body: unknown, name: string): unknown {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>)[name] : undefined;
}
