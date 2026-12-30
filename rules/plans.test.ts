import { describe, expect, test } from "vitest";
import { changePlan, planOn, upcomingPlans, whyStartRefused, type PlanPeriod, type PlanWeekday } from "./plans.ts";

const plan = (from: string, weeklyPlan: PlanWeekday[], targetDays: PlanWeekday[] = [2, 3, 4]): PlanPeriod => ({
  from,
  weeklyPlan,
  targetDays,
});

const first = plan("2027-01-04", [1, 3, 5]);
const second = plan("2027-01-20", [2, 4]);
const plans = [first, second];

test("a plan lasts until the next one starts, and the first also covers earlier days", () => {
  expect(planOn(plans, "2027-01-01")).toBe(first);
  expect(planOn(plans, "2027-01-19")).toBe(first);
  expect(planOn(plans, "2027-01-20")).toBe(second);
  expect(planOn(plans, "2028-01-01")).toBe(second);
});

describe("the first day of tracking", () => {
  const today = "2027-02-10";

  test("can be today or later, but not a day that has passed", () => {
    expect(whyStartRefused("2027-02-09", today)).toMatch("today or later");
    expect(whyStartRefused("1927-02-10", today)).toMatch("today or later");
    expect(whyStartRefused("2027-02-10", today)).toBeUndefined();
    expect(whyStartRefused("2027-03-01", today)).toBeUndefined();
  });

  test("stays valid once it has passed, but can't move to another day that has", () => {
    expect(whyStartRefused("2027-01-04", today, "2027-01-04")).toBeUndefined();
    expect(whyStartRefused("2027-01-03", today, "2027-01-04")).toMatch("today or later");
    expect(whyStartRefused("2027-01-05", today, "2027-01-04")).toMatch("today or later");
    expect(whyStartRefused("2027-02-10", today, "2027-01-04")).toBeUndefined();
  });
});

describe("changing the plan", () => {
  test("adds the new one, and keeps the old ones", () => {
    const change = plan("2027-02-01", [1]);
    expect(changePlan(plans, change, "2027-02-01")).toEqual([...plans, change]);
  });

  test("can start later, and stays when something else changes before it", () => {
    const march = plan("2027-03-01", [1, 2, 3, 4], [1, 2, 3, 4]);
    const planned = changePlan(plans, march, "2027-02-01");
    expect(planned).toEqual([...plans, march]);
    const change = plan("2027-02-10", [1]);
    expect(changePlan(planned, change, "2027-02-10")).toEqual([...plans, change, march]);
  });

  test("can change only the target", () => {
    const change = plan("2027-02-01", [2, 4], [1, 2, 3, 4]);
    expect(changePlan(plans, change, "2027-02-01")).toEqual([...plans, change]);
  });

  test("twice for one day keeps only the second", () => {
    const change = plan("2027-01-20", [5]);
    expect(changePlan(plans, change, "2027-01-20")).toEqual([first, change]);
  });

  test("to what is already in use adds nothing, even when that undoes a change for that day", () => {
    expect(changePlan(plans, plan("2027-02-01", [2, 4]), "2027-02-01")).toEqual(plans);
    expect(changePlan(plans, plan("2027-01-20", [1, 3, 5]), "2027-01-20")).toEqual([first]);
  });

  test("on the day of setting up leaves the days before it alone", () => {
    expect(changePlan([first], second, "2027-01-20")).toEqual(plans);
  });

  test("before tracking starts isn't undone on the start date", () => {
    const change = plan("2026-12-28", [2]);
    expect(changePlan([first], change, "2026-12-28")).toEqual([change]);
    expect(changePlan([first], plan("2027-02-01", [2]), "2026-12-28")).toEqual([
      plan("2026-12-28", [1, 3, 5]),
      plan("2027-02-01", [2]),
    ]);
  });
});

test("changes that haven't started leave out today's, and the first plan", () => {
  expect(upcomingPlans(plans, "2027-01-19")).toEqual([second]);
  expect(upcomingPlans(plans, "2027-01-20")).toEqual([]);
  expect(upcomingPlans([first], "2026-12-28")).toEqual([]);
});
