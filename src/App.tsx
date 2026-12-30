import { useCallback, useEffect, useRef, useState } from "react";
import type { DayChange } from "../rules/changes.ts";
import { addMonths, monthOnNewDay, todayInToronto, type Day, type Month } from "../rules/dates.ts";
import type { Entry, MonthView } from "../rules/month.ts";
import { ApiError, asApiError, changeDay, changeDays, loadMonth } from "./api.ts";
import { useBackToClose } from "./back.ts";
import { BackupReminder } from "./Backup.tsx";
import { CatchUp } from "./CatchUp.tsx";
import { DaysOffPanel } from "./DaysOffPanel.tsx";
import { HabitsToday } from "./HabitsToday.tsx";
import { MonthPage, type Change } from "./MonthPage.tsx";
import { Problem } from "./Problem.tsx";
import { Rewards } from "./Rewards.tsx";
import { ScreenBar, useBarHidden, type Screen } from "./ScreenBar.tsx";
import { SettingsPage, SetupPage, type SettingsDraft } from "./SettingsForm.tsx";
import { useHabits } from "./useHabits.ts";
import { isNewDay, useRefresh } from "./useRefresh.ts";
import { useScreen } from "./useScreen.ts";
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
  const [recentOpen, setRecentOpen] = useState(false);
  const { screen, showScreen, part, scrollToTop } = useScreen();
  const [barHidden, hideBar] = useBarHidden();
  // Kept here, so that looking at another screen doesn't lose changes that aren't saved.
  const [draft, setDraft] = useState<SettingsDraft>();

  const chooseDay = useCallback((day: Day | undefined) => {
    setOpenDay(day);
    // Closing the panel or opening another day puts an old failure away.
    setChange((current) => (current?.status === "failed" ? undefined : current));
  }, []);

  // Every other screen is one step from the month, so going back from any of them returns to it.
  useBackToClose(screen !== "month" || daysOffOpen || recentOpen || openDay !== undefined, () => {
    closePanels();
    showScreen("month");
  });

  function closePanels() {
    chooseDay(undefined);
    setDaysOffOpen(false);
    openRecent(false);
  }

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
    return () => loading.current?.abort();
  }, [month, load]);

  const today = view?.today;
  const saving = change?.status === "saving";
  /** Loads the month again. If a new month has started since, it moves there first. */
  const refresh = useCallback(() => {
    // The answer to the change will be newer than this one, and it belongs to the month on screen.
    if (saving) return;
    const next = today ? monthOnNewDay(month, today, todayInToronto(new Date())) : month;
    if (next === month) return void reload(month);
    ready.current.clear();
    chooseDay(undefined);
    setMonth(next);
  }, [saving, today, month, reload, chooseDay]);
  useRefresh(today, refresh);

  const habits = useHabits(refresh);
  const { load: loadHabits, forgetProblem } = habits;
  const reloadAll = () => Promise.all([reload(latestMonth.current), loadHabits()]).then(() => {});

  /** Opens or closes the recent weeks, and puts an old failure away. */
  function openRecent(open: boolean) {
    setRecentOpen(open);
    forgetProblem();
  }

  function goTo(wanted: Screen) {
    // Not when returning to the month: a day that failed to save meanwhile opens its panel to say why.
    if (wanted !== "month") closePanels();
    forgetProblem();
    if (wanted === screen) scrollToTop();
    showScreen(wanted);
  }

  function changeMonth(wanted: Month) {
    setMonth(wanted);
    const answer = ready.current.get(wanted);
    if (answer) setView(answer);
  }

  async function save(date: Day, entry: Entry | "clear") {
    // A page left open past midnight still shows yesterday as today, so show the new day and ask again.
    if (entry !== "clear" && date === today && isNewDay(today)) {
      refresh();
      const problem = new ApiError("It's a new day, so nothing was saved yet. Choose again for today.");
      const newDay = todayInToronto(new Date());
      setChange({ status: "failed", date: newDay, entry, problem });
      setOpenDay(newDay);
      return;
    }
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

  // Usually both fail for the same reason, so one message is enough.
  const loadProblem = problem ?? habits.loadProblem;
  // Until the new month arrives, the old one must not appear under its name.
  const shown = view?.month === month ? view : undefined;
  return (
    // On a phone, only the part above the bar scrolls. If the whole page did, the browser's address bar would slide
    // away, and Firefox then draws a bar at the bottom in the wrong place until the next tap or scroll.
    // The mark makes room for the menu button beside the title of each screen.
    <div className="relative flex h-dvh flex-col lg:h-auto lg:min-h-dvh lg:flex-row" data-bar-hidden={barHidden ? "" : undefined}>
      <ScreenBar screen={screen} unsaved={draft !== undefined} hidden={barHidden} onHide={hideBar} onGo={goTo} />
      {/* `relative` keeps the text for screen readers inside this part. Without it, that text makes the whole page scroll. */}
      <div ref={part} className="relative flex min-h-0 min-w-0 flex-1 scroll-py-4 flex-col overflow-y-auto lg:overflow-visible">
        {screen === "month" && (
          // Wide screens get two columns: the calendar on the right, and everything else on the left. The second
          // row takes the spare height, so a tall calendar doesn't push the parts on the left away from each other.
          <main className="mx-auto flex w-full max-w-md min-w-0 flex-1 flex-col gap-3 p-4 pt-2 pb-3 lg:grid lg:max-w-[120rem] lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-5 lg:p-6 2xl:grid-cols-[26rem_minmax(0,1fr)]">
            <MonthPage
              month={month}
              view={shown}
              change={change}
              openDay={openDay}
              covered={openDay !== undefined || recentOpen || daysOffOpen}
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
              <DaysOffPanel open={daysOffOpen} onOpen={setDaysOffOpen} onSave={saveSeveral} />
              {view?.backupDue && <BackupReminder onDownloaded={() => reload(latestMonth.current)} />}
              {loadProblem && <Problem problem={loadProblem} stale={shown !== undefined} onRetry={reloadAll} />}
            </div>
          </main>
        )}
        {screen === "weight" && <WeightPage />}
        {screen === "settings" && (
          <SettingsPage
            habits={habits}
            draft={draft}
            onDraft={setDraft}
            // Restoring a file also replaces the habits.
            onChanged={reloadAll}
            onDone={() => {
              setDraft(undefined);
              forgetProblem();
              // Saving takes a moment, and the owner may have gone to another screen already.
              showScreen("month", "settings");
            }}
          />
        )}
      </div>
    </div>
  );
}
