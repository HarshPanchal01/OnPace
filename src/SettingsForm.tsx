import { cn } from "cn";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Day } from "../rules/dates.ts";
import type { PlanPeriod, PlanWeekday, SettingsView } from "../rules/plans.ts";
import { asApiError, cancelUpcoming, loadSettings, saveSettings, type ApiError } from "./api.ts";
import { ReplaceData, RestoreForm, YourData } from "./Backup.tsx";
import { DateInput } from "./DateInput.tsx";
import { HabitGoals } from "./HabitGoals.tsx";
import { FormProblem } from "./Problem.tsx";
import { fullDayName } from "./text.ts";
import { ThemeChoice } from "./Theme.tsx";
import type { Habits } from "./useHabits.ts";

const WEEKDAYS: [PlanWeekday, short: string, name: string][] = [
  [1, "Mon", "Monday"],
  [2, "Tue", "Tuesday"],
  [3, "Wed", "Wednesday"],
  [4, "Thu", "Thursday"],
  [5, "Fri", "Friday"],
];

type FormProps = {
  /** Missing the first time. The form then fills in nothing, because OnPace never guesses the settings. */
  current?: SettingsView;
  onSaved: () => Promise<void>;
};

function SettingsForm({ current, onSaved }: FormProps) {
  const [targetDays, setTargetDays] = useState<readonly PlanWeekday[]>(current?.targetDays ?? []);
  const [weeklyPlan, setWeeklyPlan] = useState<readonly PlanWeekday[]>(current?.weeklyPlan ?? []);
  const [from, setFrom] = useState<string>(current?.today ?? "");
  const [startDate, setStartDate] = useState<string>(current?.startDate ?? "");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError>();

  // A change that is already coming up can cut this one short, so say so before it's saved.
  const next = current?.upcoming.find((change) => change.from >= from);

  const changed =
    current !== undefined &&
    (listWeekdays(targetDays) !== listWeekdays(current.targetDays) ||
      listWeekdays(weeklyPlan) !== listWeekdays(current.weeklyPlan) ||
      from !== current.today ||
      startDate !== current.startDate);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setProblem(undefined);
    try {
      await saveSettings({ weeklyPlan, targetDays, startDate, ...(current && { from }) });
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
        current && "lg:col-start-1 lg:row-span-4 lg:row-start-1 lg:gap-0 lg:rounded-xl lg:border",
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
          onChange={setTargetDays}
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
          onChange={setWeeklyPlan}
        />
        {current && (
          <DateField
            id="from"
            label="Starting from"
            help="When a change to the days above starts. Earlier days keep the target and plan they had."
            min={current.today}
            value={from}
            onChange={setFrom}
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
              ? "Earlier days are never planned or asked about. Answers you've already given are kept."
              : "Earlier days are never planned or asked about. The target still covers the whole month, so starting partway through makes the first month look short."
          }
          value={startDate}
          onChange={setStartDate}
        />
      </Group>

      {problem && (
        <div className="lg:px-6 lg:pb-5">
          <FormProblem problem={problem} />
        </div>
      )}
      <div
        className={cn(
          "flex flex-col",
          // Stays in view at the bottom of a small window.
          current &&
            "lg:sticky lg:bottom-0 lg:flex-row lg:items-center lg:justify-between lg:rounded-b-xl lg:border-t lg:bg-muted lg:px-6 lg:py-4",
        )}
      >
        {current && (
          <p className="hidden text-sm text-muted-foreground lg:block">
            {changed ? "You have changes that aren't saved." : "Everything here is saved."}
          </p>
        )}
        <Button type="submit" className={cn("h-12 text-base", current && "lg:h-10 lg:w-40")} disabled={saving}>
          {saving ? "Saving…" : current ? "Save" : "Start tracking"}
        </Button>
      </div>
    </form>
  );
}

/** The border around the other parts of the settings on a wide screen. */
const CARD = "lg:rounded-xl lg:border lg:p-6";

/** In the settings on a wide screen, a field is a row: the question and its help, then the answer on the right. */
const FIELD =
  "flex flex-col gap-2 lg:in-data-rows:grid lg:in-data-rows:grid-cols-[minmax(0,1fr)_18rem] lg:in-data-rows:gap-x-8 lg:in-data-rows:gap-y-1 lg:in-data-rows:border-t lg:in-data-rows:px-6 lg:in-data-rows:py-5 xl:in-data-rows:grid-cols-[minmax(0,1fr)_24rem]";
const ANSWER = "lg:in-data-rows:col-start-2 lg:in-data-rows:row-span-2 lg:in-data-rows:row-start-1 lg:in-data-rows:self-center";

type GroupProps = { id: string; title: string; shown: boolean; children: ReactNode };

/** A named part of the form. The name is only seen in the settings on a wide screen, but always read aloud. */
function Group({ id, title, shown, children }: GroupProps) {
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-6", shown && "lg:gap-0")}>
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
    <section aria-labelledby="upcoming" className={cn("flex flex-col gap-4 rounded-xl border p-4 lg:col-start-2 lg:flex lg:p-6", changes.length === 0 && "hidden")}>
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
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-4 pt-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Set up OnPace</h1>
        <p className="text-muted-foreground">Three things to choose before it can tell you if you're on pace.</p>
      </header>
      <SettingsForm onSaved={onSaved} />
      <RestoreForm onRestored={onSaved} />
    </main>
  );
}

type SettingsPageProps = { habits: Habits; onChanged: () => Promise<void>; onClose: () => void };

/** Changes the settings later on. */
export function SettingsPage({ habits, onChanged, onClose }: SettingsPageProps) {
  const [current, setCurrent] = useState<SettingsView>();
  const [problem, setProblem] = useState<ApiError>();

  useEffect(() => {
    const request = new AbortController();
    loadSettings(request.signal).then(setCurrent, (error) => {
      if (!request.signal.aborted) setProblem(asApiError(error));
    });
    return () => request.abort();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-4 pt-6 lg:max-w-[120rem] lg:p-6">
      <header className="flex items-center gap-1">
        <Button variant="ghost" className="size-11" aria-label="Back to the month" onClick={onClose}>
          <ChevronLeft className="size-5" />
        </Button>
        <h1 className="text-2xl font-semibold">Settings</h1>
      </header>
      {problem && <FormProblem problem={problem} />}
      {!current && !problem && <p className="text-muted-foreground">Loading…</p>}
      {current && (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:items-start">
          <Upcoming
            changes={current.upcoming}
            onCancel={async (from) => {
              setCurrent(await cancelUpcoming(from));
              await onChanged();
            }}
          />
          <SettingsForm
            current={current}
            onSaved={async () => {
              await onChanged();
              onClose();
            }}
          />
          <hr className="lg:hidden" />
          <div className={cn("lg:col-start-2", CARD)}>
            <HabitGoals habits={habits} />
          </div>
          <hr className="lg:hidden" />
          <div className={cn("lg:col-start-2", CARD)}>
            <ThemeChoice />
          </div>
          <hr className="lg:hidden" />
          <div className={cn("flex flex-col gap-6 lg:col-start-2", CARD)}>
            <YourData
              lastDownload={current.lastDownload}
              onDownloaded={(settings) => {
                setCurrent(settings);
                void onChanged();
              }}
            />
            <ReplaceData onChanged={onChanged} onClose={onClose} />
          </div>
        </div>
      )}
    </main>
  );
}
