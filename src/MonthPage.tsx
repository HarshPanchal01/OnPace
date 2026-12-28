import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { addMonths, todayInToronto, type Day, type Month } from "../rules/dates.ts";
import type { Entry, MonthView, Result } from "../rules/month.ts";
import type { ApiError } from "./api.ts";
import { Calendar } from "./Calendar.tsx";
import { DayPanel } from "./DayPanel.tsx";
import { monthName } from "./text.ts";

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
  onMonth: (month: Month) => void;
  onOpenDay: (day: Day | undefined) => void;
  onChoose: (day: Day, entry: Entry | "clear") => void;
  /** The questions about past days, shown between the headline and the calendar. */
  catchUp: ReactNode;
};

export function MonthPage({ month, view, change, openDay, onMonth, onOpenDay, onChoose, catchUp }: Props) {
  // The answer to a change belongs to the month on screen, so stay on it until the answer arrives.
  const saving = change?.status === "saving";
  const thisMonth = (view?.today ?? todayInToronto(new Date())).slice(0, 7);

  return (
    <>
      <header className="flex items-center gap-1">
        <h1 className="mr-auto text-2xl font-semibold">{monthName(month)}</h1>
        {month !== thisMonth && (
          <Button variant="outline" className="h-11 px-3" disabled={saving} onClick={() => onMonth(thisMonth)}>
            This month
          </Button>
        )}
        <Button
          variant="ghost"
          className="size-11"
          aria-label="Previous month"
          disabled={saving}
          onClick={() => onMonth(addMonths(month, -1))}
        >
          <ChevronLeft className="size-5" />
        </Button>
        <Button
          variant="ghost"
          className="size-11"
          aria-label="Next month"
          disabled={saving}
          onClick={() => onMonth(addMonths(month, 1))}
        >
          <ChevronRight className="size-5" />
        </Button>
      </header>

      <section aria-live="polite" className="flex min-h-20 flex-col gap-3">
        {view && (
          <>
            <p className="text-lg font-medium text-balance">{view.headline}</p>
            <Progress view={view} />
          </>
        )}
      </section>

      {catchUp}
      <Calendar month={month} view={view} savingDay={saving ? change.date : undefined} onOpenDay={onOpenDay} />
      <DayPanel view={view} openDay={openDay} change={change} onClose={() => onOpenDay(undefined)} onChoose={onChoose} />
    </>
  );
}

const RESULT_COLOURS: Record<Result["kind"], string> = {
  "target-met": "bg-emerald-600",
  "on-pace": "bg-emerald-600",
  short: "bg-amber-500",
};

/** Done is solid and planned is pale. The headline says the same in words, so this is hidden from screen readers. */
function Progress({ view: { done, planned, target, result } }: { view: MonthView }) {
  const share = (count: number) => `${(100 * count) / Math.max(target, done + planned, 1)}%`;
  const colour = RESULT_COLOURS[result.kind];
  return (
    <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full bg-muted">
      <div className={`${colour} transition-[width]`} style={{ width: share(done) }} />
      <div className={`${colour} opacity-35 transition-[width]`} style={{ width: share(planned) }} />
    </div>
  );
}
