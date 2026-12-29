import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AIMS, type Aim, type WeightPageView } from "../rules/routine.ts";
import type { Unit } from "../rules/weight.ts";
import { AIM_NAMES, describeRoutine } from "./text.ts";
import type { Weights } from "./useWeights.ts";

type Props = { view: WeightPageView; unit: Unit; weights: Weights };

/** Answers whether the routine is working, in one sentence. First it needs to know which way the weight should go. */
export function RoutineCheck({ view: { aim, answer }, unit, weights: { saving, setAim } }: Props) {
  const [changing, setChanging] = useState(false);
  const choosing = !aim || changing;
  const [result, why] = answer ? describeRoutine(answer, unit) : [];
  return (
    <section aria-labelledby="routine" className="flex flex-col gap-2 rounded-xl border p-4 lg:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="routine" className="font-medium">
          Is my routine working?
        </h2>
        {aim && (
          <Button
            variant="ghost"
            className="-my-2 -mr-2 h-11 text-muted-foreground lg:h-9"
            aria-expanded={changing}
            onClick={() => setChanging(!changing)}
          >
            Aim: {AIM_NAMES[aim].toLowerCase()}
          </Button>
        )}
      </div>
      {choosing && (
        <>
          <p id="routine-aim" className="text-sm text-muted-foreground">
            Which way do you want your weight to go?
          </p>
          <ToggleGroup
            value={aim ? [aim] : []}
            onValueChange={async ([chosen]) => {
              // Tapping the chosen one again keeps it.
              if (!chosen || (await setAim(chosen as Aim))) setChanging(false);
            }}
            disabled={saving}
            aria-labelledby="routine-aim"
            className="w-full gap-1.5"
          >
            {AIMS.map((name) => (
              <ToggleGroupItem key={name} value={name} variant="outline" className="h-11 flex-1 lg:h-10">
                {AIM_NAMES[name]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </>
      )}
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {answer && (
          <p>
            <strong className={answer.kind === "yes" ? "font-semibold text-success" : "font-semibold"}>{result}</strong>: {why}
          </p>
        )}
        {(answer?.kind === "yes" || answer?.kind === "not-yet") && (
          <p className="text-sm text-muted-foreground">
            This shows that they happened together, not that one caused the other. Food, sleep and water move your weight too.
          </p>
        )}
      </div>
    </section>
  );
}
