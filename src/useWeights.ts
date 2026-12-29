import { useCallback, useEffect, useRef, useState } from "react";
import type { Day } from "../rules/dates.ts";
import type { Aim, WeightPageView } from "../rules/routine.ts";
import type { Unit } from "../rules/weight.ts";
import { asApiError, changeWeight, changeWeightAim, changeWeightUnit, loadWeights, type ApiError } from "./api.ts";

export type Weights = {
  /** What is stored. Missing until it has been loaded. */
  view: WeightPageView | undefined;
  saving: boolean;
  loadProblem: ApiError | undefined;
  saveProblem: ApiError | undefined;
  load: () => Promise<void>;
  /** Saves a day's weight, or removes it if there are no grams. Tells whether it's now stored that way. */
  save: (date: Day, grams: number | undefined) => Promise<boolean>;
  setUnit: (unit: Unit) => Promise<boolean>;
  setAim: (aim: Aim) => Promise<boolean>;
};

const gramsOn = (view: WeightPageView, date: Day) => view.points.find((point) => point.date === date)?.grams;

/** Holds what the page knows about weight. Like a month, it only ever comes from the API's answer. */
export function useWeights(): Weights {
  const [view, setView] = useState<WeightPageView>();
  const [saving, setSaving] = useState(false);
  const [loadProblem, setLoadProblem] = useState<ApiError>();
  const [saveProblem, setSaveProblem] = useState<ApiError>();
  const busy = useRef(false);
  const loading = useRef<AbortController>(undefined);

  const load = useCallback(async () => {
    // The answer to the change will be newer than this one.
    if (busy.current) return;
    loading.current?.abort();
    const { signal } = (loading.current = new AbortController());
    try {
      const answer = await loadWeights(signal);
      if (signal.aborted) return;
      setView(answer);
      setLoadProblem(undefined);
    } catch (error) {
      if (!signal.aborted) setLoadProblem(asApiError(error));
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

  /** Sends one change at a time. `isStored` tells whether an answer already has it. */
  async function change(send: () => Promise<WeightPageView>, isStored: (view: WeightPageView) => boolean): Promise<boolean> {
    if (busy.current) return false;
    busy.current = true;
    // An answer asked for before this change would arrive without it.
    loading.current?.abort();
    setSaving(true);
    setSaveProblem(undefined);
    try {
      setView(await send());
      setLoadProblem(undefined);
      return true;
    } catch (error) {
      // If only the answer got lost, the change was saved. Loading again shows which it was.
      const stored = await loadWeights().catch(() => undefined);
      if (stored) setView(stored);
      if (stored && isStored(stored)) return true;
      setSaveProblem(asApiError(error));
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return {
    view,
    saving,
    loadProblem,
    saveProblem,
    load,
    save: (date, grams) =>
      change(
        () => changeWeight(date, grams),
        (stored) => gramsOn(stored, date) === grams,
      ),
    setUnit: (unit) =>
      change(
        () => changeWeightUnit(unit),
        (stored) => stored.unit === unit,
      ),
    setAim: (aim) =>
      change(
        () => changeWeightAim(aim),
        (stored) => stored.aim === aim,
      ),
  };
}
