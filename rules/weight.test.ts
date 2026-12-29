import { describe, expect, test } from "vitest";
import { addDays } from "./dates.ts";
import { addTrend, inUnit, parseWeight, summarizeWeights, UNITS, whyWeightRefused } from "./weight.ts";

const today = "2027-03-03";
const weigh = (date: string, kg: number) => ({ date, grams: kg * 1000 });
const trends = (...weights: ReturnType<typeof weigh>[]) => addTrend(weights).map(({ trend }) => trend);

describe("the trend", () => {
  test("starts at the first weight", () => {
    expect(trends(weigh("2027-03-01", 80))).toEqual([80_000]);
    expect(trends()).toEqual([]);
  });

  test("moves 10% of the way to the next day's weight", () => {
    expect(trends(weigh("2027-03-01", 80), weigh("2027-03-02", 81))).toEqual([80_000, 80_100]);
  });

  test("moves further after a gap, because the old trend says less", () => {
    const after = (days: number) => trends(weigh("2027-03-01", 80), weigh(addDays("2027-03-01", days), 81))[1];
    expect(after(7)).toBe(80_522);
    expect(after(21)).toBe(80_891);
    expect(after(365)).toBe(81_000);
  });

  test("a gap counts for the same as weighing the old trend on every day of it", () => {
    // With no change on the days between, both roads lead to the same place.
    const daily = Array.from({ length: 10 }, (_, day) => weigh(addDays("2027-03-01", day), 80));
    expect(trends(...daily, weigh("2027-03-11", 90)).at(-1)).toBe(81_000);
  });

  test("one odd day barely moves it, and a lasting change does", () => {
    const flat = Array.from({ length: 14 }, (_, day) => weigh(addDays("2027-03-01", day), 80));
    expect(trends(...flat, weigh("2027-03-15", 82)).at(-1)).toBe(80_200);
    const changed = Array.from({ length: 7 }, (_, day) => weigh(addDays("2027-03-15", day), 82));
    expect(trends(...flat, ...changed).at(-1)).toBe(81_043); // About half after a week
  });

  test("isn't thrown off by the clocks changing or a leap day", () => {
    expect(trends(weigh("2027-03-13", 80), weigh("2027-03-14", 81), weigh("2027-03-15", 80.1))).toEqual([80_000, 80_100, 80_100]);
    expect(trends(weigh("2028-02-28", 80), weigh("2028-03-01", 81))[1]).toBe(80_190); // Two days apart
  });

  test("rounding doesn't add up over many days", () => {
    const weights = Array.from({ length: 1000 }, (_, day) => ({ date: addDays("2024-01-01", day), grams: 80_003 }));
    expect(addTrend(weights).at(-1)?.trend).toBe(80_003);
  });
});

describe("what the page gets", () => {
  test("nothing yet", () => {
    expect(summarizeWeights([], undefined, today)).toEqual({ today, points: [] });
  });

  test("the newest trend is compared with the last one from at least 28 days before it", () => {
    const weights = [weigh("2027-01-20", 82), weigh("2027-01-31", 81), weigh("2027-02-01", 80), weigh("2027-02-28", 79)];
    expect(summarizeWeights(weights, "kg", today).before?.date).toBe("2027-01-31");
  });

  test("a gap means comparing with an older one, not with none", () => {
    const weights = [weigh("2025-06-01", 82), weigh("2027-03-01", 80)];
    expect(summarizeWeights(weights, "lb", today)).toMatchObject({ unit: "lb", before: { date: "2025-06-01", trend: 82_000 } });
  });

  test("there's no comparison before 28 days have passed", () => {
    const weights = [weigh("2027-02-01", 82), weigh("2027-02-28", 80)];
    expect(summarizeWeights(weights, "kg", today)).not.toHaveProperty("before");
  });
});

describe("units", () => {
  test.each(UNITS)("every weight typed in %s comes back as it was typed", (unit) => {
    for (let tenths = 200; tenths < 9000; tenths++) {
      const text = (tenths / 10).toFixed(1);
      expect(inUnit(parseWeight(text, unit)!, unit)).toBe(tenths / 10);
    }
  });

  test.each([
    ["72.4", 72_400],
    ["72,4", 72_400],
    [" 72 ", 72_000],
    ["100", 100_000],
  ])("%j is read as kg", (text, grams) => {
    expect(parseWeight(text, "kg")).toBe(grams);
  });

  test("a pound is 453.59237 grams", () => {
    expect(parseWeight("160", "lb")).toBe(72_575);
  });

  test.each(["", "abc", "72.45", "-72", "7e1", "72.", ".5", "1,072.4", "7240", "72 kg"])("%j isn't a weight", (text) => {
    expect(parseWeight(text, "kg")).toBeUndefined();
  });
});

test.each([
  ["today", today, 80_000, undefined],
  ["long ago", "2015-01-01", 80_000, undefined],
  ["tomorrow", "2027-03-04", 80_000, "hasn't happened"],
  ["the lightest", today, 20_000, undefined],
  ["the heaviest", today, 400_000, undefined],
  ["too light", today, 19_999, "from 20 to 400 kg"],
  ["too heavy", today, 400_001, "from 20 to 400 kg"],
])("a weight that is %s", (_, date, grams, message) => {
  const refusal = whyWeightRefused({ date, grams }, today);
  if (message) expect(refusal).toContain(message);
  else expect(refusal).toBeUndefined();
});
