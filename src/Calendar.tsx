import { BookOpen, Check, CircleQuestionMark, Circle, Dumbbell, LoaderCircle, Minus, PersonStanding, TreePalm, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { memo, useMemo, type CSSProperties } from "react";
import { daysInMonth, weekdayOf, type Day, type Month } from "../rules/dates.ts";
import { HABITS, isFullDay, type Habit, type HabitsView } from "../rules/habits.ts";
import type { DayState, MonthDay, MonthView } from "../rules/month.ts";
import { dayButtonId, dayName, describeDay, describeHabitsDone, HABIT_NAMES, shortState, STATE_NAMES } from "./text.ts";
import { useNewFullDays } from "./useNewFullDays.ts";

/** Each state has its own icon as well as a colour, so it can be read without telling colours apart. */
const LOOKS: Record<DayState, { cell: string; icon?: LucideIcon }> = {
  confirmed: { cell: "bg-primary text-primary-foreground", icon: Check },
  planned: { cell: "border-planned-border bg-planned text-planned-foreground", icon: Circle },
  "needs-answer": { cell: "border-ask-border bg-ask text-ask-foreground", icon: CircleQuestionMark },
  skipped: { cell: "bg-muted text-muted-foreground", icon: Minus },
  "day-off": { cell: "bg-(image:--day-off) bg-origin-border text-day-off-foreground", icon: TreePalm },
  none: { cell: "text-muted-foreground hover:bg-muted lg:border-border" },
};

/**
 * A full day is a piece of sky with a gold edge, green in the office and lavender on any other day. It keeps its icon, or gets
 * a check mark if it has none. The skies are in index.css: `sky-office` and `sky-other` say which one, and `sky` draws it.
 */
const FULL_DAY = { office: "sky-office", other: "sky-other" };
const SKY = "sky border-2 border-full-day-border";

/** Which piece of the sky a date shows. The steps are large, so that days next to each other look different. */
function skyPosition(dayOfMonth: number) {
  const [x, y] = [(dayOfMonth * 37) % 100, (dayOfMonth * 61) % 100];
  // The way to drift: towards the middle of the picture, so that its edge never shows.
  return { "--sky-x": `${x}%`, "--sky-y": `${y}%`, "--drift-x": x < 50 ? "-15%" : "15%", "--drift-y": y < 50 ? "-15%" : "15%" } as CSSProperties;
}

/** Where the sparkles of a new full day appear, how large they are, and when. */
const SPARKLES = [
  { left: "7%", top: "46%", scale: 1, animationDelay: "600ms" },
  { left: "90%", top: "36%", scale: 0.75, animationDelay: "720ms" },
  { left: "76%", top: "92%", scale: 1.1, animationDelay: "840ms" },
  { left: "20%", top: "80%", scale: 0.65, animationDelay: "960ms" },
  { left: "62%", top: "4%", scale: 0.85, animationDelay: "1080ms" },
];
const FULL_DAY_NAMES = { office: "Full day in the office", other: "Full day elsewhere" };
const fullDayKind = (state: DayState) => (state === "confirmed" ? "office" : "other");

/** A phone has room for a coloured line, and a wide screen for an icon. */
const HABIT_ICONS: Record<Habit, LucideIcon> = { stretching: PersonStanding, reading: BookOpen, gym: Dumbbell };
const HABIT_COLOURS: Record<Habit, string> = {
  stretching: "bg-stretching ring-stretching-hairline",
  reading: "bg-reading ring-reading-hairline",
  gym: "bg-gym ring-gym-hairline",
};

/** On a wide screen, the weeks share the height of the calendar, which is as tall as the window. */
const CELL_HEIGHT = "h-12 lg:h-full";

/** The colours are the same on every kind of day. A hairline in another shade of the same colour keeps them clear. */
const lineClass = (habit: Habit) => cn("h-1 rounded-full ring-[0.5px]", HABIT_COLOURS[habit]);

const IN_LEGEND: DayState[] = ["confirmed", "planned", "needs-answer", "skipped", "day-off"];
const LEGEND_BY_COLUMN: DayState[] = ["confirmed", "needs-answer", "planned", "skipped", "day-off"];

type Props = {
  month: Month;
  view: MonthView | undefined;
  /** Missing until they have been loaded. */
  habits: HabitsView | undefined;
  /** Whether a day did its part for the habits. */
  habitsMet: (day: Day) => boolean;
  openDay: Day | undefined;
  savingDay: Day | undefined;
  /** Whether a panel is open over the calendar. */
  covered: boolean;
  onOpenDay: (day: Day) => void;
};

export function Calendar({ month, view, habits, habitsMet, openDay, savingDay, covered, onOpenDay }: Props) {
  const dates = daysInMonth(month);
  const doneOn = useMemo(() => habitsByDay(habits), [habits]);
  const fullDays = habits && view?.days.filter(({ date, state }) => isFullDay(state, habitsMet(date))).map(({ date }) => date);
  const newFullDays = useNewFullDays(month, fullDays, covered);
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
                habitsMet={habitsMet(date)}
                arrival={newFullDays.days.has(date) ? (newFullDays.playing ? "playing" : "waiting") : undefined}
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
    for (const date of days) byDay.set(date, shared([...(byDay.get(date) ?? []), habit]));
  }
  return byDay;
}
const lists = new Map<string, readonly Habit[]>();
function shared(habits: readonly Habit[]): readonly Habit[] {
  const key = habits.join();
  if (!lists.has(key)) lists.set(key, habits);
  return lists.get(key)!;
}

type DayButtonProps = {
  day: MonthDay;
  habits?: readonly Habit[];
  habitsMet: boolean;
  /** Only for a day that just became full. It keeps its old look while it's waiting. */
  arrival?: "waiting" | "playing";
  today: Day;
  open: boolean;
  saving: boolean;
  onOpen: (day: Day) => void;
};

/** `memo` skips the days that haven't changed, so opening one doesn't draw the whole month again. */
const DayButton = memo(function DayButton({ day, habits, habitsMet, arrival, today, open, saving, onOpen }: DayButtonProps) {
  const { cell, icon } = LOOKS[day.state];
  const full = isFullDay(day.state, habitsMet);
  const Icon = saving ? LoaderCircle : (icon ?? (full ? Check : undefined));
  const isToday = day.date === today;
  const dayOfMonth = Number(day.date.slice(8));
  return (
    <button
      type="button"
      id={dayButtonId(day.date)}
      onClick={() => onOpen(day.date)}
      aria-label={`${dayName(day.date)}${isToday ? ", today" : ""}: ${saving ? "saving" : describeDay(day, today)}${habits ? `. ${full ? "Full day: " : ""}${describeHabitsDone(habits)}` : ""}`}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "group/day relative isolate flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-transparent pb-2.5 text-sm leading-4.5 font-medium outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring lg:items-start lg:justify-between lg:p-2.5 lg:text-left lg:text-base lg:leading-6 dark:hover:brightness-115",
        CELL_HEIGHT,
        (!full || arrival) && cell,
        full && [FULL_DAY[fullDayKind(day.state)], arrival !== "waiting" && "sky-words"],
        // The words change colour when the sky reaches them.
        arrival === "playing" && "transition-[color,text-shadow] delay-500 duration-300",
        isToday && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
        // The box with the choices is next to the day, so show which day it belongs to.
        open && "lg:ring-3 lg:ring-ring",
      )}
    >
      {full && (
        <span
          aria-hidden="true"
          style={skyPosition(dayOfMonth)}
          className={cn(SKY, "sky-drift absolute -inset-px -z-1 rounded-lg", arrival && "sky-hidden", arrival === "playing" && "animate-sky-open")}
        />
      )}
      {arrival === "playing" && SPARKLES.map((style) => <span key={style.left} aria-hidden="true" style={style} className="sparkle animate-sparkle" />)}
      {habits && <HabitLine habits={habits} />}
      {habits && <HabitIcons habits={habits} />}
      {dayOfMonth}
      <span className="h-4 lg:flex lg:h-auto lg:items-start lg:gap-1.5">
        {Icon && <Icon className={cn("size-4 shrink-0", saving && "animate-spin")} />}
        <span className="hidden text-xs leading-4 xl:line-clamp-2 2xl:text-sm 2xl:leading-4">
          {saving ? "Saving…" : shortState(day, today) || (full && "Full day")}
        </span>
      </span>
    </button>
  );
});

/** On a phone, a thin line, shared equally by the habits that were done. */
function HabitLine({ habits }: { habits: readonly Habit[] }) {
  return (
    <span aria-hidden="true" className="absolute inset-x-2 bottom-1 flex gap-1 lg:hidden">
      {habits.map((habit) => (
        <span key={habit} className={cn(lineClass(habit), "flex-1")} />
      ))}
    </span>
  );
}

/** On a wide screen, an icon in the corner for each habit. In a narrow window they're above each other, because the date needs the room beside them. */
function HabitIcons({ habits }: { habits: readonly Habit[] }) {
  return (
    <span aria-hidden="true" className="absolute top-2.5 right-2 hidden flex-col gap-1 lg:flex xl:top-3 xl:right-2.5 xl:flex-row 2xl:gap-1.5">
      {habits.map((habit) => {
        const Icon = HABIT_ICONS[habit];
        return <Icon key={habit} className="size-4 2xl:size-4.5" />;
      })}
    </span>
  );
}

/** In columns, so that the two rows line up. They're filled from top to bottom, which puts names of a similar length together. */
function Legend() {
  return (
    <div className="@container lg:hidden">
      <ul className="grid grid-flow-col grid-rows-4 justify-start gap-x-6 gap-y-2 text-xs text-muted-foreground @min-[20.18rem]:grid-rows-2 @min-[20.18rem]:justify-between @min-[20.18rem]:gap-x-1">
        {LEGEND_BY_COLUMN.map((state) => {
          const { cell, icon: Icon } = LOOKS[state];
          return (
            <li key={state} className="flex items-center gap-1 @min-[22.06rem]:gap-1.5">
              <span className={cn("rounded border border-transparent p-0.5", cell)}>
                {Icon && <Icon className="size-3" />}
              </span>
              {STATE_NAMES[state]}
            </li>
          );
        })}
        {HABITS.map((habit) => (
          <li key={habit} className="flex items-center gap-1 @min-[22.06rem]:gap-1.5">
            <span className={cn(lineClass(habit), "w-3 @min-[22.06rem]:w-4.5")} />
            {HABIT_NAMES[habit].done}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** On a wide screen, the legend also counts the days, and sits in the left column. */
export function Tally({ month, days, habits, habitsMet }: Pick<Props, "month" | "habits" | "habitsMet"> & { days: MonthDay[] | undefined }) {
  return (
    <ul aria-label="Days of each kind" className="hidden flex-col rounded-xl border px-4 py-2 lg:flex">
      {IN_LEGEND.map((state) => {
        const { cell, icon: Icon } = LOOKS[state];
        return (
          <li key={state} className="flex items-center gap-3 py-1 text-sm">
            <span className={cn("rounded border border-transparent p-1", cell)}>{Icon && <Icon className="size-3.5" />}</span>
            {STATE_NAMES[state]}
            <span className="ml-auto font-medium tabular-nums">{days?.filter((day) => day.state === state).length}</span>
          </li>
        );
      })}
      {habits?.habits.map(({ habit, days: done }) => {
        const Icon = HABIT_ICONS[habit];
        return (
          <li key={habit} className="flex items-center gap-3 py-1 text-sm">
            <Icon className="m-1 size-4" />
            {HABIT_NAMES[habit].done}
            <span className="ml-auto font-medium tabular-nums">
              {done.filter((date) => date.startsWith(`${month}-`)).length}
            </span>
          </li>
        );
      })}
      {habits &&
        (["office", "other"] as const).map((kind) => (
          <li key={kind} className="flex items-center gap-3 py-1 text-sm">
            <span className={cn("size-6 rounded", SKY, FULL_DAY[kind])} style={skyPosition(kind === "office" ? 5 : 9)} />
            {FULL_DAY_NAMES[kind]}
            <span className="ml-auto font-medium tabular-nums">
              {days?.filter(({ date, state }) => fullDayKind(state) === kind && isFullDay(state, habitsMet(date))).length}
            </span>
          </li>
        ))}
    </ul>
  );
}
