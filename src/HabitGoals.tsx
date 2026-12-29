import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { HABITS } from "../rules/habits.ts";
import { FormProblem } from "./Problem.tsx";
import { HABIT_NAMES } from "./text.ts";
import type { Habits } from "./useHabits.ts";

/** In the settings. A goal is saved as soon as it's chosen, because choosing another one undoes it. */
export function HabitGoals({ habits: { view, savingGoals, saveProblem, setGoal } }: { habits: Habits }) {
  return (
    <section aria-labelledby="habit-goals" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <h2 id="habit-goals" className="font-medium lg:text-lg lg:font-semibold">
          Habits
        </h2>
        <p className="text-sm text-muted-foreground">
          How many days a week? Weeks start on Monday, and earlier weeks keep the goal they had. Tap a goal again to
          remove it.
        </p>
      </div>
      {HABITS.map((habit) => {
        const saving = savingGoals.includes(habit);
        const goal = view?.habits.find((summary) => summary.habit === habit)?.goal;
        return (
          <div key={habit} className="flex flex-col gap-1.5">
            <h3 id={`goal-${habit}`} className="flex justify-between text-sm">
              {HABIT_NAMES[habit].name}
              <span role="status" className="text-muted-foreground">
                {saving ? "Saving…" : view && goal === undefined ? "No goal" : ""}
              </span>
            </h3>
            <ToggleGroup
              value={goal ? [String(goal)] : []}
              onValueChange={([days]) => setGoal(habit, Number(days ?? 0))}
              disabled={!view}
              aria-labelledby={`goal-${habit}`}
              className="w-full gap-1.5"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                <ToggleGroupItem key={days} value={String(days)} variant="outline" className="h-11 min-w-0 flex-1 px-0 lg:h-10">
                  {days}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        );
      })}
      {saveProblem && <FormProblem problem={saveProblem} />}
    </section>
  );
}
