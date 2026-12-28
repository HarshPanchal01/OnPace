import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { PlanWeekday } from "../rules/month.ts";
import { asApiError, saveSettings, type ApiError } from "./api.ts";
import { SignInAgain } from "./Problem.tsx";

const WEEKDAYS: [PlanWeekday, short: string, name: string][] = [
  [1, "Mon", "Monday"],
  [2, "Tue", "Tuesday"],
  [3, "Wed", "Wednesday"],
  [4, "Thu", "Thursday"],
  [5, "Fri", "Friday"],
];

/** Asks for the two settings the first time. It fills in neither, because OnPace never guesses them. */
export function SetupForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [plan, setPlan] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiError>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setProblem(undefined);
    try {
      await saveSettings({ weeklyPlan: plan.map((day) => Number(day) as PlanWeekday), startDate });
      await onSaved();
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-4 pt-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Set up OnPace</h1>
        <p className="text-muted-foreground">Two things to choose before it can tell you if you're on pace.</p>
      </header>

      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 id="plan-label" className="font-medium">
            Which days do you usually go in?
          </h2>
          <ToggleGroup multiple value={plan} onValueChange={setPlan} aria-labelledby="plan-label" className="w-full">
            {WEEKDAYS.map(([day, short, name]) => (
              <ToggleGroupItem
                key={day}
                value={String(day)}
                variant="outline"
                aria-label={name}
                className="h-12 flex-1 px-0 text-base aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white"
              >
                {short}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-sm text-muted-foreground">
            {plan.length === 0
              ? "With no days chosen, you'll add each office day yourself."
              : "These are filled in as planned. You can still change any single day."}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="start-date" className="text-base">
            When should tracking start?
          </Label>
          <Input
            id="start-date"
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            aria-describedby="start-date-help"
            className="h-12 md:text-base"
          />
          <p id="start-date-help" className="text-sm text-muted-foreground">
            Earlier days are never planned or asked about. The target still covers the whole month, so starting partway
            through makes the first month look short.
          </p>
        </div>

        {problem && (
          <div role="alert" className="flex flex-col gap-3 text-destructive">
            <p>{problem.message}</p>
            {problem.code === "signed-out" && <SignInAgain />}
          </div>
        )}
        <Button type="submit" className="h-12 text-base" disabled={saving}>
          {saving ? "Saving…" : "Start tracking"}
        </Button>
      </form>
    </main>
  );
}
