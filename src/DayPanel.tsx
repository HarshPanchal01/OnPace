import { useState } from "react";
import { Button } from "@/components/ui/button";
import { choicesFor } from "../rules/changes.ts";
import type { Day } from "../rules/dates.ts";
import { isFullDay, type Habit, type HabitsView } from "../rules/habits.ts";
import type { Entry, MonthDay, MonthView } from "../rules/month.ts";
import type { Change } from "./MonthPage.tsx";
import { Panel, PanelFooter, PanelHeader } from "./Panel.tsx";
import { FormProblem } from "./Problem.tsx";
import { choiceName, dayButtonId, dayName, describeDay, describeHabitsDone } from "./text.ts";

type Props = {
  view: MonthView | undefined;
  habits: HabitsView | undefined;
  /** Whether a day did its part for the gym. */
  habitsMet: (day: Day) => boolean;
  openDay: Day | undefined;
  change: Change | undefined;
  onClose: () => void;
  onChoose: (day: Day, entry: Entry | "clear") => void;
};

/** The choices for one day. */
export function DayPanel({ view, habits, habitsMet, openDay, change, onClose, onChoose }: Props) {
  // Keeps the last day in the panel while it closes.
  const [lastDay, setLastDay] = useState(openDay);
  if (openDay && openDay !== lastDay) setLastDay(openDay);

  const shownDay = openDay ?? lastDay;
  const day = view?.days.find(({ date }) => date === shownDay);
  return (
    <Panel
      open={openDay !== undefined && day !== undefined}
      onClose={onClose}
      beside={shownDay ? document.getElementById(dayButtonId(shownDay)) : null}
    >
      {view && day && <Choices view={view} day={day} done={habitsOn(habits, day.date)} habitsMet={habitsMet(day.date)} change={change} onChoose={onChoose} />}
    </Panel>
  );
}

type ChoicesProps = Pick<Props, "change" | "onChoose"> & { view: MonthView; day: MonthDay; done: Habit[]; habitsMet: boolean };

const habitsOn = (view: HabitsView | undefined, date: Day) =>
  (view?.habits ?? []).filter(({ days }) => days.includes(date)).map(({ habit }) => habit);

function Choices({ view, day, done, habitsMet, change, onChoose }: ChoicesProps) {
  const saving = change?.status === "saving" ? change : undefined;
  // If the day already says what was asked for, it was saved and only the answer got lost.
  const stored = day.entry ?? "clear";
  const failed =
    change?.status === "failed" && change.date === day.date && change.entry !== stored ? change : undefined;

  const button = (entry: Entry | "clear", name: string, variant: "default" | "outline" | "ghost") => (
    <Button
      key={entry}
      variant={variant}
      className="h-12 text-base lg:h-10 lg:text-sm"
      disabled={saving !== undefined}
      onClick={() => onChoose(day.date, entry)}
    >
      {saving?.date === day.date && saving.entry === entry ? "Saving…" : name}
    </Button>
  );

  return (
    <>
      <PanelHeader title={dayName(day.date)} description={describeDay(day, view.today)}>
        {done.length > 0 && (
          <p className="text-muted-foreground">
            {isFullDay(day.state, habitsMet) && "Full day: "}
            {describeHabitsDone(done)}
          </p>
        )}
        {day.holiday && <p className="pt-2 text-balance text-muted-foreground">{aboutHoliday(day)}</p>}
      </PanelHeader>
      <PanelFooter>
        {failed && (
          <div className="pb-2">
            <FormProblem problem={failed.problem} />
          </div>
        )}
        {choicesFor(day, view).map((entry) =>
          button(entry, choiceName(entry, day, view.today), entry === "confirmed" ? "default" : "outline"),
        )}
        {day.entry && button("clear", "Clear my answer", "ghost")}
      </PanelFooter>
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
