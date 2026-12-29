import { addMonths, daysInMonth, isWeekend, type Month } from "./dates.ts";
import { summarizeMonth, type Facts, type MonthSummary } from "./month.ts";

/** What would help the current month most. */
export type NextStep =
  /** This many more office days, all planned already, and the target is met. */
  | { kind: "finish"; days: number }
  /** This many days have to be added to the plan before the target can be met. */
  | { kind: "plan"; days: number };

/** The highest milestones reached so far. One that hasn't been reached is missing. */
export type Milestones = {
  /** Days in the office since the beginning. */
  officeDays?: number;
  /** Months that met their target, in a row or not. */
  months?: number;
};

export type Rewards = {
  /** How many months in a row met their target. */
  streak: number;
  milestones: Milestones;
};

/** The next step, or nothing when the target is met, the month isn't the current one, or no advice would be true. */
export function nextStep(
  { days, target, done, needAnswer, result }: MonthSummary,
  month: Month,
  { today, startDate }: Pick<Facts, "today" | "startDate">,
): NextStep | undefined {
  if (month !== today.slice(0, 7) || result.kind === "target-met") return undefined;
  if (result.kind === "on-pace") return { kind: "finish", days: target - done };

  // The answers could change how many days are missing, so they come first.
  if (needAnswer > 0) return undefined;
  // Weekends and days off are never suggested. If the other days aren't enough, there's nothing useful to say.
  const free = days.filter(
    ({ date, state }) =>
      date >= today && date >= startDate && !isWeekend(date) && (state === "none" || state === "skipped"),
  );
  return free.length >= result.by ? { kind: "plan", days: result.by } : undefined;
}

/** Works out the streak and the milestones. The entries must cover every day since the beginning. */
export function rewardsSoFar(facts: Facts): Rewards {
  const months = monthsSoFar(facts).map((month) => outcomeOf(month, facts));

  const lastMissed = months.lastIndexOf("missed");
  const met = (outcomes: Outcome[]) => outcomes.filter((outcome) => outcome === "met").length;
  const officeDays = [...facts.entries.values()].filter((entry) => entry === "confirmed").length;

  return {
    streak: met(months.slice(lastMissed + 1)),
    milestones: {
      officeDays: lastReached(officeDays, [10, 25], 50),
      months: lastReached(met(months), [1, 6], 12),
    },
  };
}

/** What a month means for the streak. One that is "open" neither adds to the streak nor ends it. */
type Outcome = "met" | "missed" | "open";

function outcomeOf(month: Month, facts: Facts): Outcome {
  const { target, done, needAnswer } = summarizeMonth({ ...facts, month });
  // A whole month off has nothing to meet.
  if (target === 0) return "open";
  if (done >= target) return "met";
  if (month === facts.today.slice(0, 7)) return "open";
  // The answers could still show that the target was met.
  if (done + needAnswer >= target) return "open";
  return startedPartway(month, facts) ? "open" : "missed";
}

/** Whether tracking missed a weekday at the beginning of this month, so the month looks short. */
const startedPartway = (month: Month, { startDate }: Facts) =>
  daysInMonth(month).some((date) => date < startDate && !isWeekend(date));

/** From the month tracking started to the current one. Empty if it starts in a later month. */
function monthsSoFar({ today, startDate }: Facts): Month[] {
  const months: Month[] = [];
  for (let month = startDate.slice(0, 7); month <= today.slice(0, 7); month = addMonths(month, 1)) months.push(month);
  return months;
}

/** The highest milestone in a count: the early ones first, then every multiple of a number. */
export function lastReached(count: number, early: readonly number[], every: number): number | undefined {
  if (count >= every) return count - (count % every);
  return early.findLast((milestone) => milestone <= count);
}
