import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { addMonths, todayInToronto, type Day, type Month } from "../rules/dates.ts";
import { habitsMetCheck, type HabitsView } from "../rules/habits.ts";
import { describeOpenDays, describeResult, percentDone, type Entry, type MonthView } from "../rules/month.ts";
import type { ApiError } from "./api.ts";
import { Calendar, Tally } from "./Calendar.tsx";
import { DayPanel } from "./DayPanel.tsx";
import { describeNextStep, monthName } from "./text.ts";

/** A change to a day that hasn't been stored: it's on its way, or it failed. */
export type Change =
  | { status: "saving"; date: Day; entry: Entry | "clear" }
  | { status: "failed"; date: Day; entry: Entry | "clear"; problem: ApiError };

type Props = {
  month: Month;
  /** Missing until the month has been loaded. */
  view: MonthView | undefined;
  change: Change | undefined;
  openDay: Day | undefined;
  /** Whether a panel is open over the calendar. */
  covered: boolean;
  onMonth: (month: Month) => void;
  onOpenDay: (day: Day | undefined) => void;
  onChoose: (day: Day, entry: Entry | "clear") => void;
  /** The streak and milestones, shown under the headline. */
  rewards: ReactNode;
  /** The habits to log today, shown under the streak. */
  habits: ReactNode;
  /** What is stored about the habits, for the lines in the calendar. */
  habitsView: HabitsView | undefined;
  /** The questions about past days, shown between the headline and the calendar. */
  catchUp: ReactNode;
};

export function MonthPage({ month, view, change, openDay, covered, onMonth, onOpenDay, onChoose, rewards, habits, habitsView, catchUp }: Props) {
  // The answer to a change belongs to the month on screen, so stay on it until the answer arrives.
  const saving = change?.status === "saving";
  const thisMonth = (view?.today ?? todayInToronto(new Date())).slice(0, 7);

  const habitsMet = useMemo(() => (habitsView ? habitsMetCheck(habitsView) : () => false), [habitsView]);

  // Moving one month either way with the arrow keys.
  useEffect(() => {
    if (saving || openDay) return;
    function onKeyDown(event: KeyboardEvent) {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      // With Alt or Cmd, the arrows go back and forward in the browser.
      if (!step || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // In a date field or a row of choices, the arrows already do something.
      if (event.target instanceof Element && event.target.closest("input, [role=group], [role=dialog]")) return;
      onMonth(addMonths(month, step));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [month, saving, openDay, onMonth]);

  return (
    <>
      {/* Sizes that start with @ go by the width of this part. They're in rem, so they also follow the size of the text. */}
      <div className="@container flex flex-col gap-3 lg:gap-5">
        <header className="flex min-h-11 items-center gap-1 @max-[20rem]:flex-wrap @max-[20rem]:justify-end lg:transition-[padding] lg:duration-250 lg:ease-in-out lg:in-data-bar-hidden:pl-10">
          <h1 className="mr-auto text-2xl font-semibold">{monthName(month)}</h1>
          {month !== thisMonth && (
            <Button variant="outline" className="h-11 px-3" disabled={saving} onClick={() => onMonth(thisMonth)}>
              This month
            </Button>
          )}
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="size-11 lg:size-9"
              aria-label="Previous month"
              title="Previous month (left arrow key)"
              disabled={saving}
              onClick={() => onMonth(addMonths(month, -1))}
            >
              <ChevronLeft className="size-5" />
            </Button>
            <Button
              variant="ghost"
              className="size-11 lg:size-9"
              aria-label="Next month"
              title="Next month (right arrow key)"
              disabled={saving}
              onClick={() => onMonth(addMonths(month, 1))}
            >
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </header>

        <section aria-live="polite" className="min-h-24">
          {view && <Headline view={view} />}
        </section>

        {rewards}
        {habits}
        {catchUp}
        <Tally month={month} days={view?.days} habits={habitsView} habitsMet={habitsMet} />
      </div>
      <Calendar
        month={month}
        view={view}
        habits={habitsView}
        habitsMet={habitsMet}
        openDay={openDay}
        savingDay={saving ? change.date : undefined}
        covered={covered}
        onOpenDay={onOpenDay}
      />
      <DayPanel view={view} habits={habitsView} habitsMet={habitsMet} openDay={openDay} change={change} onClose={() => onOpenDay(undefined)} onChoose={onChoose} />
    </>
  );
}

/** The result in large text, with the counts behind it. A screen reader gets the same as one sentence. */
function Headline({ view }: { view: MonthView }) {
  const { done, planned, target, needAnswer, result } = view;
  const next = view.nextStep && describeNextStep(view.nextStep, view.month);
  const colour = result.kind === "short" ? "text-warning" : "text-success";
  return (
    <>
      <p className="sr-only">{next ? `${view.headline}. ${next}` : view.headline}</p>
      <div aria-hidden="true" className="flex items-center gap-4 @max-[14rem]:flex-col @max-[14rem]:items-start">
        <Ring view={view} colour={colour} />
        <div className="flex flex-col gap-1">
          <p className={`text-3xl leading-none font-bold tracking-tight first-letter:uppercase ${colour}`}>
            {describeResult(result)}
          </p>
          <p className="text-sm text-muted-foreground">
            {done} done · {planned} planned · target {target}
          </p>
          {needAnswer > 0 && <p className="text-sm font-medium">{describeOpenDays(needAnswer)}</p>}
          {next && <p className="text-sm font-medium text-balance">{next}</p>}
        </div>
      </div>
    </>
  );
}

/** The ring from the icon, which is full when the target is met. Done is solid and planned is pale. */
function Ring({ view: { done, planned, target }, colour }: { view: MonthView; colour: string }) {
  const arc = (count: number, className: string) => (
    <circle
      cx="48"
      cy="48"
      r="40"
      // The length of the whole circle counts as 1, so a part of it is a fraction.
      pathLength={1}
      strokeDasharray="1 1"
      strokeDashoffset={1 - Math.min(percentDone(count, target), 100) / 100}
      className={`transition-[stroke-dashoffset] duration-300 ${className}`}
    />
  );
  return (
    <svg viewBox="0 0 96 96" className={`size-24 shrink-0 ${colour}`}>
      <g fill="none" stroke="currentColor" strokeWidth="11" transform="rotate(-90 48 48)">
        <circle cx="48" cy="48" r="40" className="stroke-muted" />
        {arc(done + planned, "opacity-35")}
        {arc(done, "")}
      </g>
      {/* In px, because the picture already grows with the size of the text. */}
      <text x="48" y="49" textAnchor="middle" dominantBaseline="central" className="fill-foreground text-[24px] font-semibold tabular-nums">
        {percentDone(done, target)}
        <tspan className="text-[14px]">%</tspan>
      </text>
    </svg>
  );
}
