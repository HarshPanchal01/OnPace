import { addDays, daysBetween, mondayOf, type Day } from "./dates.ts";
import type { DayState } from "./month.ts";
import { lastReached } from "./progress.ts";

/** What is logged with one tap a day. Adding one also needs a migration, because the database checks the name. */
export const HABITS = ["stretching", "reading", "gym"] as const;
export type Habit = (typeof HABITS)[number];

/** A day a habit was done. There's nothing stored for a day it wasn't. */
export type HabitDay = { date: Day; habit: Habit };

/** How many days a week a habit should be done, from one Monday until the next goal. 0 means there's no goal. */
export type HabitGoal = { habit: Habit; from: Day; days: number };

export type HabitSummary = {
  habit: Habit;
  /** Every day it was done, oldest first. */
  days: Day[];
  /** How many of the last 7 days it was done, counting today. */
  lastSeven: number;
  /** How many days it was done this week, which starts on Monday. */
  thisWeek: number;
  /** How many days a week it should be done. Missing if there's no goal now. */
  goal?: number;
  /** How many weeks in a row met their goal. */
  streak: number;
  /** The highest milestone reached, counting every day it was ever done. */
  milestone?: number;
};

/** What the API sends to the page about the habits. */
export type HabitsView = {
  today: Day;
  habits: HabitSummary[];
  /** Every goal there has been, oldest first, because a full day depends on the ones in use that week. */
  goals: HabitGoal[];
};

const WEEKS_SHOWN = 5;

/** Every day in the recent weeks, oldest first. They start on a Monday and end on the Sunday after today. */
export function recentDays(today: Day): Day[] {
  const first = addDays(mondayOf(today), -7 * (WEEKS_SHOWN - 1));
  return daysBetween(first, addDays(first, 7 * WEEKS_SHOWN - 1));
}

/** Works out what to show. The days must go back to the beginning, for the streaks and milestones. */
export function summarizeHabits(done: readonly HabitDay[], goals: readonly HabitGoal[], today: Day): HabitsView {
  const weekAgo = addDays(today, -6);
  const monday = mondayOf(today);
  const oldestFirst = [...goals].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  return {
    today,
    goals: oldestFirst,
    habits: HABITS.map((habit) => {
      const days = done
        .filter((day) => day.habit === habit && day.date <= today)
        .map(({ date }) => date)
        .sort();
      const own = oldestFirst.filter((goal) => goal.habit === habit);
      const goal = goalOn(own, monday)?.days;
      const milestone = lastReached(days.length, [10, 25], 50);
      return {
        habit,
        days,
        lastSeven: days.filter((date) => date >= weekAgo).length,
        thisWeek: days.filter((date) => date >= monday).length,
        ...(goal && { goal }),
        streak: weekStreak(days, own, monday),
        ...(milestone && { milestone }),
      };
    }),
  };
}

/** The goal for the week that starts on a Monday. The goals must be oldest first. */
export const goalOn = (goals: readonly HabitGoal[], monday: Day) => goals.findLast(({ from }) => from <= monday);

/**
 * How many weeks in a row met their goal. The days and goals must be oldest first. Three kinds of week that didn't meet one are passed over: the
 * current one, one without a goal, and the one a goal was set or changed in, because it was partly over.
 */
function weekStreak(days: readonly Day[], goals: readonly HabitGoal[], thisMonday: Day): number {
  const start = goals[0]?.from;
  if (!start) return 0;

  let streak = 0;
  // Both the weeks and the days are in order, so one pass is enough. Finding each day's Monday would be much slower.
  let next = days.findIndex((date) => date >= start);
  if (next === -1) next = days.length;
  for (let monday = start; monday <= thisMonday; ) {
    const nextMonday = addDays(monday, 7);
    const first = next;
    while (next < days.length && days[next]! < nextMonday) next += 1;
    const goal = goalOn(goals, monday);
    if (goal && goal.days > 0) {
      if (next - first >= goal.days) streak += 1;
      else if (monday !== thisMonday && goal.from !== monday) streak = 0;
    }
    monday = nextMonday;
  }
  return streak;
}

/** What a full day needs of a habit without a goal. Rest is part of going to the gym, so that one is never asked for daily. */
const DAILY_WITHOUT_GOAL: Record<Habit, boolean> = { stretching: true, reading: true, gym: false };

/**
 * Prepares a check of whether a day did its part for every habit: it was done that day, or the days before it that week
 * already met its goal. Only earlier days count, so what happens later never changes a day, and every Monday starts over.
 * A day with nothing done never passes, even when every goal is met.
 */
export function habitsMetCheck({ habits, goals }: Pick<HabitsView, "habits" | "goals">): (day: Day) => boolean {
  const each = habits.map(({ habit, days }) => ({ habit, days: new Set(days), goals: goals.filter((goal) => goal.habit === habit) }));
  return (day) => {
    if (!each.some(({ days }) => days.has(day))) return false;
    const monday = mondayOf(day);
    const earlier = day === monday ? [] : daysBetween(monday, addDays(day, -1));
    return each.every(({ habit, days, goals: own }) => {
      if (days.has(day)) return true;
      const goal = goalOn(own, monday)?.days;
      return goal ? earlier.filter((date) => days.has(date)).length >= goal : !DAILY_WITHOUT_GOAL[habit];
    });
  };
}

/**
 * Whether a day is worth celebrating: it did its part for the habits (see `habitsMetCheck`), and the owner was in if
 * they were due in. A weekend or day off can be a full day too, so nothing here is a reason to go in more than planned.
 */
export function isFullDay(state: DayState, habitsMet: boolean): boolean {
  return habitsMet && (state === "confirmed" || state === "none" || state === "day-off");
}

/** Why a habit can't be saved for a day, in words for the owner. Undefined if it can. */
export function whyHabitRefused(date: Day, today: Day): string | undefined {
  return date > today ? "You can't log a day that hasn't happened yet" : undefined;
}
