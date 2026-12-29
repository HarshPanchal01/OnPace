import { Check, ChevronRight, Circle, LoaderCircle } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { Day } from "../rules/dates.ts";
import { HABITS, recentDays, type Habit } from "../rules/habits.ts";
import { Panel, PanelFooter, PanelHeader } from "./Panel.tsx";
import { FormProblem } from "./Problem.tsx";
import { dayName, HABIT_NAMES } from "./text.ts";
import { isSame, type Habits } from "./useHabits.ts";

type Props = { habits: Habits; recentOpen: boolean; onRecent: (open: boolean) => void };

/** One tap logs a habit for today, and another undoes it. A wrong tap is easy to see here, and changes no target. */
export function HabitsToday({ habits, recentOpen, onRecent }: Props) {
  const { view, saving, saveProblem, toggle } = habits;
  return (
    <section aria-labelledby="habits-today" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 id="habits-today" className="font-medium">
          Today
        </h2>
        <Button
          variant="ghost"
          className="-mr-2 h-11 gap-0.5 px-2 text-muted-foreground lg:h-8"
          aria-haspopup="dialog"
          aria-expanded={recentOpen}
          onClick={() => onRecent(true)}
        >
          Recent weeks
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {HABITS.map((habit) => {
          const summary = view?.habits.find((other) => other.habit === habit);
          const today = view && { habit, date: view.today };
          const done = today !== undefined && summary?.days.includes(today.date) === true;
          const busy = today !== undefined && saving.some((day) => isSame(day, today));
          const Icon = busy ? LoaderCircle : done ? Check : Circle;
          return (
            <div key={habit} className="flex flex-col gap-1">
              <Button
                variant={done ? "default" : "outline"}
                className="h-12 text-base lg:h-10 lg:text-sm"
                aria-pressed={done}
                aria-describedby={`${habit}-count`}
                // Not disabled while it's saving, because that would take the keyboard's place on the page away.
                aria-busy={busy}
                disabled={!today}
                onClick={() => today && toggle(today)}
              >
                <Icon className={cn(busy && "animate-spin")} />
                {busy ? "Saving…" : HABIT_NAMES[habit].done}
              </Button>
              <p id={`${habit}-count`} className="min-h-4 text-center text-xs text-muted-foreground">
                {summary && `${summary.lastSeven} of the last 7 days`}
              </p>
            </div>
          );
        })}
      </div>
      {saveProblem && !recentOpen && <FormProblem problem={saveProblem} />}

      <Panel open={recentOpen && view !== undefined} onClose={() => onRecent(false)}>
        <PanelHeader title="Recent weeks" description="Tap a day to log it, or to undo it." />
        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-4 pt-1 pb-4">
          {HABITS.map((habit) => (
            <RecentWeeks key={habit} habit={habit} habits={habits} />
          ))}
        </div>
        {/* Outside the part that scrolls, so that a failure can't be off the screen. */}
        <PanelFooter>{saveProblem && <FormProblem problem={saveProblem} />}</PanelFooter>
      </Panel>
    </section>
  );
}

/** Five weeks of one habit, where an earlier day can be corrected. */
function RecentWeeks({ habit, habits: { view, saving, toggle } }: { habit: Habit; habits: Habits }) {
  if (!view) return null;
  const done = view.habits.find((other) => other.habit === habit)?.days ?? [];
  return (
    <section aria-labelledby={`recent-${habit}`} className="flex flex-col gap-2">
      <h3 id={`recent-${habit}`} className="text-base font-medium">
        {HABIT_NAMES[habit].name}
      </h3>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
          <div key={name} aria-hidden="true" className="text-center text-xs text-muted-foreground">
            {name}
          </div>
        ))}
        {recentDays(view.today).map((date) => (
          <RecentDay
            key={date}
            date={date}
            today={view.today}
            done={done.includes(date)}
            busy={saving.some((day) => isSame(day, { habit, date }))}
            onToggle={() => toggle({ habit, date })}
          />
        ))}
      </div>
    </section>
  );
}

type RecentDayProps = { date: Day; today: Day; done: boolean; busy: boolean; onToggle: () => void };

function RecentDay({ date, today, done, busy, onToggle }: RecentDayProps) {
  const size = "flex h-10 items-center justify-center rounded-md text-sm tabular-nums lg:h-8";
  const number = Number(date.slice(8));
  if (date > today) {
    return (
      <span aria-hidden="true" className={cn(size, "text-muted-foreground/50")}>
        {number}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-busy={busy}
      aria-label={`${dayName(date)}${date === today ? ", today" : ""}`}
      onClick={onToggle}
      className={cn(
        size,
        "cursor-pointer border border-border font-medium outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring dark:hover:brightness-115",
        done ? "border-transparent bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
        date === today && "ring-2 ring-foreground ring-offset-1 ring-offset-popover",
      )}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : number}
    </button>
  );
}
