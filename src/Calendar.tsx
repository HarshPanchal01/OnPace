import { Check, CircleQuestionMark, Circle, LoaderCircle, Minus, TreePalm, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { memo } from "react";
import { daysInMonth, weekdayOf, type Day, type Month } from "../rules/dates.ts";
import type { DayState, MonthDay, MonthView } from "../rules/month.ts";
import { dayButtonId, dayName, describeDay, shortState, STATE_NAMES } from "./text.ts";

/** Each state has its own icon as well as a colour, so it can be read without telling colours apart. */
const LOOKS: Record<DayState, { cell: string; icon?: LucideIcon }> = {
  confirmed: { cell: "bg-confirmed text-confirmed-foreground", icon: Check },
  planned: { cell: "border-planned-border bg-planned text-planned-foreground", icon: Circle },
  "needs-answer": { cell: "border-ask-border bg-ask text-ask-foreground", icon: CircleQuestionMark },
  skipped: { cell: "bg-muted text-muted-foreground", icon: Minus },
  "day-off": { cell: "bg-day-off text-day-off-foreground", icon: TreePalm },
  none: { cell: "text-muted-foreground hover:bg-muted lg:border-border" },
};

/** On a wide screen, the weeks share the height of the calendar, which is as tall as the window. */
const CELL_HEIGHT = "h-14 lg:h-full";

const IN_LEGEND: DayState[] = ["confirmed", "planned", "needs-answer", "skipped", "day-off"];

type Props = {
  month: Month;
  view: MonthView | undefined;
  openDay: Day | undefined;
  savingDay: Day | undefined;
  onOpenDay: (day: Day) => void;
};

export function Calendar({ month, view, openDay, savingDay, onOpenDay }: Props) {
  const dates = daysInMonth(month);
  // Weeks start on Monday, so Monday moves the first day by 0 columns and Sunday by 6.
  const blanks = (weekdayOf(`${month}-01`) + 6) % 7;

  return (
    <section aria-label="Days" aria-busy={!view} className="flex flex-col gap-4 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-3rem)] lg:min-h-[30rem] lg:self-start">
      <div className="grid grid-cols-7 gap-1.5 lg:min-h-0 lg:flex-1 lg:auto-rows-fr lg:grid-rows-[auto] lg:gap-2">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
          <div key={name} aria-hidden="true" className="pb-1 text-center text-xs text-muted-foreground">
            {name}
          </div>
        ))}
        {dates.map((date, index) => (
          <div key={date} style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}>
            {view?.days[index] ? (
              <DayButton
                day={view.days[index]}
                today={view.today}
                open={date === openDay}
                saving={date === savingDay}
                onOpen={onOpenDay}
              />
            ) : (
              <div className={cn(CELL_HEIGHT, "animate-pulse rounded-lg bg-muted/60")} />
            )}
          </div>
        ))}
      </div>
      <Legend />
    </section>
  );
}

type DayButtonProps = { day: MonthDay; today: Day; open: boolean; saving: boolean; onOpen: (day: Day) => void };

/** `memo` skips the days that haven't changed, so opening one doesn't draw the whole month again. */
const DayButton = memo(function DayButton({ day, today, open, saving, onOpen }: DayButtonProps) {
  const { cell, icon } = LOOKS[day.state];
  const Icon = saving ? LoaderCircle : icon;
  const isToday = day.date === today;
  return (
    <button
      type="button"
      id={dayButtonId(day.date)}
      onClick={() => onOpen(day.date)}
      aria-label={`${dayName(day.date)}${isToday ? ", today" : ""}: ${saving ? "saving" : describeDay(day, today)}`}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-transparent text-sm font-medium outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring lg:items-start lg:justify-between lg:p-2.5 lg:text-left lg:text-base dark:hover:brightness-115",
        CELL_HEIGHT,
        cell,
        isToday && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
        // The box with the choices is next to the day, so show which day it belongs to.
        open && "lg:ring-3 lg:ring-ring",
      )}
    >
      {Number(day.date.slice(8))}
      <span className="h-4 lg:flex lg:h-auto lg:items-start lg:gap-1.5">
        {Icon && <Icon className={cn("size-4 shrink-0", saving && "animate-spin")} />}
        <span className="hidden text-xs leading-4 xl:line-clamp-2 2xl:text-sm 2xl:leading-4">
          {saving ? "Saving…" : shortState(day, today)}
        </span>
      </span>
    </button>
  );
});

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground lg:hidden">
      {IN_LEGEND.map((state) => {
        const { cell, icon: Icon } = LOOKS[state];
        return (
          <li key={state} className="flex items-center gap-1.5">
            <span className={cn("rounded border border-transparent p-0.5", cell)}>
              {Icon && <Icon className="size-3" />}
            </span>
            {STATE_NAMES[state]}
          </li>
        );
      })}
    </ul>
  );
}

/** On a wide screen, the legend also counts the days, and sits in the left column. */
export function Tally({ days }: { days: MonthDay[] | undefined }) {
  return (
    <ul aria-label="Days of each kind" className="hidden flex-col rounded-xl border px-4 py-2 lg:flex">
      {IN_LEGEND.map((state) => {
        const { cell, icon: Icon } = LOOKS[state];
        return (
          <li key={state} className="flex items-center gap-3 py-1.5 text-sm">
            <span className={cn("rounded border border-transparent p-1", cell)}>{Icon && <Icon className="size-3.5" />}</span>
            {STATE_NAMES[state]}
            <span className="ml-auto font-medium tabular-nums">{days?.filter((day) => day.state === state).length}</span>
          </li>
        );
      })}
    </ul>
  );
}
