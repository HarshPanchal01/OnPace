import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { DayChange } from "../rules/changes.ts";
import { isWeekend, type Day } from "../rules/dates.ts";
import type { Entry } from "../rules/month.ts";
import { asApiError, type ApiError } from "./api.ts";
import { FormProblem } from "./Problem.tsx";
import { countDays, dayName } from "./text.ts";

/** Enough for a week, without pushing the calendar far down the page. */
const SHOWN_AT_ONCE = 5;

const ANSWERS: [Entry, name: string][] = [
  ["confirmed", "In"],
  ["skipped", "Not in"],
  ["day-off", "Day off"],
];

type Props = { questions: Day[]; onSave: (changes: DayChange[]) => Promise<void> };

/** Asks about past days without an answer. Nothing is chosen in advance, and nothing is stored until Save. */
export function CatchUp({ questions, onSave }: Props) {
  const [answers, setAnswers] = useState<Partial<Record<Day, Entry>>>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError>();
  if (questions.length === 0) return null;

  const shown = questions.slice(0, SHOWN_AT_ONCE);
  const changes = shown.flatMap((date): DayChange[] => {
    const entry = answers[date];
    return entry ? [{ date, entry }] : [];
  });

  async function save() {
    setSaving(true);
    setProblem(undefined);
    try {
      await onSave(changes);
      // If one of these days is ever asked about again, it starts without an answer.
      setAnswers({});
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="catch-up" className="flex flex-col gap-4 rounded-xl border border-ask-border p-4">
      <div>
        <h2 id="catch-up" className="font-medium">
          Were you in?
        </h2>
        {questions.length > shown.length && (
          <p className="text-sm text-muted-foreground">
            The oldest {shown.length} of {countDays(questions.length)}. The rest come next.
          </p>
        )}
      </div>
      {shown.map((date) => (
        <div key={date} className="flex flex-col gap-1.5">
          <h3 id={`ask-${date}`} className="text-sm">
            {dayName(date)}
          </h3>
          <ToggleGroup
            value={answers[date] ? [answers[date]] : []}
            onValueChange={([entry]) => setAnswers((old) => ({ ...old, [date]: entry as Entry | undefined }))}
            disabled={saving}
            aria-labelledby={`ask-${date}`}
            className="w-full"
          >
            {ANSWERS.filter(([entry]) => entry !== "day-off" || !isWeekend(date)).map(([entry, name]) => (
              <ToggleGroupItem
                key={entry}
                value={entry}
                variant="outline"
                className="h-11 flex-1 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground lg:h-9 lg:aria-pressed:hover:bg-primary/85"
              >
                {name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      ))}
      {/* If the answers were stored and only the reply got lost, those questions are gone, so the problem is too. */}
      {problem && changes.length > 0 && <FormProblem problem={problem} />}
      <Button className="h-12 text-base lg:h-10" disabled={saving || changes.length === 0} onClick={save}>
        {saving ? "Saving…" : changes.length === 0 ? "Save" : `Save ${countDays(changes.length)}`}
      </Button>
    </section>
  );
}
