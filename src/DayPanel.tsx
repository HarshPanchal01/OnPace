import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { choicesFor } from "../rules/changes.ts";
import type { Day } from "../rules/dates.ts";
import type { Entry, MonthDay, MonthView } from "../rules/month.ts";
import type { Change } from "./MonthPage.tsx";
import { SignInAgain } from "./Problem.tsx";
import { choiceName, dayName, describeDay } from "./text.ts";

type Props = {
  view: MonthView | undefined;
  openDay: Day | undefined;
  change: Change | undefined;
  onClose: () => void;
  onChoose: (day: Day, entry: Entry | "clear") => void;
};

/** Slides up from the bottom with the choices for one day. */
export function DayPanel({ view, openDay, change, onClose, onChoose }: Props) {
  // Keeps the last day in the panel while it slides away.
  const [lastDay, setLastDay] = useState(openDay);
  if (openDay && openDay !== lastDay) setLastDay(openDay);

  const day = view?.days.find(({ date }) => date === (openDay ?? lastDay));
  return (
    <Drawer open={openDay !== undefined && day !== undefined} onOpenChange={(open) => !open && onClose()} showSwipeHandle>
      <DrawerContent className="mx-auto max-w-md">
        {view && day && <Choices view={view} day={day} change={change} onChoose={onChoose} />}
      </DrawerContent>
    </Drawer>
  );
}

type ChoicesProps = Pick<Props, "change" | "onChoose"> & { view: MonthView; day: MonthDay };

function Choices({ view, day, change, onChoose }: ChoicesProps) {
  const saving = change?.status === "saving" ? change : undefined;
  // If the day already says what was asked for, it was saved and only the answer got lost.
  const stored = day.entry ?? "clear";
  const failed =
    change?.status === "failed" && change.date === day.date && change.entry !== stored ? change : undefined;

  const button = (entry: Entry | "clear", name: string, variant: "default" | "outline" | "ghost") => (
    <Button
      key={entry}
      variant={variant}
      className="h-12 text-base"
      disabled={saving !== undefined}
      onClick={() => onChoose(day.date, entry)}
    >
      {saving?.date === day.date && saving.entry === entry ? "Saving…" : name}
    </Button>
  );

  return (
    <>
      <DrawerHeader className="pb-4">
        <DrawerTitle className="text-lg">{dayName(day.date)}</DrawerTitle>
        <DrawerDescription className="text-base">{describeDay(day, view.today)}</DrawerDescription>
        {day.holiday && <p className="pt-2 text-balance text-muted-foreground">{aboutHoliday(day)}</p>}
      </DrawerHeader>
      <DrawerFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
        {failed && (
          <div role="alert" className="flex flex-col gap-3 pb-2 text-base text-destructive">
            <p>{failed.problem.message}</p>
            {failed.problem.code === "signed-out" && <SignInAgain />}
          </div>
        )}
        {choicesFor(day, view).map((entry) =>
          button(entry, choiceName(entry, day, view.today), entry === "confirmed" ? "default" : "outline"),
        )}
        {day.entry && button("clear", "Clear my answer", "ghost")}
        <DrawerClose render={<Button variant="ghost" className="h-12 text-base" />}>Close</DrawerClose>
      </DrawerFooter>
    </>
  );
}

/** Moving a holiday takes two changes, so each day says what the other one needs. */
function aboutHoliday({ entry }: MonthDay): string {
  if (entry === undefined) {
    return "Working this day? Say so here. If you get another day instead, mark that one as a day off.";
  }
  return "You changed this holiday to a working day. Clear your answer to make it a day off again.";
}
