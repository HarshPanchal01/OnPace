import { CalendarDays, Check, Circle, Flame, LoaderCircle, Medal } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { Day } from "../rules/dates.ts";
import { HABITS, recentDays, type Habit } from "../rules/habits.ts";
import { Panel, PanelFooter, PanelHeader } from "./Panel.tsx";
import { FormProblem } from "./Problem.tsx";
import { Badge } from "./Rewards.tsx";
import { countDays, dayName, describeHabit, HABIT_NAMES } from "./text.ts";
import { isSame, type Habits } from "./useHabits.ts";

/** A habit that's done is filled with the colour of its line in the calendar. */
const LOOKS: Record<Habit, { filled: string; flame: string }> = {
  stretching: { filled: "bg-stretching-solid text-white hover:bg-stretching-solid", flame: "text-stretching" },
  reading: { filled: "bg-reading-solid text-white hover:bg-reading-solid", flame: "text-reading" },
};

type Props = { habits: Habits; recentOpen: boolean; onRecent: (open: boolean) => void };

/** One tap logs a habit for today, and another undoes it. A wrong tap is easy to see here, and changes no target. */
export function HabitsToday({ habits, recentOpen, onRecent }: Props) {
  const { view, saving, saveProblem, toggle } = habits;
  return (
    <section aria-label="Habits today" className="flex flex-col gap-2">
      {/* One row, so that on a phone the buttons below the calendar stay on the screen. */}
      <div className="flex gap-2">
        {HABITS.map((habit) => {
          const summary = view?.habits.find((other) => other.habit === habit);
          const today = view && { habit, date: view.today };
          const done = today !== undefined && summary?.days.includes(today.date) === true;
          const busy = today !== undefined && saving.some((day) => isSame(day, today));
          const Icon = busy ? LoaderCircle : done ? Check : Circle;
          return (
            <Button
              key={habit}
              variant={done ? "default" : "outline"}
              className={cn(
                "h-12 min-w-0 flex-1 justify-start gap-1.5 px-2 text-left min-[380px]:px-3",
                done && [LOOKS[habit].filled, "hover:brightness-95 dark:hover:brightness-115"],
              )}
              aria-pressed={done}
              aria-label={`${HABIT_NAMES[habit].done} today`}
              aria-describedby={`${habit}-count`}
              // Not disabled while it's saving, because that would take the keyboard's place on the page away.
              aria-busy={busy}
              disabled={!today}
              onClick={() => today && toggle(today)}
            >
              {summary !== undefined && summary.streak > 0 && (
                // Only says that there's a streak. How long it is, is in the recent weeks. The narrowest phones have no room.
                <Flame aria-hidden="true" className={cn("hidden size-5 min-[350px]:block", !done && LOOKS[habit].flame)} />
              )}
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="flex items-center gap-1 min-[380px]:gap-1.5">
                  {busy ? "Saving…" : HABIT_NAMES[habit].done}
                  <Icon className={cn("size-4", busy && "animate-spin")} />
                </span>
                <span
                  id={`${habit}-count`}
                  className={cn("min-h-4 text-xs font-normal", !done && "text-muted-foreground")}
                >
                  {summary && describeHabit(summary)}
                  {summary?.goal !== undefined && <span className="max-[379px]:sr-only"> this week</span>}
                  {summary !== undefined && summary.streak > 0 && <span className="sr-only">, {summary.streak}-week streak</span>}
                </span>
              </span>
            </Button>
          );
        })}
        <Button
          variant="outline"
          className="size-12"
          aria-label="Recent weeks"
          title="Recent weeks"
          aria-haspopup="dialog"
          aria-expanded={recentOpen}
          onClick={() => onRecent(true)}
        >
          <CalendarDays className="size-5" />
        </Button>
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
  const summary = view.habits.find((other) => other.habit === habit);
  const done = summary?.days ?? [];
  return (
    <section aria-labelledby={`recent-${habit}`} className="flex flex-col gap-2">
      <div className="flex min-h-6 items-center gap-2">
        <h3 id={`recent-${habit}`} className="mr-auto text-base font-medium">
          {HABIT_NAMES[habit].name}
        </h3>
        {summary !== undefined && summary.streak > 0 && <Badge icon={Flame}>{summary.streak}-week streak</Badge>}
        {summary?.milestone !== undefined && <Badge icon={Medal}>{countDays(summary.milestone)}</Badge>}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
          <div key={name} aria-hidden="true" className="text-center text-xs text-muted-foreground">
            {name}
          </div>
        ))}
        {recentDays(view.today).map((date) => (
          <RecentDay
            key={date}
            habit={habit}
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

type RecentDayProps = { habit: Habit; date: Day; today: Day; done: boolean; busy: boolean; onToggle: () => void };

function RecentDay({ habit, date, today, done, busy, onToggle }: RecentDayProps) {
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
        done ? ["border-transparent", LOOKS[habit].filled] : "bg-background hover:bg-muted",
        date === today && "ring-2 ring-foreground ring-offset-1 ring-offset-popover",
      )}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : number}
    </button>
  );
}
