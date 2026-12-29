import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { DayChange } from "../rules/changes.ts";
import { addMonths, todayInToronto, type Day, type Month } from "../rules/dates.ts";
import type { Entry, MonthView } from "../rules/month.ts";
import { asApiError, changeDay, changeDays, loadMonth, type ApiError } from "./api.ts";
import { useBackToClose } from "./back.ts";
import { BackupReminder } from "./Backup.tsx";
import { CatchUp } from "./CatchUp.tsx";
import { DaysOffPanel } from "./DaysOffPanel.tsx";
import { HabitsToday } from "./HabitsToday.tsx";
import { MonthPage, type Change } from "./MonthPage.tsx";
import { Problem } from "./Problem.tsx";
import { Rewards } from "./Rewards.tsx";
import { SettingsPage, SetupPage } from "./SettingsForm.tsx";
import { useHabits } from "./useHabits.ts";
import { WeightPage } from "./WeightPage.tsx";

/**
 * Holds what the page knows. A month only ever comes from the API's answer, so the page
 * can't show something that wasn't stored.
 */
export function App() {
  const [month, setMonth] = useState<Month>(() => todayInToronto(new Date()).slice(0, 7));
  const [view, setView] = useState<MonthView>();
  const [problem, setProblem] = useState<ApiError>();
  const [change, setChange] = useState<Change>();
  const [openDay, setOpenDay] = useState<Day>();
  const [daysOffOpen, setDaysOffOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);

  const chooseDay = useCallback((day: Day | undefined) => {
    setOpenDay(day);
    // Closing the panel or opening another day puts an old failure away.
    setChange((current) => (current?.status === "failed" ? undefined : current));
  }, []);

  useBackToClose(settingsOpen || weightOpen || daysOffOpen || recentOpen || openDay !== undefined, () => {
    chooseDay(undefined);
    setDaysOffOpen(false);
    setSettingsOpen(false);
    setWeightOpen(false);
    openRecent(false);
  });

  // The month on screen now, for a change that takes a while to save.
  const latestMonth = useRef(month);
  useEffect(() => {
    latestMonth.current = month;
  }, [month]);

  // Months the API has already sent, so that changing month feels instant. Each is still loaded again
  // when it's shown, and all are dropped when anything might have changed.
  const ready = useRef(new Map<Month, MonthView>());
  const show = useCallback((answer: MonthView) => {
    ready.current.set(answer.month, answer);
    setView(answer);
    setProblem(undefined);
  }, []);

  // Only the newest request to load a month may change the page. Older answers may be out of date.
  const loading = useRef<AbortController>(undefined);
  const startLoading = useCallback(() => {
    loading.current?.abort();
    return (loading.current = new AbortController()).signal;
  }, []);

  /** Loads the months on either side. If one fails, it's simply loaded when it's needed. */
  const loadNearby = useCallback((around: Month, signal: AbortSignal) => {
    for (const month of [addMonths(around, 1), addMonths(around, -1)]) {
      if (ready.current.has(month)) continue;
      loadMonth(month, signal).then(
        (answer) => !signal.aborted && ready.current.set(month, answer),
        () => {},
      );
    }
  }, []);

  const load = useCallback(
    async (wanted: Month) => {
      const signal = startLoading();
      try {
        const answer = await loadMonth(wanted, signal);
        if (signal.aborted) return;
        show(answer);
        loadNearby(wanted, signal);
      } catch (error) {
        if (!signal.aborted) setProblem(asApiError(error));
      }
    },
    [startLoading, show, loadNearby],
  );

  /** Loads a month after something may have changed, so nothing loaded earlier can be trusted. */
  const reload = useCallback(
    (wanted: Month) => {
      ready.current.clear();
      return load(wanted);
    },
    [load],
  );

  useEffect(() => {
    void load(month);
    // A phone can show a page it opened days ago, or one that the PC has changed since.
    const refresh = () => {
      if (document.visibilityState === "visible") void reload(month);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      loading.current?.abort();
    };
  }, [month, load, reload]);

  const habits = useHabits(() => void reload(month));
  const { load: loadHabits, forgetProblem } = habits;
  const reloadAll = () => Promise.all([reload(latestMonth.current), loadHabits()]).then(() => {});

  /** Opens or closes the recent weeks, and puts an old failure away. */
  function openRecent(open: boolean) {
    setRecentOpen(open);
    forgetProblem();
  }

  function openSettings() {
    setSettingsOpen(true);
    forgetProblem();
  }

  function openWeight() {
    setWeightOpen(true);
    forgetProblem();
  }

  function changeMonth(wanted: Month) {
    setMonth(wanted);
    const answer = ready.current.get(wanted);
    if (answer) setView(answer);
  }

  async function save(date: Day, entry: Entry | "clear") {
    // A month asked for before this change would arrive without it.
    loading.current?.abort();
    setChange({ status: "saving", date, entry });
    try {
      const answer = await changeDay(date, entry);
      // A refresh may have started while this was being saved.
      const signal = startLoading();
      ready.current.clear();
      show(answer);
      loadNearby(answer.month, signal);
      setChange(undefined);
      setOpenDay(undefined);
    } catch (error) {
      setChange({ status: "failed", date, entry, problem: asApiError(error) });
      setOpenDay(date);
      // If only the answer got lost, the change was saved. Loading again shows which it was.
      void reload(date.slice(0, 7));
    }
  }

  /** Saves changes to several days, which can be in months that aren't on screen. */
  async function saveSeveral(changes: DayChange[]) {
    try {
      await changeDays(changes);
    } finally {
      // Also after a failure: if only the answer got lost, the changes were saved.
      await reload(latestMonth.current);
    }
  }

  if (problem?.code === "not-set-up") return <SetupPage onSaved={reloadAll} />;
  if (settingsOpen) {
    return (
      <SettingsPage
        habits={habits}
        onClose={() => {
          setSettingsOpen(false);
          forgetProblem();
        }}
        // Restoring a file also replaces the habits.
        onChanged={reloadAll}
      />
    );
  }

  if (weightOpen) return <WeightPage onClose={() => setWeightOpen(false)} />;

  // Usually both fail for the same reason, so one message is enough.
  const loadProblem = problem ?? habits.loadProblem;
  // Until the new month arrives, the old one must not appear under its name.
  const shown = view?.month === month ? view : undefined;
  return (
    // Wide screens get two columns: the calendar on the right, and everything else on the left. The second
    // row takes the spare height, so a tall calendar doesn't push the parts on the left away from each other.
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-4 lg:grid lg:max-w-[120rem] lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-5 lg:p-6 2xl:grid-cols-[26rem_minmax(0,1fr)]">
      <MonthPage
        month={month}
        view={shown}
        change={change}
        openDay={openDay}
        onMonth={changeMonth}
        onOpenDay={chooseDay}
        onChoose={save}
        // Both come from the last month loaded, because they're the same whichever month is on screen.
        rewards={view && <Rewards rewards={view.rewards} />}
        habitsView={habits.view}
        habits={<HabitsToday habits={habits} recentOpen={recentOpen} onRecent={openRecent} />}
        catchUp={<CatchUp questions={view?.questions ?? []} onSave={saveSeveral} />}
      />
      <div className="flex flex-col gap-4 lg:gap-5">
        <div className="flex gap-2">
          <DaysOffPanel open={daysOffOpen} onOpen={setDaysOffOpen} onSave={saveSeveral} />
          <Button variant="outline" className="h-11 flex-1 lg:h-10" onClick={openWeight}>
            Weight
          </Button>
          <Button variant="outline" className="h-11 flex-1 lg:h-10" onClick={openSettings}>
            Settings
          </Button>
        </div>
        {view?.backupDue && <BackupReminder onDownloaded={() => reload(latestMonth.current)} />}
        {loadProblem && <Problem problem={loadProblem} stale={shown !== undefined} onRetry={reloadAll} />}
      </div>
    </main>
  );
}
