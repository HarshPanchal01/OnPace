import { Check, CircleQuestionMark, Circle, LoaderCircle, Minus, TreePalm, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { memo, useMemo } from "react";
import { daysInMonth, weekdayOf, type Day, type Month } from "../rules/dates.ts";
import { HABITS, isFullDay, type Habit, type HabitsView } from "../rules/habits.ts";
import type { DayState, MonthDay, MonthView } from "../rules/month.ts";
import { dayButtonId, dayName, describeDay, describeHabitsDone, HABIT_NAMES, shortState, STATE_NAMES } from "./text.ts";

/** Each state has its own icon as well as a colour, so it can be read without telling colours apart. */
const LOOKS: Record<DayState, { cell: string; icon?: LucideIcon }> = {
  confirmed: { cell: "habits-on-green bg-primary text-primary-foreground", icon: Check },
  planned: { cell: "border-planned-border bg-planned text-planned-foreground", icon: Circle },
  "needs-answer": { cell: "border-ask-border bg-ask text-ask-foreground", icon: CircleQuestionMark },
  skipped: { cell: "bg-muted text-muted-foreground", icon: Minus },
  "day-off": { cell: "habits-on-sunrise bg-(image:--day-off) bg-origin-border text-day-off-foreground", icon: TreePalm },
  none: { cell: "text-muted-foreground hover:bg-muted lg:border-border" },
};

/**
 * A full day is jade in the office and lavender jade on any other day. It keeps its icon, or gets a check mark if it has none.
 * The inner ring makes the gold edge thicker without moving what's inside.
 */
const FULL_DAY = {
  office: "border-full-day-border inset-ring-1 inset-ring-full-day-border bg-(image:--jade) text-jade-foreground",
  other: "border-full-day-border inset-ring-1 inset-ring-full-day-border bg-(image:--lavender-jade) text-lavender-jade-foreground",
};
const FULL_DAY_NAMES = { office: "Full day in the office", other: "Full day elsewhere" };
const fullDayKind = (state: DayState) => (state === "confirmed" ? "office" : "other");

const HABIT_COLOURS: Record<Habit, string> = { stretching: "bg-stretching", reading: "bg-reading" };

/** On a wide screen, the weeks share the height of the calendar, which is as tall as the window. */
const CELL_HEIGHT = "h-12 lg:h-full";

const IN_LEGEND: DayState[] = ["confirmed", "planned", "needs-answer", "skipped", "day-off"];

type Props = {
  month: Month;
  view: MonthView | undefined;
  /** Missing until they have been loaded. */
  habits: HabitsView | undefined;
  openDay: Day | undefined;
  savingDay: Day | undefined;
  onOpenDay: (day: Day) => void;
};

export function Calendar({ month, view, habits, openDay, savingDay, onOpenDay }: Props) {
  const dates = daysInMonth(month);
  const doneOn = useMemo(() => habitsByDay(habits), [habits]);
  // Weeks start on Monday, so Monday moves the first day by 0 columns and Sunday by 6.
  const blanks = (weekdayOf(`${month}-01`) + 6) % 7;

  return (
    <section aria-label="Days" aria-busy={!view} className="flex flex-col gap-3 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-3rem)] lg:min-h-[30rem] lg:self-start">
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
                habits={doneOn.get(date)}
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

/** The habits done on each day. The lists are shared, so that a day that hasn't changed isn't drawn again. */
function habitsByDay(view: HabitsView | undefined): Map<Day, readonly Habit[]> {
  const byDay = new Map<Day, readonly Habit[]>();
  for (const { habit, days } of view?.habits ?? []) {
    for (const date of days) byDay.set(date, byDay.has(date) ? HABITS : ONLY[habit]);
  }
  return byDay;
}
const ONLY: Record<Habit, readonly Habit[]> = { stretching: ["stretching"], reading: ["reading"] };

type DayButtonProps = { day: MonthDay; habits?: readonly Habit[]; today: Day; open: boolean; saving: boolean; onOpen: (day: Day) => void };

/** `memo` skips the days that haven't changed, so opening one doesn't draw the whole month again. */
const DayButton = memo(function DayButton({ day, habits, today, open, saving, onOpen }: DayButtonProps) {
  const { cell, icon } = LOOKS[day.state];
  const full = habits !== undefined && isFullDay(day.state, habits);
  const Icon = saving ? LoaderCircle : (icon ?? (full ? Check : undefined));
  const isToday = day.date === today;
  return (
    <button
      type="button"
      id={dayButtonId(day.date)}
      onClick={() => onOpen(day.date)}
      aria-label={`${dayName(day.date)}${isToday ? ", today" : ""}: ${saving ? "saving" : describeDay(day, today)}${habits ? `. ${full ? "Full day: " : ""}${describeHabitsDone(habits)}` : ""}`}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "relative flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-transparent pb-2.5 text-sm leading-4.5 font-medium outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring lg:items-start lg:justify-between lg:p-2.5 lg:pb-3.5 lg:text-left lg:text-base lg:leading-6 dark:hover:brightness-115",
        CELL_HEIGHT,
        full ? FULL_DAY[fullDayKind(day.state)] : cell,
        isToday && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
        // The box with the choices is next to the day, so show which day it belongs to.
        open && "lg:ring-3 lg:ring-ring",
      )}
    >
      {habits && !full && <HabitLine habits={habits} />}
      {Number(day.date.slice(8))}
      <span className="h-4 lg:flex lg:h-auto lg:items-start lg:gap-1.5">
        {Icon && <Icon className={cn("size-4 shrink-0", saving && "animate-spin")} />}
        <span className="hidden text-xs leading-4 xl:line-clamp-2 2xl:text-sm 2xl:leading-4">
          {saving ? "Saving…" : shortState(day, today) || (full && "Full day")}
        </span>
      </span>
    </button>
  );
});

/** A thin line in the colour of the habit that was done, or half in each if both were. */
function HabitLine({ habits }: { habits: readonly Habit[] }) {
  return (
    <span aria-hidden="true" className="absolute inset-x-2 bottom-1 flex gap-1 lg:inset-x-2.5 lg:bottom-1.5">
      {habits.map((habit) => (
        <span key={habit} className={cn("h-1 flex-1 rounded-full", HABIT_COLOURS[habit])} />
      ))}
    </span>
  );
}

/** In columns, so that the two rows line up. The longest name takes two of them. */
function Legend() {
  return (
    <ul className="grid grid-cols-[repeat(2,max-content)] gap-x-3 gap-y-2 text-xs text-muted-foreground min-[360px]:grid-cols-[repeat(4,max-content)] lg:hidden">
      {IN_LEGEND.map((state) => {
        const { cell, icon: Icon } = LOOKS[state];
        return (
          <li key={state} className={cn("flex items-center gap-1.5", state === "needs-answer" && "min-[360px]:col-span-2")}>
            <span className={cn("rounded border border-transparent p-0.5", cell)}>
              {Icon && <Icon className="size-3" />}
            </span>
            {STATE_NAMES[state]}
          </li>
        );
      })}
      {HABITS.map((habit) => (
        <li key={habit} className="flex items-center gap-1.5">
          <span className={cn("h-1 w-4.5 rounded-full", HABIT_COLOURS[habit])} />
          {HABIT_NAMES[habit].done}
        </li>
      ))}
    </ul>
  );
}

/** On a wide screen, the legend also counts the days, and sits in the left column. */
export function Tally({ month, days, habits }: { month: Month; days: MonthDay[] | undefined; habits: HabitsView | undefined }) {
  const doneOn = useMemo(() => habitsByDay(habits), [habits]);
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
      {habits?.habits.map(({ habit, days: done }) => (
        <li key={habit} className="flex items-center gap-3 py-1.5 text-sm">
          <span className={cn("my-2.5 h-1 w-6 rounded-full", HABIT_COLOURS[habit])} />
          {HABIT_NAMES[habit].done}
          <span className="ml-auto font-medium tabular-nums">
            {done.filter((date) => date.startsWith(`${month}-`)).length}
          </span>
        </li>
      ))}
      {habits &&
        (["office", "other"] as const).map((kind) => (
          <li key={kind} className="flex items-center gap-3 py-1.5 text-sm">
            <span className={cn("size-6 rounded border", FULL_DAY[kind])} />
            {FULL_DAY_NAMES[kind]}
            <span className="ml-auto font-medium tabular-nums">
              {days?.filter(({ date, state }) => fullDayKind(state) === kind && isFullDay(state, doneOn.get(date) ?? [])).length}
            </span>
          </li>
        ))}
    </ul>
  );
}
