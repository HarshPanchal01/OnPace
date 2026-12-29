import { addDays, daysApart, mondayOf, type Day } from "./dates.ts";
import { goalOn, type HabitDay, type HabitGoal } from "./habits.ts";
import type { WeightPoint, WeightsView } from "./weight.ts";

/** Which way the owner wants their weight to go. */
export const AIMS = ["down", "steady", "up"] as const;
export type Aim = (typeof AIMS)[number];

/** How many days the gym was done in the week that starts on a Monday. */
type GymWeek = { monday: Day; days: number };

/** What the numbers behind an answer cover: whole weeks, up to and including last week. */
export type RoutinePeriod = {
  weeks: number;
  gymDays: number;
  /** The weeks that met the gym's goal, or had at least one gym day if there was no goal. */
  weeksKept: number;
  /** The trend at the start and at the end. */
  from: WeightPoint;
  to: WeightPoint;
};

export type RoutineAnswer =
  /** The gym was never logged. */
  | { kind: "no-gym" }
  /** Too few weeks have a weight. */
  | { kind: "too-early"; weeksSoFar: number }
  /** There were enough weights, but none lately. */
  | { kind: "no-recent-weight" }
  /** `cant-tell` means that the routine wasn't kept up, so the weight says nothing about it. */
  | ({ kind: "yes" | "not-yet" | "cant-tell" } & RoutinePeriod);

/** What the API sends to the weight page. */
export type WeightPageView = WeightsView & {
  /** Missing until the owner chooses one. */
  aim?: Aim;
  /** Missing without an aim, because there's nothing to compare the weight with. */
  answer?: RoutineAnswer;
};

/** The answer looks back this far at most, so that it's about the routine of now. */
const MOST_WEEKS = 8;

/** With fewer weeks than this, ordinary ups and downs are larger than a real change. */
export const FEWEST_WEEKS = 4;

/** A trend that moved less than this stayed the same. Half a kilogram is within what the trend moves on its own. */
const STEADY = 500;

type Facts = {
  points: readonly WeightPoint[];
  habitDays: readonly HabitDay[];
  habitGoals: readonly HabitGoal[];
  aim: Aim | undefined;
  today: Day;
};

/** Works out whether the routine is working. The points and goals must be oldest first. */
export function summarizeRoutine({ points, habitDays, habitGoals, aim, today }: Facts): Pick<WeightPageView, "aim" | "answer"> {
  if (!aim) return {};
  const gymDays = habitDays
    .filter(({ habit, date }) => habit === "gym" && date <= today)
    .map(({ date }) => date)
    .sort();
  const goals = habitGoals.filter(({ habit }) => habit === "gym");
  return { aim, answer: answerFor(aim, points, gymDays[0], countWeeks(gymDays), goals, today) };
}

/** Only weeks with a gym day, oldest first. */
function countWeeks(days: readonly Day[]): GymWeek[] {
  const weeks: GymWeek[] = [];
  for (const date of days) {
    const monday = mondayOf(date);
    const latest = weeks.at(-1);
    if (latest?.monday === monday) latest.days += 1;
    else weeks.push({ monday, days: 1 });
  }
  return weeks;
}

/** Only whole weeks count, so the answer changes on Mondays and not with every weight. */
function answerFor(
  aim: Aim,
  points: readonly WeightPoint[],
  firstGymDay: Day | undefined,
  gymWeeks: readonly GymWeek[],
  goals: readonly HabitGoal[],
  today: Day,
): RoutineAnswer {
  if (!firstGymDay) return { kind: "no-gym" };

  const thisMonday = mondayOf(today);
  const furthest = addDays(thisMonday, -7 * MOST_WEEKS);
  // Before the gym was first logged, an empty week could also mean that it wasn't tracked yet.
  const firstWhole = mondayOf(addDays(firstGymDay, 6));
  const earliest = firstWhole > furthest ? firstWhole : furthest;
  const inPeriod = points.filter(({ date }) => date >= earliest && date < thisMonday);

  const weeksSoFar = new Set(inPeriod.map(({ date }) => mondayOf(date))).size;
  const from = inPeriod[0];
  const to = inPeriod.at(-1);
  if (!from || !to || weeksSoFar < FEWEST_WEEKS) return { kind: "too-early", weeksSoFar };
  if (to.date < addDays(thisMonday, -14)) return { kind: "no-recent-weight" };

  // The gym is counted from the week of the first weight, so that both cover the same time.
  const start = mondayOf(from.date);
  const weeks = daysApart(start, thisMonday) / 7;
  const mondays = Array.from({ length: weeks }, (_, week) => addDays(start, 7 * week));
  const counts = mondays.map((monday) => gymWeeks.find((week) => week.monday === monday)?.days ?? 0);
  const weeksKept = mondays.filter((monday, week) => counts[week]! >= (goalOn(goals, monday)?.days || 1)).length;
  const period = { weeks, gymDays: counts.reduce((sum, days) => sum + days, 0), weeksKept, from, to };

  // Kept up means in most weeks. An odd week off is part of any routine.
  if (weeksKept * 2 <= weeks) return { kind: "cant-tell", ...period };
  return { kind: directionOf(to.trend - from.trend) === aim ? "yes" : "not-yet", ...period };
}

/** Which way a change in the trend went. */
export function directionOf(grams: number): Aim {
  if (Math.abs(grams) < STEADY) return "steady";
  return grams < 0 ? "down" : "up";
}
