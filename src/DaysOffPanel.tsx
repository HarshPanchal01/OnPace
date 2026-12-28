import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { clearDaysOff, markDaysOff, whyRangeRefused, type DayChange } from "../rules/changes.ts";
import { isDay, type Day } from "../rules/dates.ts";
import type { MonthDay } from "../rules/month.ts";
import { asApiError, loadDays, type ApiError } from "./api.ts";
import { Panel, PanelFooter, PanelHeader } from "./Panel.tsx";
import { DateInput } from "./DateInput.tsx";
import { FormProblem } from "./Problem.tsx";
import { countDays, shortDayName } from "./text.ts";

type Props = { onSave: (changes: DayChange[]) => Promise<void> };
type PanelProps = Props & { open: boolean; onOpen: (open: boolean) => void };
type Action = "mark" | "clear";

/** Marks a run of days off, such as a vacation, or clears them again if it's cancelled. */
export function DaysOffPanel({ open, onOpen, onSave }: PanelProps) {
  return (
    <>
      <Button
        variant="outline"
        className="h-11 flex-1 lg:h-10"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => onOpen(true)}
      >
        Several days off
      </Button>
      <Panel open={open} onClose={() => onOpen(false)}>
        <DaysOffForm onSave={onSave} onSaved={() => onOpen(false)} />
      </Panel>
    </>
  );
}

function DaysOffForm({ onSave, onSaved }: Props & { onSaved: () => void }) {
  const [action, setAction] = useState<Action>("mark");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [days, setDays] = useState<MonthDay[]>();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError>();
  // Counts failed saves, so that each one reads the days again.
  const [failures, setFailures] = useState(0);

  const complete = isDay(first) && isDay(last);
  const refusal = complete ? whyRangeRefused(first, last) : undefined;
  const ready = complete && !refusal;

  // The days can be in months that aren't on screen, so ask the API what they say now.
  useEffect(() => {
    setDays(undefined);
    if (!ready) return;
    const request = new AbortController();
    loadDays(first, last, request.signal).then(setDays, (error) => {
      if (!request.signal.aborted) setProblem(asApiError(error));
    });
    return () => request.abort();
  }, [ready, first, last, failures]);

  const { changes, kept } = action === "mark" ? markDaysOff(days ?? []) : { changes: clearDaysOff(days ?? []), kept: [] };

  async function save() {
    setSaving(true);
    setProblem(undefined);
    try {
      await onSave(changes);
      onSaved();
    } catch (error) {
      setProblem(asApiError(error));
      setFailures((count) => count + 1);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PanelHeader title="Several days off" description="Weekends and public holidays are left as they are." />

      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4 text-base">
        <ToggleGroup
          value={[action]}
          // Tapping the chosen one again sends an empty list, and one of them must stay chosen.
          onValueChange={([value]) => value && setAction(value as Action)}
          disabled={saving}
          aria-label="What to do"
          className="w-full"
        >
          <ToggleGroupItem value="mark" variant="outline" className={CHOICE}>
            Mark days off
          </ToggleGroupItem>
          <ToggleGroupItem value="clear" variant="outline" className={CHOICE}>
            Clear days off
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="flex gap-3">
          <DateField
            id="first-day"
            label="First day"
            value={first}
            disabled={saving}
            onChange={(value) => {
              setFirst(value);
              setProblem(undefined);
              if (!last) setLast(value);
            }}
          />
          <DateField
            id="last-day"
            label="Last day"
            value={last}
            disabled={saving}
            onChange={(value) => {
              setLast(value);
              setProblem(undefined);
            }}
          />
        </div>

        <div aria-live="polite" className="flex flex-col gap-2">
          {refusal && <p className="text-destructive">{refusal}</p>}
          {ready && !days && !problem && <p className="text-muted-foreground">Checking these days…</p>}
          {days && (
            <>
              <p>{describe(action, changes)}</p>
              {kept.length > 0 && (
                <p className="text-muted-foreground">You were in on {list(kept)}, so that stays as it is.</p>
              )}
            </>
          )}
        </div>
        {problem && <FormProblem problem={problem} />}
      </div>

      <PanelFooter>
        <Button className="h-12 text-base lg:h-10" disabled={saving || changes.length === 0} onClick={save}>
          {saving ? "Saving…" : saveName(action, changes.length)}
        </Button>
      </PanelFooter>
    </>
  );
}

const CHOICE = "h-11 flex-1 lg:h-10 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background lg:aria-pressed:hover:bg-foreground/85";

type DateFieldProps = {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
};

function DateField({ id, label, value, disabled, onChange }: DateFieldProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <Label htmlFor={id} className="lg:text-base">
        {label}
      </Label>
      <DateInput id={id} value={value} disabled={disabled} onChange={onChange} />
    </div>
  );
}

const list = (days: Day[]) => days.map(shortDayName).join("; ");

function describe(action: Action, changes: DayChange[]): string {
  if (changes.length === 0) return action === "mark" ? "No days here to mark off." : "No days off here to clear.";
  const days = list(changes.map(({ date }) => date));
  return action === "mark" ? `These become days off: ${days}.` : `These go back to your weekly plan: ${days}.`;
}

function saveName(action: Action, count: number): string {
  if (count === 0) return action === "mark" ? "Mark off" : "Clear";
  return action === "mark" ? `Mark ${countDays(count)} off` : `Clear ${countDays(count)} off`;
}
