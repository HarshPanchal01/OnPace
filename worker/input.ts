import { BACKUP_VERSION, type Backup } from "../rules/backup.ts";
import { MAX_DAYS_AT_ONCE, whyRefused, type DayChange } from "../rules/changes.ts";
import { isDay, mondayOf, type Day } from "../rules/dates.ts";
import { HABITS, whyHabitRefused, type Habit, type HabitDay, type HabitGoal } from "../rules/habits.ts";
import { ENTRIES, type Entry } from "../rules/month.ts";
import type { PlanPeriod, PlanWeekday, SettingsChange } from "../rules/plans.ts";
import { AIMS, type Aim } from "../rules/routine.ts";
import { UNITS, whyWeightRefused, type Unit, type Weight } from "../rules/weight.ts";

/** Turns what a request sent into values the rules can trust, or says what's wrong with it. */
type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export function checkEntry(body: unknown): Checked<Entry> {
  const entry = ENTRIES.find((known) => known === field(body, "entry"));
  if (!entry) return { ok: false, error: `Send an entry that is one of: ${ENTRIES.join(", ")}` };
  return { ok: true, value: entry };
}

export const findHabit = (name: unknown): Habit | undefined => HABITS.find((known) => known === name);

export function checkGoalDays(body: unknown): Checked<number> {
  const days = field(body, "days");
  if (typeof days === "number" && Number.isInteger(days) && days >= 0 && days <= 7) return { ok: true, value: days };
  return { ok: false, error: "A goal must be a whole number of days, from 1 to 7, or 0 for no goal" };
}

export function checkGrams(body: unknown): Checked<number> {
  const grams = field(body, "grams");
  if (typeof grams === "number" && Number.isInteger(grams)) return { ok: true, value: grams };
  return { ok: false, error: "A weight must be a whole number of grams" };
}

export const findUnit = (name: unknown): Unit | undefined => UNITS.find((known) => known === name);

export function checkUnit(body: unknown): Checked<Unit> {
  const unit = findUnit(field(body, "unit"));
  return unit ? { ok: true, value: unit } : { ok: false, error: `The unit must be one of: ${UNITS.join(", ")}` };
}

export const findAim = (name: unknown): Aim | undefined => AIMS.find((known) => known === name);

export function checkAim(body: unknown): Checked<Aim> {
  const aim = findAim(field(body, "aim"));
  return aim ? { ok: true, value: aim } : { ok: false, error: `The aim must be one of: ${AIMS.join(", ")}` };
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
  if (hasRepeats(changes.map(({ date }) => date))) {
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

/** Checks a whole backup before any of it is stored, because the file could be damaged or edited. */
export function checkBackup(body: unknown, today: Day): Checked<Backup> {
  if (field(body, "app") !== "onpace") return { ok: false, error: "This isn't a file downloaded from OnPace" };
  const version = field(body, "version");
  if (typeof version === "number" && version > BACKUP_VERSION) {
    return { ok: false, error: "This file comes from a newer version of OnPace. Update this copy first" };
  }
  if (version !== 1 && version !== 2 && version !== 3 && version !== 4 && version !== 5 && version !== BACKUP_VERSION) return damaged("its version is missing");

  const startDate = field(body, "startDate");
  if (typeof startDate !== "string" || !isDay(startDate)) return damaged("its start date isn't a real date");
  const downloadedOn = field(body, "downloadedOn");
  if (typeof downloadedOn !== "string" || !isDay(downloadedOn) || downloadedOn > today) {
    return damaged("its download date isn't a real date up to today");
  }

  const planList = field(body, "plans");
  if (!Array.isArray(planList) || planList.length === 0) return damaged("it has no weekly plan");
  const plans: PlanPeriod[] = [];
  for (const item of planList) {
    const from = field(item, "from");
    if (typeof from !== "string" || !isDay(from)) return damaged("a weekly plan doesn't start on a real date");
    const weeklyPlan = checkWeekdays(field(item, "weeklyPlan"));
    const targetDays = checkWeekdays(field(item, "targetDays"));
    if (!weeklyPlan || !targetDays?.length) return damaged(`the plan from ${from} has the wrong weekdays`);
    plans.push({ from, weeklyPlan, targetDays });
  }
  if (hasRepeats(plans.map(({ from }) => from))) return damaged("two weekly plans start on the same day");

  const dayList = field(body, "days");
  if (!Array.isArray(dayList)) return damaged("its list of days is missing");
  const days: Backup["days"] = [];
  for (const item of dayList) {
    const date = field(item, "date");
    if (typeof date !== "string" || !isDay(date)) return damaged("one of its days isn't a real date");
    const entry = checkEntry(item);
    if (!entry.ok) return damaged(`${date} has an unknown entry`);
    // A day can be planned and the start date moved past it later, so that isn't a reason to refuse.
    const refusal = whyRefused(entry.value, date, { today, startDate: date });
    if (refusal) return { ok: false, error: `${date}: ${refusal}` };
    days.push({ date, entry: entry.value });
  }
  if (hasRepeats(days.map(({ date }) => date))) return damaged("it has the same day twice");

  // Version 1 is from before there were habits.
  const habitList = version === 1 ? [] : field(body, "habitDays");
  if (!Array.isArray(habitList)) return damaged("its list of habits is missing");
  const habitDays: HabitDay[] = [];
  for (const item of habitList) {
    const date = field(item, "date");
    if (typeof date !== "string" || !isDay(date)) return damaged("a habit's day isn't a real date");
    const habit = findHabit(field(item, "habit"));
    if (!habit) return damaged(`${date} has an unknown habit`);
    const refusal = whyHabitRefused(date, today);
    if (refusal) return { ok: false, error: `${date}: ${refusal}` };
    habitDays.push({ date, habit });
  }
  if (hasRepeats(habitDays.map(({ date, habit }) => `${date} ${habit}`))) return damaged("it has the same habit twice on one day");

  // Versions 1 and 2 are from before habits had goals.
  const goalList = version < 3 ? [] : field(body, "habitGoals");
  if (!Array.isArray(goalList)) return damaged("its list of goals is missing");
  const habitGoals: HabitGoal[] = [];
  for (const item of goalList) {
    const habit = findHabit(field(item, "habit"));
    const from = field(item, "from");
    const goal = checkGoalDays(item);
    if (!habit || !goal.ok) return damaged("one of its goals is unknown");
    if (typeof from !== "string" || !isDay(from) || from !== mondayOf(from) || from > today) {
      return damaged("a goal doesn't start on a Monday up to today");
    }
    habitGoals.push({ habit, from, days: goal.value });
  }
  if (hasRepeats(habitGoals.map(({ habit, from }) => `${habit} ${from}`))) return damaged("two goals start in the same week");

  // Versions 1 to 3 are from before there were weights.
  const weightList = version < 4 ? [] : field(body, "weights");
  if (!Array.isArray(weightList)) return damaged("its list of weights is missing");
  const weights: Weight[] = [];
  for (const item of weightList) {
    const date = field(item, "date");
    if (typeof date !== "string" || !isDay(date)) return damaged("a weight's day isn't a real date");
    const grams = checkGrams(item);
    if (!grams.ok) return damaged(`the weight on ${date} isn't a whole number of grams`);
    const weight = { date, grams: grams.value };
    const refusal = whyWeightRefused(weight, today);
    if (refusal) return { ok: false, error: `${date}: ${refusal}` };
    weights.push(weight);
  }
  if (hasRepeats(weights.map(({ date }) => date))) return damaged("it has two weights on one day");
  const unit = version < 4 ? undefined : field(body, "weightUnit");
  const weightUnit = findUnit(unit);
  if (unit !== undefined && !weightUnit) return damaged("its unit for weights is unknown");
  // Versions 1 to 5 are from before the weight had an aim.
  const aim = version < 6 ? undefined : field(body, "weightAim");
  const weightAim = findAim(aim);
  if (aim !== undefined && !weightAim) return damaged("its aim for the weight is unknown");

  return {
    ok: true,
    value: {
      app: "onpace",
      version: BACKUP_VERSION,
      downloadedOn,
      startDate,
      plans,
      days,
      habitDays,
      habitGoals,
      weights,
      weightUnit,
      weightAim,
    },
  };
}

const damaged = (why: string) => ({ ok: false as const, error: `This file can't be restored, because ${why}` });

const hasRepeats = (values: string[]) => new Set(values).size < values.length;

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
