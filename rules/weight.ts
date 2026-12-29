import { addDays, daysApart, type Day } from "./dates.ts";

/** The units a weight can be typed and shown in. It's always stored in grams. */
export const UNITS = ["kg", "lb"] as const;
export type Unit = (typeof UNITS)[number];

/** A weight as it was measured. There's one for each day at most. */
export type Weight = { date: Day; grams: number };

/** A weight with the trend on that day, which leaves out most of the daily ups and downs. */
export type WeightPoint = Weight & { trend: number };

/** What the API sends to the page about weight. */
export type WeightsView = {
  today: Day;
  /** Missing until the owner chooses one. */
  unit?: Unit;
  /** Every weight since the beginning, oldest first. */
  points: WeightPoint[];
  /** The point to compare the newest trend with. Missing until there's one from long enough ago. */
  before?: WeightPoint;
};

const GRAMS: Record<Unit, number> = { kg: 1000, lb: 453.59237 };

/** The database refuses anything outside these too. They only catch typing mistakes. */
export const LIGHTEST = 20_000;
export const HEAVIEST = 400_000;

/** How much of the trend is left after a day. The other 10% comes from the new weight. */
const KEPT_EACH_DAY = 0.9;

/** Shorter than this, a change in the trend is mostly noise. */
const DAYS_TO_COMPARE = 28;

/** A weight in a unit, for drawing. Rounding here would make the trend look like stairs. */
export const inUnitExactly = (grams: number, unit: Unit) => grams / GRAMS[unit];

/** A weight in a unit, rounded to one decimal, for reading. */
export const inUnit = (grams: number, unit: Unit) => Math.round(inUnitExactly(grams, unit) * 10) / 10;

/** Reads what was typed, such as "72.4" or "72,4". Undefined if it isn't a number with at most one decimal. */
export function parseWeight(text: string, unit: Unit): number | undefined {
  const typed = text.trim().replace(",", ".");
  return /^\d{1,3}(\.\d)?$/.test(typed) ? Math.round(Number(typed) * GRAMS[unit]) : undefined;
}

/**
 * Works out the trend. The weights must be oldest first.
 *
 * Each new weight pulls the trend towards it: by 10% after a day, and by more after a gap. After three
 * weeks it's 89%, because by then the old trend says little about now.
 */
export function addTrend(weights: readonly Weight[]): WeightPoint[] {
  const points: WeightPoint[] = [];
  let trend = 0;
  let last: Day | undefined;
  for (const { date, grams } of weights) {
    const kept = last ? KEPT_EACH_DAY ** daysApart(last, date) : 0;
    trend = kept * trend + (1 - kept) * grams;
    last = date;
    // Only the copy is rounded, so that the rounding can't add up.
    points.push({ date, grams, trend: Math.round(trend) });
  }
  return points;
}

/** Works out what to show. The weights must go back to the beginning, because the trend does. */
export function summarizeWeights(weights: readonly Weight[], unit: Unit | undefined, today: Day): WeightsView {
  const points = addTrend(weights);
  const latest = points.at(-1);
  const cutoff = latest && addDays(latest.date, -DAYS_TO_COMPARE);
  const before = cutoff && points.findLast(({ date }) => date <= cutoff);
  return { today, ...(unit && { unit }), points, ...(before && { before }) };
}

/** Why a weight can't be saved for a day, in words for the owner. Undefined if it can. */
export function whyWeightRefused({ date, grams }: Weight, today: Day): string | undefined {
  if (date > today) return "You can't log a day that hasn't happened yet";
  if (grams < LIGHTEST || grams > HEAVIEST) return "A weight must be from 20 to 400 kg, or 44.1 to 881.8 lb";
  return undefined;
}
