import { describe, expect, test } from "vitest";
import { holidaysIn } from "./holidays.ts";

const dayOf = (name: string, year: number) =>
  [...holidaysIn(year)].find(([, holiday]) => holiday === name)?.[0];

test("the 2027 holidays", () => {
  expect(Object.fromEntries(holidaysIn(2027))).toEqual({
    "2027-01-01": "New Year's Day",
    "2027-02-15": "Family Day",
    "2027-03-26": "Good Friday",
    "2027-05-24": "Victoria Day",
    "2027-07-01": "Canada Day",
    "2027-08-02": "Civic Holiday",
    "2027-09-06": "Labour Day",
    "2027-10-11": "Thanksgiving",
    "2027-12-27": "Christmas Day",
    "2027-12-28": "Boxing Day",
  });
});

test.each([
  [2024, "2024-03-29"],
  [2025, "2025-04-18"],
  [2026, "2026-04-03"],
  [2028, "2028-04-14"],
  [2038, "2038-04-23"],
  // The two kinds of year where the sum for Easter needs its last correction.
  [2049, "2049-04-16"],
  [2076, "2076-04-17"],
])("Good Friday follows Easter in %i", (year, day) => {
  expect(dayOf("Good Friday", year)).toBe(day);
});

test("Victoria Day is the Monday before May 25", () => {
  expect(dayOf("Victoria Day", 2026)).toBe("2026-05-18");
  expect(dayOf("Victoria Day", 2027)).toBe("2027-05-24");
});

describe("a holiday on a weekend", () => {
  test("moves to the next Monday", () => {
    expect(dayOf("New Year's Day", 2028)).toBe("2028-01-03");
    expect(dayOf("Boxing Day", 2026)).toBe("2026-12-28");
    // A Sunday whose Monday is free.
    expect(dayOf("Canada Day", 2029)).toBe("2029-07-02");
  });

  test("skips a weekday that is already a holiday", () => {
    // Christmas is on a Sunday, and Boxing Day already has the Monday.
    expect(dayOf("Boxing Day", 2033)).toBe("2033-12-26");
    expect(dayOf("Christmas Day", 2033)).toBe("2033-12-27");
  });
});
