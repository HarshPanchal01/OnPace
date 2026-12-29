import { describe, expect, test } from "vitest";
import { addDays, addMonths, daysApart, daysInMonth, isDay, isMonth, todayInToronto, weekdayOf } from "./dates.ts";

describe("today in Toronto", () => {
  test("a late winter evening is still today, though it's tomorrow in UTC", () => {
    expect(todayInToronto(new Date("2027-02-01T03:30:00Z"))).toBe("2027-01-31");
  });

  test("midnight is five hours behind UTC in winter", () => {
    expect(todayInToronto(new Date("2027-01-15T04:59:59Z"))).toBe("2027-01-14");
    expect(todayInToronto(new Date("2027-01-15T05:00:00Z"))).toBe("2027-01-15");
  });

  test("midnight is four hours behind UTC in summer", () => {
    expect(todayInToronto(new Date("2027-07-15T03:59:59Z"))).toBe("2027-07-14");
    expect(todayInToronto(new Date("2027-07-15T04:00:00Z"))).toBe("2027-07-15");
  });
});

describe("calendar days", () => {
  test("months are counted across the end of a year", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });

  test("days apart are counted across a clock change and a leap day", () => {
    expect(daysApart("2027-03-13", "2027-03-15")).toBe(2);
    expect(daysApart("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysApart("2027-03-01", "2027-03-01")).toBe(0);
    expect(daysApart("2027-03-02", "2027-03-01")).toBe(-1);
  });

  test("weekdays count from Sunday", () => {
    expect(weekdayOf("2027-02-14")).toBe(0);
    expect(weekdayOf("2027-02-15")).toBe(1);
  });

  test("adding days crosses months, years and clock changes", () => {
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(addDays("2027-03-13", 2)).toBe("2027-03-15");
  });

  test("a month has the right days, including in a leap year", () => {
    expect(daysInMonth("2027-02")).toHaveLength(28);
    expect(daysInMonth("2028-02").at(-1)).toBe("2028-02-29");
    expect(daysInMonth("2027-12").at(-1)).toBe("2027-12-31");
  });

  test("a date that doesn't exist is refused", () => {
    expect(() => weekdayOf("2027-02-30")).toThrow("Not a real date");
    expect(() => weekdayOf("tomorrow")).toThrow("Not a real date");
    expect(() => daysInMonth("2027-13")).toThrow("Not a real date");
  });

  test("only real dates and months written in full are recognised", () => {
    expect(isDay("2028-02-29")).toBe(true);
    for (const text of ["2027-02-29", "2027-2-1", "0000-01-01", "2027-02-01T00:00:00Z", " 2027-02-01", ""]) {
      expect(isDay(text), text).toBe(false);
    }
    expect(isMonth("2027-12")).toBe(true);
    for (const text of ["2027-13", "2027-00", "2027-1", "2027", "2027-01-01"]) {
      expect(isMonth(text), text).toBe(false);
    }
  });
});
