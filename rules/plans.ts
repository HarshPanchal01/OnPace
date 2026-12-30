import type { Day, Weekday } from "./dates.ts";

/** The app never plans weekends on its own, so the plan and the target can't hold them. */
export type PlanWeekday = Exclude<Weekday, 0 | 6>;

/** What the owner chooses about a normal week. Monday is 1 and Friday is 5. */
export type WeekChoice = {
  /** The days the owner usually goes in. */
  weeklyPlan: readonly PlanWeekday[];
  /** The days that set the monthly target. */
  targetDays: readonly PlanWeekday[];
};

/** A choice and the day it starts. It lasts until the next one starts. */
export type PlanPeriod = WeekChoice & { from: Day };

/** The settings as the page shows them. The plan and target days are the ones in use today. */
export type SettingsView = WeekChoice & {
  today: Day;
  startDate: Day;
  /** Changes that haven't started yet, soonest first. */
  upcoming: PlanPeriod[];
  /** The day all the data was last downloaded. Missing if it never was. */
  lastDownload?: Day;
};

/** The settings as the page sends them. */
export type SettingsChange = WeekChoice & {
  startDate: Day;
  /** When the plan and target days start. Today if missing. The first ones always apply from the start date. */
  from?: Day;
};

/**
 * Why tracking can't start on a day, or undefined if it can. Everything since the start is asked about, so it
 * can't be a day that has passed. The one already in use stays valid, or no other setting could be saved.
 */
export function whyStartRefused(startDate: Day, today: Day, current?: Day): string | undefined {
  // Dates written YYYY-MM-DD sort in calendar order, so they can be compared as text.
  if (startDate >= today || startDate === current) return undefined;
  return "Tracking can start today or later, not on a day that has passed";
}

/** The plan in use on a day. Plans are in order, and the first also covers the days before it. */
export function planOn(plans: readonly PlanPeriod[], date: Day): PlanPeriod | undefined {
  return plans.findLast(({ from }) => from <= date) ?? plans[0];
}

/** The changes that haven't started. The first plan always has, because it covers every day before it. */
export function upcomingPlans(plans: readonly PlanPeriod[], today: Day): PlanPeriod[] {
  return plans.slice(1).filter(({ from }) => from > today);
}

/**
 * The plans after the owner makes a change that starts today or later. Days before it keep what
 * they had, and changes that start on other days stay.
 *
 * A change replaces one that starts on the same day. One that changes nothing isn't kept.
 */
export function changePlan(plans: readonly PlanPeriod[], change: PlanPeriod, today: Day): PlanPeriod[] {
  // Tracking can start in the future, but its plan is in use already. Without this, that plan
  // would come back on the start date and undo a change made before it.
  const known = plans.map((plan, index) => (index === 0 && plan.from > today ? { ...plan, from: today } : plan));

  const before = known.filter(({ from }) => from < change.from);
  const after = known.filter(({ from }) => from > change.from);
  const last = before.at(-1);
  return [...before, ...(last && sameChoice(last, change) ? [] : [change]), ...after];
}

function sameChoice(a: WeekChoice, b: WeekChoice): boolean {
  return a.weeklyPlan.join() === b.weeklyPlan.join() && a.targetDays.join() === b.targetDays.join();
}
