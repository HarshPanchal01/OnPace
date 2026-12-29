import { useCallback, useEffect, useRef, useState } from "react";
import { todayInToronto } from "../rules/dates.ts";
import type { Habit, HabitDay, HabitsView } from "../rules/habits.ts";
import { asApiError, changeHabit, changeHabitGoal, loadHabits, type ApiError } from "./api.ts";

export type Habits = {
  /** What is stored. Missing until it has been loaded. */
  view: HabitsView | undefined;
  /** The days being changed, which show that they're saving. */
  saving: readonly HabitDay[];
  loadProblem: ApiError | undefined;
  saveProblem: ApiError | undefined;
  load: () => Promise<void>;
  /** Logs a habit for a day, or undoes it if it's logged already. */
  toggle: (day: HabitDay) => void;
  /** The habits whose goal is being changed. */
  savingGoals: readonly Habit[];
  /** Changes how many days a week a habit should be done. 0 removes the goal. */
  setGoal: (habit: Habit, days: number) => void;
  /** Puts an old failure away. */
  forgetProblem: () => void;
};

const isLogged = (view: HabitsView, { habit, date }: HabitDay) =>
  view.habits.some((summary) => summary.habit === habit && summary.days.includes(date));

export const isSame = (a: HabitDay, b: HabitDay) => a.habit === b.habit && a.date === b.date;

/** Holds what the page knows about the habits. Like a month, it only ever comes from the API's answer. */
export function useHabits(onNewDay: () => void): Habits {
  const [view, setView] = useState<HabitsView>();
  const [saving, setSaving] = useState<readonly HabitDay[]>([]);
  const [savingGoals, setSavingGoals] = useState<readonly Habit[]>([]);
  const [loadProblem, setLoadProblem] = useState<ApiError>();
  const [saveProblem, setSaveProblem] = useState<ApiError>();

  // Both habits can be tapped at once. The changes are sent one after another, so that the last
  // answer to arrive is always the newest.
  const lastSave = useRef(Promise.resolve());
  const waiting = useRef(0);
  const loading = useRef<AbortController>(undefined);

  const load = useCallback(async () => {
    // The answer to the change will be newer than this one.
    if (waiting.current > 0) return;
    loading.current?.abort();
    const { signal } = (loading.current = new AbortController());
    try {
      const answer = await loadHabits(signal);
      if (signal.aborted) return;
      setView(answer);
      setLoadProblem(undefined);
      setSaveProblem(undefined);
    } catch (error) {
      const problem = asApiError(error);
      // Before OnPace is set up, the month asks for the settings, so there's nothing to add.
      if (!signal.aborted && problem.code !== "not-set-up") setLoadProblem(problem);
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      loading.current?.abort();
    };
  }, [load]);

  /** Sends a change after the ones before it. `isStored` tells whether an answer already has it. */
  function save(send: () => Promise<HabitsView>, isStored: (view: HabitsView) => boolean): Promise<void> {
    // An answer asked for before this change would arrive without it.
    loading.current?.abort();
    setSaveProblem(undefined);
    waiting.current += 1;
    return (lastSave.current = lastSave.current.then(() => sendNow(send, isStored)));
  }

  async function sendNow(send: () => Promise<HabitsView>, isStored: (view: HabitsView) => boolean) {
    try {
      setView(await send());
      setLoadProblem(undefined);
    } catch (error) {
      // If only the answer got lost, the change was saved. Loading again shows which it was.
      const stored = await loadHabits().catch(() => undefined);
      if (stored) setView(stored);
      if (!stored || !isStored(stored)) setSaveProblem(asApiError(error));
    } finally {
      waiting.current -= 1;
    }
  }

  function toggle(day: HabitDay) {
    if (!view || saving.some((other) => isSame(other, day))) return;
    // A page left open past midnight still shows yesterday as today, so show the new day before saving anything.
    if (view.today !== todayInToronto(new Date())) {
      void load();
      onNewDay();
      return;
    }
    const done = !isLogged(view, day);
    setSaving((days) => [...days, day]);
    void save(
      () => changeHabit(day, done),
      (stored) => isLogged(stored, day) === done,
    ).then(() => setSaving((days) => days.filter((other) => !isSame(other, day))));
  }

  function setGoal(habit: Habit, days: number) {
    if (savingGoals.includes(habit)) return;
    setSavingGoals((habits) => [...habits, habit]);
    void save(
      () => changeHabitGoal(habit, days),
      (stored) => stored.habits.some((summary) => summary.habit === habit && (summary.goal ?? 0) === days),
    ).then(() => setSavingGoals((habits) => habits.filter((other) => other !== habit)));
  }

  const forgetProblem = useCallback(() => setSaveProblem(undefined), []);
  return { view, saving, savingGoals, loadProblem, saveProblem, load, toggle, setGoal, forgetProblem };
}
