import { isDay } from "../rules/dates.ts";
import { ENTRIES, type Entry, type PlanWeekday } from "../rules/month.ts";
import type { Settings } from "./store.ts";

/** Turns what a request sent into values the rules can trust, or says what's wrong with it. */
type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export function checkEntry(body: unknown): Checked<Entry> {
  const entry = ENTRIES.find((known) => known === field(body, "entry"));
  if (!entry) return { ok: false, error: `Send an entry that is one of: ${ENTRIES.join(", ")}` };
  return { ok: true, value: entry };
}

export function checkSettings(body: unknown): Checked<Settings> {
  const plan = field(body, "weeklyPlan");
  if (!Array.isArray(plan) || !plan.every(isPlanWeekday)) {
    return { ok: false, error: "The weekly plan must be a list of weekdays, from 1 (Monday) to 5 (Friday)" };
  }
  const startDate = field(body, "startDate");
  if (typeof startDate !== "string" || !isDay(startDate)) {
    return { ok: false, error: "The start date must be a real date, written YYYY-MM-DD" };
  }
  return { ok: true, value: { weeklyPlan: [...new Set(plan)].sort(), startDate } };
}

function isPlanWeekday(value: unknown): value is PlanWeekday {
  return typeof value === "number" && [1, 2, 3, 4, 5].includes(value);
}

function field(body: unknown, name: string): unknown {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>)[name] : undefined;
}
