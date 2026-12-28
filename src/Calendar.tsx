import { Check, CircleQuestionMark, Circle, LoaderCircle, Minus, TreePalm, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { daysInMonth, weekdayOf, type Day, type Month } from "../rules/dates.ts";
import type { DayState, MonthDay, MonthView } from "../rules/month.ts";
import { dayName, describeDay, STATE_NAMES } from "./text.ts";

/** Each state has its own icon as well as a colour, so it can be read without telling colours apart. */
const LOOKS: Record<DayState, { cell: string; icon?: LucideIcon }> = {
  confirmed: { cell: "bg-emerald-700 text-white", icon: Check },
  planned: { cell: "border-emerald-700 bg-emerald-50 text-emerald-900", icon: Circle },
  "needs-answer": { cell: "border-amber-500 bg-amber-100 text-amber-950", icon: CircleQuestionMark },
  skipped: { cell: "bg-muted text-muted-foreground", icon: Minus },
  "day-off": { cell: "bg-sky-100 text-sky-900", icon: TreePalm },
  none: { cell: "text-muted-foreground" },
};

const IN_LEGEND: DayState[] = ["confirmed", "planned", "needs-answer", "skipped", "day-off"];

type Props = {
  month: Month;
  view: MonthView | undefined;
  savingDay: Day | undefined;
  onOpenDay: (day: Day) => void;
};

export function Calendar({ month, view, savingDay, onOpenDay }: Props) {
  const dates = daysInMonth(month);
  // Weeks start on Monday, so Monday moves the first day by 0 columns and Sunday by 6.
  const blanks = (weekdayOf(`${month}-01`) + 6) % 7;

  return (
    <section aria-label="Days" aria-busy={!view} className="flex flex-col gap-4">
      <div className="grid grid-cols-7 gap-1.5">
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
                saving={date === savingDay}
                onOpen={() => onOpenDay(date)}
              />
            ) : (
              <div className="h-14 animate-pulse rounded-lg bg-muted/60" />
            )}
          </div>
        ))}
      </div>
      <Legend />
    </section>
  );
}

type DayButtonProps = { day: MonthDay; today: Day; saving: boolean; onOpen: () => void };

function DayButton({ day, today, saving, onOpen }: DayButtonProps) {
  const { cell, icon } = LOOKS[day.state];
  const Icon = saving ? LoaderCircle : icon;
  const isToday = day.date === today;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${dayName(day.date)}${isToday ? ", today" : ""}: ${saving ? "saving" : describeDay(day, today)}`}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "flex h-14 w-full flex-col items-center justify-center gap-1 rounded-lg border border-transparent text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring",
        cell,
        isToday && "ring-2 ring-foreground ring-offset-2",
      )}
    >
      {Number(day.date.slice(8))}
      <span className="h-4">{Icon && <Icon className={cn("size-4", saving && "animate-spin")} />}</span>
    </button>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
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
