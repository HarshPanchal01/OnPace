import { Pencil } from "lucide-react";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { addDays, type Day } from "../rules/dates.ts";
import type { WeightPageView } from "../rules/routine.ts";
import { inUnit, parseWeight, UNITS, whyWeightRefused, type Unit, type WeightPoint } from "../rules/weight.ts";
import { DateInput } from "./DateInput.tsx";
import { FormProblem, Problem } from "./Problem.tsx";
import { RoutineCheck } from "./RoutineCheck.tsx";
import { shortDate, weightChange, writeWeight as write } from "./text.ts";
import { isNewDay } from "./useRefresh.ts";
import { useWeights, type Weights } from "./useWeights.ts";
import { WeightChart } from "./WeightChart.tsx";

/** Has its own page, so that the month page still answers only "am I on pace?". */
export function WeightPage() {
  const weights = useWeights();
  const { view, loadProblem, load } = weights;
  // Empty means today, so that a page left open overnight moves to the new day.
  const [date, setDate] = useState<Day>();
  const [text, setText] = useState("");
  const [note, setNote] = useState<Note>();
  const field = useRef<HTMLInputElement>(null);

  /** Puts an entry in the form, where it can be corrected or removed. */
  function edit({ date, grams }: WeightPoint, unit: Unit) {
    setDate(date);
    setText(inUnit(grams, unit).toFixed(1));
    setNote(undefined);
    field.current?.focus();
  }

  return (
    <main className="mx-auto flex w-full max-w-md min-w-0 flex-1 flex-col gap-6 p-4 pt-2 lg:max-w-[120rem] lg:p-6">
      <header className="flex min-h-11 items-center gap-1 lg:transition-[padding] lg:duration-250 lg:ease-in-out lg:in-data-bar-hidden:pl-10">
        <h1 className="mr-auto text-2xl font-semibold">Weight</h1>
        {view?.unit && (
          <UnitChoice
            weights={weights}
            className="w-28 gap-1.5"
            onChanged={() => {
              // A number typed in the other unit would now mean something else.
              setText("");
              setNote(undefined);
            }}
          />
        )}
      </header>
      {loadProblem && <Problem problem={loadProblem} stale={view !== undefined} onRetry={() => void load()} />}
      {!view && !loadProblem && <p className="text-muted-foreground">Loading…</p>}
      {view && (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-x-8 2xl:grid-cols-[26rem_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            {view.unit && <TrendNow view={view} unit={view.unit} />}
            {view.unit && view.points.length > 0 && <RoutineCheck view={view} unit={view.unit} weights={weights} />}
            <WeightForm
              view={view}
              weights={weights}
              date={date}
              text={text}
              note={note}
              field={field}
              onDate={setDate}
              onText={setText}
              onNote={setNote}
            />
          </div>
          {view.unit && view.points.length > 0 && (
            <History view={view} unit={view.unit} onEdit={(point) => edit(point, view.unit!)} />
          )}
        </div>
      )}
    </main>
  );
}

/** The trend in large text. It has no colour for up or down. Whether that's good is for the routine to say, over a longer time. */
function TrendNow({ view: { today, points, before }, unit }: { view: WeightPageView; unit: Unit }) {
  const latest = points.at(-1);
  if (!latest) return <p className="text-muted-foreground">Nothing logged yet. The trend starts with your first weight.</p>;
  const change = before && weightChange(before.trend, latest.trend, unit);
  return (
    <section aria-live="polite" className="flex flex-col gap-1">
      <p className="text-sm text-muted-foreground">{latest.date === today ? "Trend today" : `Trend on ${shortDate(latest.date)}`}</p>
      <p className="text-4xl leading-none font-bold tracking-tight">{write(latest.trend, unit)}</p>
      <p className="text-sm text-muted-foreground">
        {before === undefined || change === undefined
          ? "How it's changing shows after four weeks."
          : change === 0
            ? `The same as on ${shortDate(before.date)}`
            : `${change > 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)} ${unit} since ${shortDate(before.date)}`}
      </p>
      <p className="text-sm text-muted-foreground">Your weight without the daily ups and downs.</p>
    </section>
  );
}

type UnitProps = { weights: Weights; labelledBy?: string; className: string; onChanged?: () => void };

/** Only changes how weights are typed and shown, because they're stored in grams. */
function UnitChoice({ weights: { view, saving, setUnit }, labelledBy, className, onChanged }: UnitProps) {
  return (
    <ToggleGroup
      value={view?.unit ? [view.unit] : []}
      onValueChange={async ([chosen]) => {
        // Tapping the chosen unit again keeps it.
        if (chosen && (await setUnit(chosen as Unit))) onChanged?.();
      }}
      disabled={saving}
      aria-label={labelledBy ? undefined : "Unit"}
      aria-labelledby={labelledBy}
      className={className}
    >
      {UNITS.map((name) => (
        <ToggleGroupItem key={name} value={name} variant="outline" className="h-11 flex-1 text-base lg:h-10">
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** What the form says about the last tap: what's wrong with it, or what it did. */
type Note = { kind: "mistake" | "done"; words: string };

type FormProps = {
  view: WeightPageView;
  weights: Weights;
  date: Day | undefined;
  text: string;
  note: Note | undefined;
  field: RefObject<HTMLInputElement | null>;
  onDate: (date: Day | undefined) => void;
  onText: (text: string) => void;
  onNote: (note: Note | undefined) => void;
};

function WeightForm({ view, weights, date, text, note, field, onDate, onText, onNote }: FormProps) {
  const { saving, saveProblem, save, load } = weights;
  const { unit, today } = view;
  const day = date ?? today;
  const stored = view.points.find((point) => point.date === day);

  const mistake = (words: string) => onNote({ kind: "mistake", words });
  const done = (words: string) => onNote({ kind: "done", words });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!unit) return;
    onNote(undefined);
    // A page left open past midnight still shows yesterday as today, so show the new day and ask again.
    if (!date && isNewDay(today)) {
      void load();
      return mistake("It's a new day, so nothing was saved yet. Tap Save again for today.");
    }
    const grams = parseWeight(text, unit);
    if (grams === undefined) return mistake("Type a number with at most one decimal, such as 70.5");
    const refusal = whyWeightRefused({ date: day, grams }, today);
    if (refusal) return mistake(refusal);
    if (!(await save(day, grams))) return;
    done(`Saved ${write(grams, unit)} for ${shortDate(day)}.`);
    onDate(undefined);
    onText("");
  }

  async function remove(point: WeightPoint, unit: Unit) {
    onNote(undefined);
    if (!(await save(point.date, undefined))) return;
    // The number stays in the form, so a wrong tap costs one more to undo.
    onDate(point.date);
    onText(inUnit(point.grams, unit).toFixed(1));
    done(`Removed ${shortDate(point.date)}. Tap Save to put it back.`);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 lg:rounded-xl lg:border lg:p-6">
      {!unit && (
        <>
          <h2 id="weight-unit" className="font-medium">
            Do you weigh in kg or lb?
          </h2>
          <UnitChoice weights={weights} labelledBy="weight-unit" className="w-full" />
        </>
      )}
      {unit && (
        <>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="weight" className="text-base">
                Weight ({unit})
              </Label>
              <Input
                ref={field}
                id="weight"
                // Not a number field: those hide what was typed when it isn't a number, and change when scrolled.
                inputMode="decimal"
                autoComplete="off"
                aria-describedby="weight-note"
                aria-invalid={note?.kind === "mistake"}
                className="h-12 text-base md:text-base lg:h-10"
                value={text}
                onChange={(event) => {
                  onText(event.target.value);
                  onNote(undefined);
                }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="weight-date" className="text-base">
                Day
              </Label>
              <DateInput
                id="weight-date"
                max={today}
                value={day}
                onChange={(value) => {
                  onDate(value || undefined);
                  onNote(undefined);
                }}
              />
            </div>
          </div>
          <div id="weight-note" role="status" className="text-sm text-muted-foreground empty:hidden">
            {note?.kind === "done" ? note.words : (stored && `${write(stored.grams, unit)} is stored for this day. Saving replaces it.`)}
          </div>
          {note?.kind === "mistake" && (
            <p role="alert" className="text-destructive">
              {note.words}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" className="h-12 flex-1 text-base lg:h-10" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
            {stored && note?.kind !== "done" && (
              <Button type="button" variant="outline" className="h-12 text-base lg:h-10" disabled={saving} onClick={() => remove(stored, unit)}>
                Remove
              </Button>
            )}
          </div>
        </>
      )}
      {saveProblem && <FormProblem problem={saveProblem} />}
    </form>
  );
}

/** How many days each choice goes back. "All" starts at the first entry. */
const RANGES = [
  ["1 month", 30],
  ["3 months", 91],
  ["1 year", 365],
  ["All", undefined],
] as const;
type Range = (typeof RANGES)[number][0];

const ROWS = 10;

type HistoryProps = { view: WeightPageView; unit: Unit; onEdit: (point: WeightPoint) => void };

/** The chart and the entries behind it. The range covers both. */
function History({ view: { today, points }, unit, onEdit }: HistoryProps) {
  const [range, setRange] = useState<Range>("3 months");
  const [showAll, setShowAll] = useState(false);
  const back = RANGES.find(([name]) => name === range)?.[1];
  // With only a few days, "All" still covers a month, so that they aren't stretched across the chart.
  const month = addDays(today, -30);
  const earliest = points[0]!.date < month ? points[0]!.date : month;
  const first = back === undefined ? earliest : addDays(today, -back);
  const inRange = points.filter(({ date }) => date >= first);
  const newestFirst = inRange.toReversed();
  const rows = showAll ? newestFirst : newestFirst.slice(0, ROWS);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section aria-label="Chart" className="flex flex-col gap-4 lg:rounded-xl lg:border lg:p-6">
        <ToggleGroup
          value={[range]}
          onValueChange={([chosen]) => {
            if (!chosen) return;
            setRange(chosen as Range);
            setShowAll(false);
          }}
          aria-label="How far back"
          className="w-full gap-1.5 lg:w-96"
        >
          {RANGES.map(([name]) => (
            <ToggleGroupItem key={name} value={name} variant="outline" className="h-11 flex-1 px-0 lg:h-10">
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {inRange.length > 0 ? (
          <WeightChart points={inRange} unit={unit} first={first} last={today} />
        ) : (
          <p className="text-muted-foreground">
            Nothing logged in this time. Your last weight is from {shortDate(points.at(-1)!.date)}.
          </p>
        )}
      </section>
      {rows.length > 0 && (
        <section aria-labelledby="entries" className="flex flex-col gap-3 lg:rounded-xl lg:border lg:p-6">
          <h2 id="entries" className="font-medium lg:text-lg lg:font-semibold">
            Entries
          </h2>
          <table className="w-full text-left tabular-nums">
            <thead className="text-sm text-muted-foreground">
              <tr>
                <th className="pb-2 font-normal">Day</th>
                <th className="pb-2 text-right font-normal">Weighed ({unit})</th>
                <th className="pb-2 pl-3 text-right font-normal">Trend</th>
                <th className="w-12">
                  <span className="sr-only">Change</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((point) => (
                <tr key={point.date} className="border-t">
                  <td>{shortDate(point.date)}</td>
                  <td className="text-right">{inUnit(point.grams, unit).toFixed(1)}</td>
                  <td className="pl-3 text-right text-muted-foreground">{inUnit(point.trend, unit).toFixed(1)}</td>
                  <td className="text-right">
                    <Button variant="ghost" className="size-11 lg:size-9" aria-label={`Change ${shortDate(point.date)}`} onClick={() => onEdit(point)}>
                      <Pencil className="size-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {newestFirst.length > rows.length && (
            <Button variant="outline" className="h-11" onClick={() => setShowAll(true)}>
              Show all {newestFirst.length}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
