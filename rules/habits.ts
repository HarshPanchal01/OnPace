import { addDays, daysBetween, weekdayOf, type Day } from "./dates.ts";

/** The daily habits. Adding one also needs a migration, because the database checks the name. */
export const HABITS = ["stretching", "reading"] as const;
export type Habit = (typeof HABITS)[number];

/** A day a habit was done. There's nothing stored for a day it wasn't. */
export type HabitDay = { date: Day; habit: Habit };

export type HabitSummary = {
  habit: Habit;
  /** The days it was done in the recent weeks, oldest first. */
  days: Day[];
  /** How many of the last 7 days it was done, counting today. */
  lastSeven: number;
};

/** What the API sends to the page about the habits. */
export type HabitsView = { today: Day; habits: HabitSummary[] };

const WEEKS_SHOWN = 5;

/** The first day of the recent weeks: a Monday, so that today's week is the last one. */
export function firstRecentDay(today: Day): Day {
  const sinceMonday = (weekdayOf(today) + 6) % 7;
  return addDays(today, -sinceMonday - 7 * (WEEKS_SHOWN - 1));
}

/** Every day in the recent weeks, oldest first, up to the Sunday after today. */
export function recentDays(today: Day): Day[] {
  const first = firstRecentDay(today);
  return daysBetween(first, addDays(first, 7 * WEEKS_SHOWN - 1));
}

/** Works out what to show from the days that are stored. */
export function summarizeHabits(done: readonly HabitDay[], today: Day): HabitsView {
  const first = firstRecentDay(today);
  const weekAgo = addDays(today, -6);
  return {
    today,
    habits: HABITS.map((habit) => {
      const days = done
        .filter((day) => day.habit === habit && day.date >= first && day.date <= today)
        .map(({ date }) => date)
        .sort();
      return { habit, days, lastSeven: days.filter((date) => date >= weekAgo).length };
    }),
  };
}

/** Why a habit can't be saved for a day, in words for the owner. Undefined if it can. */
export function whyHabitRefused(date: Day, today: Day): string | undefined {
  return date > today ? "You can't log a day that hasn't happened yet" : undefined;
}
