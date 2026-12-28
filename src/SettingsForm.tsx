import { ChevronLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Day } from "../rules/dates.ts";
import type { PlanPeriod, PlanWeekday, SettingsView } from "../rules/plans.ts";
import { asApiError, cancelUpcoming, loadSettings, saveSettings, type ApiError } from "./api.ts";
import { ReplaceData, RestoreForm, YourData } from "./Backup.tsx";
import { FormProblem } from "./Problem.tsx";
import { fullDayName } from "./text.ts";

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
    <form onSubmit={submit} className="flex flex-col gap-6">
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
      {next && (
        <p role="status" className="rounded-xl border border-amber-500 p-4">
          {next.from === from
            ? "This replaces the change you already have coming up on that day."
            : `This lasts until ${fullDayName(next.from)}. The change under "Coming up" then takes over, unless you cancel it.`}
        </p>
      )}
      {current && <hr />}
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

      {problem && <FormProblem problem={problem} />}
      <Button type="submit" className="h-12 text-base" disabled={saving}>
        {saving ? "Saving…" : current ? "Save" : "Start tracking"}
      </Button>
    </form>
  );
}

type FieldProps<T> = { id: string; label: string; help: string; value: T; onChange: (value: T) => void };

function WeekdayField({ id, label, help, value, onChange }: FieldProps<readonly PlanWeekday[]>) {
  return (
    <div className="flex flex-col gap-2">
      <h2 id={id} className="font-medium">
        {label}
      </h2>
      <ToggleGroup
        multiple
        value={value.map(String)}
        onValueChange={(days) => onChange(days.map((day) => Number(day) as PlanWeekday))}
        aria-labelledby={id}
        className="w-full"
      >
        {WEEKDAYS.map(([day, short, name]) => (
          <ToggleGroupItem
            key={day}
            value={String(day)}
            variant="outline"
            aria-label={name}
            className="h-12 flex-1 px-0 text-base aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white"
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
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-base">
        {label}
      </Label>
      <Input
        id={id}
        type="date"
        required
        min={min}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={`${id}-help`}
        className="h-12 md:text-base"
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
  if (changes.length === 0) return null;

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
    <section aria-labelledby="upcoming" className="flex flex-col gap-4 rounded-xl border p-4">
      <h2 id="upcoming" className="font-medium">
        Coming up
      </h2>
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

/** Changes the settings later on. */
export function SettingsPage({ onChanged, onClose }: { onChanged: () => Promise<void>; onClose: () => void }) {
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-4 pt-6">
      <header className="flex items-center gap-1">
        <Button variant="ghost" className="size-11" aria-label="Back to the month" onClick={onClose}>
          <ChevronLeft className="size-5" />
        </Button>
        <h1 className="text-2xl font-semibold">Settings</h1>
      </header>
      {problem && <FormProblem problem={problem} />}
      {!current && !problem && <p className="text-muted-foreground">Loading…</p>}
      {current && (
        <>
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
          <hr />
          <YourData
            lastDownload={current.lastDownload}
            onDownloaded={(settings) => {
              setCurrent(settings);
              void onChanged();
            }}
          />
          <ReplaceData onChanged={onChanged} onClose={onClose} />
        </>
      )}
    </main>
  );
}
