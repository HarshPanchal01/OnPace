import { cn } from "cn";
import { useCallback, useEffect, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { todayInToronto, type Day } from "../rules/dates.ts";
import type { PlanPeriod, PlanWeekday, SettingsView } from "../rules/plans.ts";
import { asApiError, cancelUpcoming, loadSettings, saveSettings, type ApiError } from "./api.ts";
import { ReplaceData, RestoreForm, YourData } from "./Backup.tsx";
import { DateInput } from "./DateInput.tsx";
import { HabitGoals } from "./HabitGoals.tsx";
import { FormProblem, Problem } from "./Problem.tsx";
import { fullDayName } from "./text.ts";
import { ThemeChoice } from "./Theme.tsx";
import type { Habits } from "./useHabits.ts";
import { useRefresh } from "./useRefresh.ts";

const WEEKDAYS: [PlanWeekday, short: string, name: string][] = [
  [1, "Mon", "Monday"],
  [2, "Tue", "Tuesday"],
  [3, "Wed", "Wednesday"],
  [4, "Thu", "Thursday"],
  [5, "Fri", "Friday"],
];

type Answers = { targetDays: readonly PlanWeekday[]; weeklyPlan: readonly PlanWeekday[]; from: string; startDate: string };

/** The answers that differ from what is stored. Missing when none do. */
export type SettingsDraft = Partial<Answers>;

/** What the form shows before anything is changed. The first time that's nothing, because OnPace never guesses the settings. */
const storedAnswers = (current: SettingsView | undefined): Answers => ({
  targetDays: current?.targetDays ?? [],
  weeklyPlan: current?.weeklyPlan ?? [],
  from: current?.today ?? "",
  startDate: current?.startDate ?? "",
});

function onlyChanges(draft: SettingsDraft, stored: Answers): SettingsDraft | undefined {
  const answers = { ...stored, ...draft };
  const changes: SettingsDraft = {
    ...(listWeekdays(answers.targetDays) !== listWeekdays(stored.targetDays) && { targetDays: answers.targetDays }),
    ...(listWeekdays(answers.weeklyPlan) !== listWeekdays(stored.weeklyPlan) && { weeklyPlan: answers.weeklyPlan }),
    ...(answers.from !== stored.from && { from: answers.from }),
    ...(answers.startDate !== stored.startDate && { startDate: answers.startDate }),
  };
  return Object.keys(changes).length > 0 ? changes : undefined;
}

type FormProps = {
  /** Missing the first time. */
  current?: SettingsView;
  draft: SettingsDraft | undefined;
  onDraft: (draft: SettingsDraft | undefined) => void;
  onSaved: () => Promise<void>;
};

function SettingsForm({ current, draft, onDraft, onSaved }: FormProps) {
  const stored = storedAnswers(current);
  const today = current?.today ?? todayInToronto(new Date());
  const { targetDays, weeklyPlan, from, startDate } = { ...stored, ...draft };
  const change = (answer: SettingsDraft) => onDraft(onlyChanges({ ...draft, ...answer }, stored));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError>();

  // A change that is already coming up can cut this one short, so say so before it's saved.
  const next = current?.upcoming.find((change) => change.from >= from);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setProblem(undefined);
    try {
      // Another device may have changed something since this page loaded, so only the answers changed here replace it.
      const { weeklyPlan, targetDays, startDate } = { ...(current ? storedAnswers(await loadSettings()) : stored), ...draft };
      // Without a day, a change starts today, also if the page still shows yesterday.
      await saveSettings({ weeklyPlan, targetDays, startDate, from: draft?.from });
      await onSaved();
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className={cn(
        "flex flex-col gap-6",
        current && "lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:gap-0 lg:rounded-xl lg:border",
      )}
      // Tells the fields to put the question on the left and its answer on the right.
      data-rows={current && ""}
    >
      <Group id="group-plan" title="Target and plan" shown={current !== undefined}>
        <WeekdayField
          id="target-days"
          label="Which days set the target?"
          help="The month's target is how many of these it has, minus days off. Any day in the office counts towards it."
          value={targetDays}
          onChange={(targetDays) => change({ targetDays })}
        />
        <WeekdayField
          id="weekly-plan"
          label="Which days do you usually go in?"
          help={
            weeklyPlan.length === 0
              ? "With no days chosen, you'll add each office day yourself."
              : "These are filled in as planned. You can still change any single day."
          }
          value={weeklyPlan}
          onChange={(weeklyPlan) => change({ weeklyPlan })}
        />
        {current && (
          <DateField
            id="from"
            label="Starting from"
            help="When a change to the days above starts. Earlier days keep the target and plan they had."
            min={today}
            value={from}
            onChange={(from) => change({ from })}
          />
        )}
      </Group>
      {next && (
        <p role="status" className="rounded-xl border border-ask-border p-4 lg:mx-6 lg:mb-5">
          {next.from === from
            ? "This replaces the change you already have coming up on that day."
            : `This lasts until ${fullDayName(next.from)}. The change under "Coming up" then takes over, unless you cancel it.`}
        </p>
      )}
      {current && <hr />}
      <Group id="group-tracking" title="Tracking" shown={current !== undefined}>
        <DateField
          id="start-date"
          label={current ? "First day of tracking" : "When should tracking start?"}
          help={
            current
              ? "Can only move to today or later. Earlier days aren't planned or asked about. Your answers are kept."
              : "Today or later. Earlier days are never planned or asked about. The target still covers the whole month, so starting partway through makes the first month look short."
          }
          // The one in use has usually passed. With a limit, the browser would then refuse to save anything.
          min={current && startDate === current.startDate && startDate < today ? undefined : today}
          value={startDate}
          onChange={(startDate) => change({ startDate })}
        />
      </Group>

      {problem && (
        <div className="lg:px-6 lg:pb-5">
          <FormProblem problem={problem} />
        </div>
      )}
      <div
        className={cn(
          "flex flex-col gap-2",
          // Stays in view at the bottom of a small window.
          current &&
            "lg:sticky lg:bottom-0 lg:flex-row lg:items-center lg:justify-between lg:rounded-b-xl lg:border-t lg:bg-muted lg:px-6 lg:py-4",
        )}
      >
        {current && (
          <p className={cn("text-sm text-muted-foreground", !draft && "hidden lg:block")}>
            {draft ? "You have changes that aren't saved." : "Everything here is saved."}
          </p>
        )}
        <div className="flex gap-2">
          {current && draft && (
            // Leaving the page keeps the changes, so this is the way to drop them.
            <Button
              type="button"
              variant="outline"
              className="h-12 text-base lg:h-10"
              disabled={saving}
              onClick={() => {
                onDraft(undefined);
                setProblem(undefined);
              }}
            >
              Undo changes
            </Button>
          )}
          <Button type="submit" className={cn("h-12 flex-1 text-base", current && "lg:h-10 lg:w-40 lg:flex-none")} disabled={saving}>
            {saving ? "Saving…" : current ? "Save" : "Start tracking"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** The border around the other parts of the settings on a wide screen. */
const CARD = "lg:rounded-xl lg:border lg:p-6";

/**
 * In the settings on a wide screen, a field is a row: the question and its help, then the answer on the right.
 * The rows share any spare height, so that both columns end at the same line.
 */
const FIELD =
  "flex flex-col gap-2 lg:in-data-rows:grid lg:in-data-rows:grow lg:in-data-rows:content-center lg:in-data-rows:grid-cols-[minmax(0,1fr)_18rem] lg:in-data-rows:gap-x-8 lg:in-data-rows:gap-y-1 lg:in-data-rows:border-t lg:in-data-rows:px-6 lg:in-data-rows:py-5 xl:in-data-rows:grid-cols-[minmax(0,1fr)_24rem]";
const ANSWER = "lg:in-data-rows:col-start-2 lg:in-data-rows:row-span-2 lg:in-data-rows:row-start-1 lg:in-data-rows:self-center";

type GroupProps = { id: string; title: string; shown: boolean; children: ReactNode };

/** A named part of the form. The name is only seen in the settings on a wide screen, but always read aloud. */
function Group({ id, title, shown, children }: GroupProps) {
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-6", shown && "lg:contents")}>
      <h2 id={id} className={cn("sr-only", shown && "text-lg font-semibold lg:not-sr-only lg:px-6 lg:py-4")}>
        {title}
      </h2>
      {children}
    </section>
  );
}

type FieldProps<T> = { id: string; label: string; help: string; value: T; onChange: (value: T) => void };

function WeekdayField({ id, label, help, value, onChange }: FieldProps<readonly PlanWeekday[]>) {
  return (
    <div className={FIELD}>
      <h3 id={id} className="font-medium">
        {label}
      </h3>
      <ToggleGroup
        multiple
        value={value.map(String)}
        onValueChange={(days) => onChange(days.map((day) => Number(day) as PlanWeekday))}
        aria-labelledby={id}
        className={cn("w-full", ANSWER)}
      >
        {WEEKDAYS.map(([day, short, name]) => (
          <ToggleGroupItem
            key={day}
            value={String(day)}
            variant="outline"
            aria-label={name}
            className="h-12 flex-1 px-0 text-base lg:h-10"
          >
            {short}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">{help}</p>
    </div>
  );
}

function DateField({ id, label, help, value, onChange, min }: FieldProps<string> & { min?: Day }) {
  return (
    <div className={FIELD}>
      <Label htmlFor={id} className="text-base">
        {label}
      </Label>
      <DateInput
        id={id}
        required
        min={min}
        value={value}
        onChange={onChange}
        aria-describedby={`${id}-help`}
        className={ANSWER}
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        {help}
      </p>
    </div>
  );
}

/** Changes that haven't started, each with a way to cancel it. */
function Upcoming({ changes, onCancel }: { changes: PlanPeriod[]; onCancel: (from: Day) => Promise<void> }) {
  const [cancelling, setCancelling] = useState<Day>();
  const [problem, setProblem] = useState<ApiError>();

  async function cancel(from: Day) {
    setCancelling(from);
    setProblem(undefined);
    try {
      await onCancel(from);
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setCancelling(undefined);
    }
  }

  return (
    <section aria-labelledby="upcoming" className={cn("flex flex-col gap-4 rounded-xl border p-4 lg:col-start-1 lg:row-start-3 lg:flex lg:p-6", changes.length === 0 && "hidden")}>
      <h2 id="upcoming" className="font-medium lg:text-lg lg:font-semibold">
        Coming up
      </h2>
      {changes.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No changes. If your days will be different later, choose them now and set "Starting from" to the day they start.
        </p>
      )}
      {changes.map(({ from, targetDays, weeklyPlan }) => (
        <div key={from} className="flex flex-col gap-2">
          <h3>From {fullDayName(from)}</h3>
          <p className="text-sm text-muted-foreground">
            Target: {listWeekdays(targetDays)}
            <br />
            Going in: {listWeekdays(weeklyPlan)}
          </p>
          <Button variant="outline" className="h-11" disabled={cancelling !== undefined} onClick={() => cancel(from)}>
            {cancelling === from ? "Cancelling…" : "Cancel this change"}
          </Button>
        </div>
      ))}
      {problem && <FormProblem problem={problem} />}
    </section>
  );
}

function listWeekdays(days: readonly PlanWeekday[]): string {
  if (days.length === 0) return "no set days";
  return WEEKDAYS.filter(([day]) => days.includes(day))
    .map(([, short]) => short)
    .join(", ");
}

/** Asks for the settings the first time. */
export function SetupPage({ onSaved }: { onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<SettingsDraft>();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-4 pt-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Set up OnPace</h1>
        <p className="text-muted-foreground">Three things to choose before it can tell you if you're on pace.</p>
      </header>
      <SettingsForm draft={draft} onDraft={setDraft} onSaved={onSaved} />
      <RestoreForm onRestored={onSaved} />
    </main>
  );
}

type SettingsPageProps = {
  habits: Habits;
  /** Changes that aren't saved yet. The app keeps them while another screen is open. */
  draft: SettingsDraft | undefined;
  onDraft: Dispatch<SetStateAction<SettingsDraft | undefined>>;
  onChanged: () => Promise<void>;
  /** Everything was saved or replaced, so the month can show the result. */
  onDone: () => void;
};

/** Changes the settings later on. */
export function SettingsPage({ habits, draft, onDraft, onChanged, onDone }: SettingsPageProps) {
  const [current, setCurrent] = useState<SettingsView>();
  const [problem, setProblem] = useState<ApiError>();

  const loading = useRef<AbortController>(undefined);
  const load = useCallback(async () => {
    loading.current?.abort();
    const { signal } = (loading.current = new AbortController());
    try {
      const answer = await loadSettings(signal);
      if (signal.aborted) return;
      setCurrent(answer);
      setProblem(undefined);
      // Some of it may be stored by now, from another device or a save whose answer got lost.
      onDraft((draft) => draft && onlyChanges(draft, storedAnswers(answer)));
    } catch (error) {
      if (!signal.aborted) setProblem(asApiError(error));
    }
  }, [onDraft]);

  useEffect(() => {
    void load();
    return () => loading.current?.abort();
  }, [load]);
  useRefresh(current?.today, load);

  /** Shows the answer to a change. One asked for before the change would arrive without it. */
  function show(answer: SettingsView) {
    loading.current?.abort();
    setCurrent(answer);
  }

  return (
    <main className="mx-auto flex w-full max-w-md min-w-0 flex-1 flex-col gap-6 p-4 pt-2 lg:max-w-[120rem] lg:p-6">
      <header className="flex min-h-11 items-center lg:transition-[padding] lg:duration-250 lg:ease-in-out lg:in-data-bar-hidden:pl-10">
        <h1 className="text-2xl font-semibold">Settings</h1>
      </header>
      {problem && <Problem problem={problem} stale={current !== undefined} onRetry={() => void load()} />}
      {!current && !problem && <p className="text-muted-foreground">Loading…</p>}
      {current && (
        // Wide screens get two columns that end at the same line: the form, with the two smallest boxes side by side
        // under it, and the two tallest on the right.
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:grid-rows-[auto_1fr_auto]">
          <Upcoming
            changes={current.upcoming}
            onCancel={async (from) => {
              show(await cancelUpcoming(from));
              await onChanged();
            }}
          />
          <SettingsForm
            current={current}
            draft={draft}
            onDraft={onDraft}
            onSaved={async () => {
              await onChanged();
              onDone();
            }}
          />
          <hr className="lg:hidden" />
          <div className={cn("lg:col-start-3 lg:row-start-1", CARD)}>
            <HabitGoals habits={habits} />
          </div>
          <hr className="lg:hidden" />
          <div className={cn("lg:col-start-2 lg:row-start-3", CARD)}>
            <ThemeChoice />
          </div>
          <hr className="lg:hidden" />
          <div className={cn("flex flex-col gap-6 lg:col-start-3 lg:row-span-2 lg:row-start-2", CARD)}>
            <YourData
              lastDownload={current.lastDownload}
              onDownloaded={(settings) => {
                show(settings);
                void onChanged();
              }}
            />
            <ReplaceData onChanged={onChanged} onDone={onDone} />
          </div>
        </div>
      )}
    </main>
  );
}
