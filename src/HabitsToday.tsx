import { CalendarDays, Check, Circle, Flame, LoaderCircle, Medal } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { Day } from "../rules/dates.ts";
import { HABITS, recentDays, type Habit, type HabitSummary } from "../rules/habits.ts";
import { Panel, PanelFooter, PanelHeader } from "./Panel.tsx";
import { FormProblem } from "./Problem.tsx";
import { Badge } from "./Rewards.tsx";
import { countDays, dayName, HABIT_NAMES } from "./text.ts";
import { isSame, type Habits } from "./useHabits.ts";

/** A habit that's done is filled with its colour. The edge is an outline drawn over the border, so it can be thicker without moving the text. */
const EDGE = "border-transparent bg-clip-border outline-2 -outline-offset-2 outline-solid";
const LOOKS: Record<Habit, { filled: string; flame: string }> = {
  stretching: { filled: "outline-stretching-edge bg-stretching-solid text-white hover:bg-stretching-solid", flame: "text-stretching" },
  reading: { filled: "outline-reading-edge bg-reading-solid text-white hover:bg-reading-solid", flame: "text-reading" },
  gym: { filled: "outline-gym-edge bg-gym-solid text-white hover:bg-gym-solid", flame: "text-gym" },
};

type Props = { habits: Habits; recentOpen: boolean; onRecent: (open: boolean) => void };

/** One tap logs a habit for today, and another undoes it. A wrong tap is easy to see here, and changes no target. */
export function HabitsToday({ habits, recentOpen, onRecent }: Props) {
  const { view, saving, saveProblem, toggle } = habits;
  return (
    <section aria-label="Habits today" className="flex flex-col gap-2">
      {/* One row, so that on a phone the buttons below the calendar stay on the screen. Large text needs two. */}
      <div className="flex gap-2 @max-[18rem]:grid @max-[18rem]:grid-cols-2">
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
                "h-12 min-w-0 flex-1 flex-col items-start justify-center gap-0.5 px-1.5 leading-tight @max-[19.85rem]:text-xs @min-[21.75rem]:px-2",
                done && [EDGE, LOOKS[habit].filled, "hover:brightness-95 dark:hover:brightness-115"],
              )}
              aria-pressed={done}
              aria-label={`${HABIT_NAMES[habit].done} today`}
              aria-describedby={`${habit}-count`}
              // Not disabled while it's saving, because that would take the keyboard's place on the page away.
              aria-busy={busy}
              disabled={!today}
              onClick={() => today && toggle(today)}
            >
              {busy ? "Saving…" : HABIT_NAMES[habit].done}
              <span id={`${habit}-count`} className={cn("flex min-h-4 items-center gap-1 text-xs font-normal", !done && "text-muted-foreground")}>
                <Icon className={cn("size-3.5", busy && "animate-spin")} />
                {summary && <Count summary={summary} />}
                {summary !== undefined && summary.streak > 0 && (
                  <>
                    {/* Only says that there's a streak. How long it is, is in the recent weeks. The narrowest phones have no room. */}
                    <Flame aria-hidden="true" className={cn("hidden size-3.5 @min-[19.85rem]:block", !done && LOOKS[habit].flame)} />
                    <span className="sr-only">, {summary.streak}-week streak</span>
                  </>
                )}
              </span>
            </Button>
          );
        })}
        <Button
          variant="outline"
          className="size-12 @max-[18rem]:w-full"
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

/** How a habit is going: "3 of 5" days this week, or "3 of 7 days" without a goal. Three buttons in a row leave no room for more. */
function Count({ summary: { goal, thisWeek, lastSeven } }: { summary: HabitSummary }) {
  if (goal !== undefined) {
    return (
      <span>
        {thisWeek} of {goal}
        <span className="sr-only"> this week</span>
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap">
      {lastSeven} of 7<span className="max-lg:@max-[22.35rem]:sr-only"> days</span>
    </span>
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
        done ? [EDGE, LOOKS[habit].filled] : "bg-background hover:bg-muted",
        date === today && "ring-2 ring-foreground ring-offset-1 ring-offset-popover",
      )}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : number}
    </button>
  );
}
