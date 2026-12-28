import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { DayChange } from "../rules/changes.ts";
import { todayInToronto, type Day, type Month } from "../rules/dates.ts";
import type { Entry, MonthView } from "../rules/month.ts";
import { asApiError, changeDay, changeDays, loadMonth, type ApiError } from "./api.ts";
import { BackupReminder } from "./Backup.tsx";
import { CatchUp } from "./CatchUp.tsx";
import { DaysOffPanel } from "./DaysOffPanel.tsx";
import { MonthPage, type Change } from "./MonthPage.tsx";
import { Problem } from "./Problem.tsx";
import { SettingsPage, SetupPage } from "./SettingsForm.tsx";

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
  const [settingsOpen, setSettingsOpen] = useState(false);

  // The month on screen now, for a change that takes a while to save.
  const latestMonth = useRef(month);
  useEffect(() => {
    latestMonth.current = month;
  }, [month]);

  // Only the newest request to load a month may change the page. Older answers may be out of date.
  const loading = useRef<AbortController>(undefined);
  const load = useCallback(async (wanted: Month) => {
    loading.current?.abort();
    const request = (loading.current = new AbortController());
    try {
      const answer = await loadMonth(wanted, request.signal);
      if (request.signal.aborted) return;
      setView(answer);
      setProblem(undefined);
    } catch (error) {
      if (!request.signal.aborted) setProblem(asApiError(error));
    }
  }, []);

  useEffect(() => {
    void load(month);
    // A phone can show a page it opened days ago, or one that the PC has changed since.
    const refresh = () => {
      if (document.visibilityState === "visible") void load(month);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      loading.current?.abort();
    };
  }, [month, load]);

  async function save(date: Day, entry: Entry | "clear") {
    // A month asked for before this change would arrive without it.
    loading.current?.abort();
    setChange({ status: "saving", date, entry });
    try {
      const answer = await changeDay(date, entry);
      // A refresh may have started while this was being saved.
      loading.current?.abort();
      setView(answer);
      setProblem(undefined);
      setChange(undefined);
      setOpenDay(undefined);
    } catch (error) {
      setChange({ status: "failed", date, entry, problem: asApiError(error) });
      setOpenDay(date);
      // If only the answer got lost, the change was saved. Loading again shows which it was.
      void load(date.slice(0, 7));
    }
  }

  /** Saves changes to several days, which can be in months that aren't on screen. */
  async function saveSeveral(changes: DayChange[]) {
    try {
      await changeDays(changes);
    } finally {
      // Also after a failure: if only the answer got lost, the changes were saved.
      await load(latestMonth.current);
    }
  }

  if (problem?.code === "not-set-up") return <SetupPage onSaved={() => load(month)} />;
  if (settingsOpen) {
    return (
      <SettingsPage
        onClose={() => setSettingsOpen(false)}
        onChanged={() => load(month)}
      />
    );
  }

  // Until the new month arrives, the old one must not appear under its name.
  const shown = view?.month === month ? view : undefined;
  return (
    // Wide screens get two columns: the calendar on the right, and everything else on the left. The second
    // row takes the spare height, so a tall calendar doesn't push the parts on the left away from each other.
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 p-4 pt-6 lg:grid lg:max-w-[120rem] lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:p-6 2xl:grid-cols-[26rem_minmax(0,1fr)]">
      <MonthPage
        month={month}
        view={shown}
        change={change}
        openDay={openDay}
        onMonth={setMonth}
        onOpenDay={(day) => {
          setOpenDay(day);
          // Closing the panel or opening another day puts an old failure away.
          setChange((current) => (current?.status === "failed" ? undefined : current));
        }}
        onChoose={save}
        // From the last month loaded, because the questions are the same whichever month is on screen.
        catchUp={<CatchUp questions={view?.questions ?? []} onSave={saveSeveral} />}
      />
      <div className="flex flex-col gap-5">
        <div className="flex gap-2">
          <DaysOffPanel onSave={saveSeveral} />
          <Button variant="outline" className="h-11 flex-1 lg:h-10" onClick={() => setSettingsOpen(true)}>
            Settings
          </Button>
        </div>
        {view?.backupDue && <BackupReminder onDownloaded={() => load(latestMonth.current)} />}
        {problem && <Problem problem={problem} stale={shown !== undefined} onRetry={() => load(month)} />}
      </div>
    </main>
  );
}
