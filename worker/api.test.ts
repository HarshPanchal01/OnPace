import { applyD1Migrations, reset, type D1Migration } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import app from "./index.ts";
import { restoreBackup } from "./store.ts";

const db = env.DB;
const { TEST_MIGRATIONS } = env as unknown as { TEST_MIGRATIONS: D1Migration[] };

beforeEach(async () => {
  await applyD1Migrations(db, TEST_MIGRATIONS);
  // Noon in Toronto on Wednesday, February 10, 2027.
  setNow("2027-02-10T17:00:00Z");
});

afterEach(async () => {
  vi.useRealTimers();
  await reset();
});

const setNow = (time: string) => vi.useFakeTimers({ now: new Date(time), toFake: ["Date"] });

async function send(method: string, path: string, body?: unknown) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const response = await app.request(path, { method, body: text }, env);
  return { status: response.status, body: (await response.json()) as any };
}

/** Starts tracking on February 1, and then puts the clock back, because tracking can't start on a day that has passed. */
async function setUp() {
  const now = new Date().toISOString();
  setNow("2027-02-01T17:00:00Z");
  await send("PUT", "/api/settings", { weeklyPlan: [1, 3, 5], targetDays: [2, 3, 4], startDate: "2027-02-01" });
  setNow(now);
}
const setDay = (date: string, entry: string) => send("PUT", `/api/days/${date}`, { entry });
const savedDays = async () => (await db.prepare("SELECT date, entry FROM office_days ORDER BY date").all()).results;
const savedHabits = async () => (await db.prepare("SELECT date, habit FROM habit_days ORDER BY date, habit").all()).results;
const savedGoals = async () => (await db.prepare("SELECT habit, from_date, days FROM habit_goals ORDER BY from_date, habit").all()).results;
const savedWeights = async () => (await db.prepare("SELECT date, grams FROM weights ORDER BY date").all()).results;
const savedSettings = async () => (await db.prepare("SELECT * FROM settings").all()).results;
const savedPlans = async () => (await db.prepare("SELECT * FROM weekly_plans ORDER BY from_date").all()).results;
const stateOn = (body: any, date: string) => body.days.find((day: any) => day.date === date).state;

const emptyBackup = {
  app: "onpace",
  version: 1,
  downloadedOn: "2027-02-01",
  startDate: "2027-02-01",
  plans: [{ from: "2027-02-01", weeklyPlan: [], targetDays: [2] }],
  days: [],
};

describe("before OnPace is set up", () => {
  test.each([
    ["GET", "/api/months/2027-02", undefined],
    ["GET", "/api/settings", undefined],
    ["DELETE", "/api/settings/upcoming/2027-03-01", undefined],
    ["GET", "/api/days?from=2027-02-10&to=2027-02-12", undefined],
    ["PUT", "/api/days", { changes: [{ date: "2027-02-10", entry: "confirmed" }] }],
    ["PUT", "/api/days/2027-02-10", { entry: "confirmed" }],
    ["DELETE", "/api/days/2027-02-10", undefined],
    ["GET", "/api/habits", undefined],
    ["PUT", "/api/habits/reading/2027-02-10", undefined],
    ["DELETE", "/api/habits/reading/2027-02-10", undefined],
    ["PUT", "/api/habit-goals/reading", { days: 3 }],
    ["GET", "/api/weights", undefined],
    ["PUT", "/api/weights/2027-02-10", { grams: 80000 }],
    ["DELETE", "/api/weights/2027-02-10", undefined],
    ["PUT", "/api/weight-unit", { unit: "kg" }],
    ["PUT", "/api/weight-aim", { aim: "down" }],
    ["GET", "/api/backup", undefined],
    ["PUT", "/api/backup/downloaded", undefined],
    ["POST", "/api/backup/compare", emptyBackup],
  ])("%s %s asks for the settings", async (method, path, body) => {
    expect(await send(method, path, body)).toMatchObject({ status: 409, body: { code: "not-set-up" } });
    expect(await savedDays()).toEqual([]);
    expect(await savedHabits()).toEqual([]);
    expect(await savedGoals()).toEqual([]);
    expect(await savedWeights()).toEqual([]);
  });
});

describe("settings", () => {
  test("are saved, with the plan in order and without repeats", async () => {
    setNow("2027-02-01T17:00:00Z");
    const settings = { weeklyPlan: [5, 1, 3, 1], targetDays: [2, 3, 4], startDate: "2027-02-01" };
    expect(await send("PUT", "/api/settings", settings)).toEqual({
      status: 200,
      body: {
        weeklyPlan: [1, 3, 5],
        targetDays: [2, 3, 4],
        startDate: "2027-02-01",
        today: "2027-02-01",
        upcoming: [],
      },
    });
    expect(await savedSettings()).toEqual([{ id: 1, start_date: "2027-02-01", last_download: null, weight_unit: null, weight_aim: null }]);
    expect(await savedPlans()).toEqual([{ from_date: "2027-02-01", weekdays: "135", target_weekdays: "234" }]);
    expect((await send("GET", "/api/settings")).body).toMatchObject({ weeklyPlan: [1, 3, 5], targetDays: [2, 3, 4], startDate: "2027-02-01" });
  });

  test("replace the old ones, and leave entries alone", async () => {
    await setUp();
    await setDay("2027-02-10", "confirmed");
    await send("PUT", "/api/settings", { weeklyPlan: [2], targetDays: [2, 3, 4], startDate: "2027-02-15" });

    expect(await savedSettings()).toEqual([{ id: 1, start_date: "2027-02-15", last_download: null, weight_unit: null, weight_aim: null }]);
    const { body } = await send("GET", "/api/months/2027-02");
    expect(stateOn(body, "2027-02-10")).toBe("confirmed");
    expect(stateOn(body, "2027-02-16")).toBe("planned"); // A Tuesday, now in the plan
    expect(stateOn(body, "2027-02-17")).toBe("none"); // A Wednesday, no longer in it
  });

  test("a new plan starts today, and earlier days keep the plan they had", async () => {
    await setUp();
    const { body: before } = await send("GET", "/api/months/2027-02");
    await send("PUT", "/api/settings", { weeklyPlan: [2, 4], targetDays: [2, 3, 4], startDate: "2027-02-01" });

    expect(await savedPlans()).toEqual([
      { from_date: "2027-02-01", weekdays: "135", target_weekdays: "234" },
      { from_date: "2027-02-10", weekdays: "24", target_weekdays: "234" },
    ]);
    const { body: after } = await send("GET", "/api/months/2027-02");
    expect(before.questions).toEqual(["2027-02-01", "2027-02-03", "2027-02-05", "2027-02-08"]);
    expect(after.questions).toEqual(before.questions);
    expect(after.days.slice(0, 9)).toEqual(before.days.slice(0, 9));
    expect(stateOn(after, "2027-02-11")).toBe("planned"); // A Thursday, now in the plan
  });

  test("allow an empty plan, for someone who adds every day by hand", async () => {
    await send("PUT", "/api/settings", { weeklyPlan: [], targetDays: [2, 3, 4], startDate: "2027-02-10" });
    expect((await send("GET", "/api/months/2027-02")).body).toMatchObject({ planned: 0, target: 12 });
  });

  test("can't start tracking on a day that has passed", async () => {
    const start = (startDate: string) => send("PUT", "/api/settings", { weeklyPlan: [1], targetDays: [2], startDate });
    expect(await start("2027-02-09")).toMatchObject({ status: 400, body: { error: expect.stringContaining("today or later") } });
    expect(await savedSettings()).toEqual([]);
    expect(await savedPlans()).toEqual([]);
    expect((await start("2027-02-10")).status).toBe(200);
  });

  test("keep a start date that has passed since, but don't move it to another day that has", async () => {
    await setUp();
    const start = (startDate: string) => send("PUT", "/api/settings", { weeklyPlan: [2], targetDays: [2], startDate });
    expect((await start("2027-02-01")).status).toBe(200);
    const before = [await savedSettings(), await savedPlans()];
    for (const day of ["2027-01-31", "2027-02-02"]) expect((await start(day)).status).toBe(400);
    expect([await savedSettings(), await savedPlans()]).toEqual(before);
  });

  test.each([
    ["a Saturday in the plan", { weeklyPlan: [1, 6], targetDays: [2, 3, 4], startDate: "2027-02-01" }, "weekly plan"],
    ["a Sunday in the plan", { weeklyPlan: [0], targetDays: [2, 3, 4], startDate: "2027-02-01" }, "weekly plan"],
    ["a plan written as text", { weeklyPlan: "135", targetDays: [2, 3, 4], startDate: "2027-02-01" }, "weekly plan"],
    ["weekdays written as text", { weeklyPlan: ["1"], targetDays: [2, 3, 4], startDate: "2027-02-01" }, "weekly plan"],
    ["no plan", { startDate: "2027-02-01" }, "weekly plan"],
    ["an impossible start date", { weeklyPlan: [1], targetDays: [2, 3, 4], startDate: "2027-02-30" }, "start date"],
    ["no start date", { weeklyPlan: [1], targetDays: [2, 3, 4] }, "start date"],
    ["no target days", { weeklyPlan: [1], startDate: "2027-02-01" }, "target days"],
    ["a Saturday in the target", { weeklyPlan: [1], targetDays: [6], startDate: "2027-02-01" }, "target days"],
    ["an empty target", { weeklyPlan: [1], targetDays: [], startDate: "2027-02-01" }, "at least one day"],
    [
      "an impossible day to start",
      { weeklyPlan: [1], targetDays: [2], startDate: "2027-02-01", from: "2027-02-30" },
      "real date",
    ],
    ["something that isn't JSON", "hello", "weekly plan"],
    ["nothing", undefined, "weekly plan"],
  ])("refuse %s", async (_, body, message) => {
    const response = await send("PUT", "/api/settings", body);
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(message);
    expect(await savedSettings()).toEqual([]);
    expect(await savedPlans()).toEqual([]);
  });
});

describe("a change that starts later", () => {
  beforeEach(setUp);
  const change = (from: string, days: number[]) =>
    send("PUT", "/api/settings", { weeklyPlan: days, targetDays: days, startDate: "2027-02-01", from });
  const totals = async (month: string) => {
    const { target, planned } = (await send("GET", `/api/months/${month}`)).body;
    return { target, planned };
  };

  test("shows in the months after it, and nowhere before it", async () => {
    const february = await totals("2027-02");
    const { status, body } = await change("2027-03-01", [1, 2, 3, 4]);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      weeklyPlan: [1, 3, 5],
      targetDays: [2, 3, 4],
      upcoming: [{ from: "2027-03-01", weeklyPlan: [1, 2, 3, 4], targetDays: [1, 2, 3, 4] }],
    });
    expect(await totals("2027-02")).toEqual(february);
    expect(await totals("2027-03")).toEqual({ target: 19, planned: 19 });

    setNow("2027-03-01T17:00:00Z");
    expect((await send("GET", "/api/settings")).body).toMatchObject({ targetDays: [1, 2, 3, 4], upcoming: [] });
  });

  test("can be cancelled, which is safe to repeat", async () => {
    const before = await savedPlans();
    await change("2027-03-01", [1, 2, 3, 4]);
    for (const _ of ["first", "second"]) {
      const { status, body } = await send("DELETE", "/api/settings/upcoming/2027-03-01");
      expect(status).toBe(200);
      expect(body.upcoming).toEqual([]);
    }
    expect(await savedPlans()).toEqual(before);
  });

  test("can't start in the past, and can't be cancelled once it has started", async () => {
    const before = await savedPlans();
    expect((await change("2027-02-09", [1])).body.error).toMatch("today or later");
    expect((await send("DELETE", "/api/settings/upcoming/2027-02-01")).body.error).toMatch("already started");
    expect((await send("DELETE", "/api/settings/upcoming/2027-02-30")).status).toBe(400);
    expect(await savedPlans()).toEqual(before);

    await change("2027-02-10", [1]);
    expect((await send("DELETE", "/api/settings/upcoming/2027-02-10")).body.error).toMatch("already started");
    expect(await savedPlans()).toHaveLength(2);
  });
});

describe("late in the evening, when UTC is already on tomorrow", () => {
  beforeEach(async () => {
    await setUp();
    setNow("2027-02-11T03:30:00Z"); // 10:30 pm on February 10 in Toronto
  });

  test("today is still today in every answer", async () => {
    expect((await send("GET", "/api/months/2027-02")).body.today).toBe("2027-02-10");
    expect((await send("GET", "/api/settings")).body.today).toBe("2027-02-10");
    expect((await send("GET", "/api/weights")).body.today).toBe("2027-02-10");
    // A planned day only needs an answer once it's over.
    expect((await send("GET", "/api/days?from=2027-02-10&to=2027-02-10")).body.days).toEqual([{ date: "2027-02-10", state: "planned" }]);
    expect((await send("GET", "/api/backup")).body.downloadedOn).toBe("2027-02-10");
    expect((await send("PUT", "/api/backup/downloaded")).body).toMatchObject({ today: "2027-02-10", lastDownload: "2027-02-10" });
  });

  test("a change to the settings starts today", async () => {
    const settings = { weeklyPlan: [2], targetDays: [2], startDate: "2027-02-01" };
    expect((await send("PUT", "/api/settings", settings)).body.today).toBe("2027-02-10");
    expect((await savedPlans()).at(-1)).toMatchObject({ from_date: "2027-02-10" });

    // One that starts tomorrow hasn't started, so it can still be cancelled.
    await send("PUT", "/api/settings", { ...settings, weeklyPlan: [3], from: "2027-02-11" });
    expect(await send("DELETE", "/api/settings/upcoming/2027-02-11")).toMatchObject({ status: 200, body: { upcoming: [] } });
  });

  test("tomorrow can't be confirmed together with other days, or come from a backup", async () => {
    const changes = [{ date: "2027-02-11", entry: "confirmed" }];
    expect((await send("PUT", "/api/days", { changes })).body.error).toMatch("hasn't happened yet");
    const file = { ...emptyBackup, downloadedOn: "2027-02-11" };
    expect((await send("POST", "/api/backup/compare", file)).body.error).toMatch("download date");
    expect((await send("PUT", "/api/backup?replace=true", file)).body.error).toMatch("download date");
  });
});

describe("reading a month", () => {
  beforeEach(setUp);

  test("sends every day, the totals and the headline", async () => {
    const { status, body } = await send("GET", "/api/months/2027-02");
    expect(status).toBe(200);
    expect(body).toMatchObject({
      month: "2027-02",
      today: "2027-02-10",
      startDate: "2027-02-01",
      headline: "0 done, 7 planned, target 12: short by 5. 4 days need an answer",
      target: 12,
      done: 0,
      planned: 7,
      needAnswer: 4,
      result: { kind: "short", by: 5 },
    });
    expect(body.days).toHaveLength(28);
    expect(body.days[14]).toEqual({ date: "2027-02-15", state: "day-off", holiday: "Family Day" });
  });

  test("asks about unanswered days from every month", async () => {
    setNow("2027-03-03T17:00:00Z");
    for (const day of ["01", "03", "05", "08", "10", "12", "17", "19", "22", "24"]) await setDay(`2027-02-${day}`, "skipped");
    for (const month of ["2027-03", "2027-06"]) {
      const { body } = await send("GET", `/api/months/${month}`);
      expect(body.questions).toEqual(["2027-02-26", "2027-03-01"]);
    }
  });

  test("uses only that month's entries", async () => {
    setNow("2027-03-10T17:00:00Z");
    for (const date of ["2027-01-31", "2027-02-01", "2027-02-28", "2027-03-01"]) await setDay(date, "confirmed");
    expect((await send("GET", "/api/months/2027-02")).body.done).toBe(2);
  });

  test("sends the next step for the current month only", async () => {
    setNow("2027-02-01T17:00:00Z");
    expect((await send("GET", "/api/months/2027-02")).body.nextStep).toEqual({ kind: "plan", days: 1 });
    expect((await send("GET", "/api/months/2027-03")).body.nextStep).toBeUndefined();
  });

  test("sends the same streak and milestones with every month, from everything stored", async () => {
    const february = ["02", "03", "04", "09", "10", "11", "16", "17", "18", "23", "24", "25"].map((day) => `2027-02-${day}`);
    setNow("2027-02-28T17:00:00Z");
    await send("PUT", "/api/days", { changes: february.map((date) => ({ date, entry: "confirmed" })) });
    const reached = { officeDays: 10, months: 1 };
    for (const month of ["2027-02", "2027-06"]) {
      expect((await send("GET", `/api/months/${month}`)).body.rewards).toEqual({ streak: 1, milestones: reached });
    }

    // More than a year later, the questions no longer look back to February 2027, but the milestones do.
    setNow("2028-06-01T17:00:00Z");
    expect((await send("GET", "/api/months/2028-06")).body.rewards).toEqual({ streak: 0, milestones: reached });
  });

  test("a changed day's answer has the new milestones", async () => {
    setNow("2027-02-28T17:00:00Z");
    const days = ["01", "02", "03", "04", "05", "08", "09", "10", "11"].map((day) => `2027-02-${day}`);
    await send("PUT", "/api/days", { changes: days.map((date) => ({ date, entry: "confirmed" })) });
    expect((await setDay("2027-02-12", "confirmed")).body.rewards.milestones).toEqual({ officeDays: 10 });
    expect((await send("DELETE", "/api/days/2027-02-12")).body.rewards.milestones).toEqual({});
  });

  test.each(["2027-13", "2027-2", "february"])("refuses %s", async (month) => {
    const response = await send("GET", `/api/months/${month}`);
    expect(response).toMatchObject({ status: 400, body: { error: expect.stringContaining("real month") } });
  });
});

describe("changing a day", () => {
  beforeEach(setUp);

  test.each([
    ["2027-02-10", "confirmed", "confirmed"],
    ["2027-02-12", "skipped", "skipped"],
    ["2027-02-16", "added", "planned"],
    ["2027-02-17", "day-off", "day-off"],
  ])("%s %s is saved, and the answer shows it as %s", async (date, entry, state) => {
    const { status, body } = await setDay(date, entry);
    expect(status).toBe(200);
    expect(stateOn(body, date)).toBe(state);
    expect(await savedDays()).toEqual([{ date, entry }]);
  });

  test("a second entry replaces the first", async () => {
    await setDay("2027-02-10", "confirmed");
    const { body } = await setDay("2027-02-10", "day-off");
    expect(body).toMatchObject({ done: 0, target: 11 });
    expect(await savedDays()).toEqual([{ date: "2027-02-10", entry: "day-off" }]);
  });

  test("removing an entry goes back to the plan, and is safe to repeat", async () => {
    await setDay("2027-02-10", "confirmed");
    for (const _ of ["first", "second"]) {
      const { status, body } = await send("DELETE", "/api/days/2027-02-10");
      expect(status).toBe(200);
      expect(stateOn(body, "2027-02-10")).toBe("planned");
    }
    expect(await savedDays()).toEqual([]);
  });

  test("late in the evening, tomorrow can't be confirmed even though UTC is already there", async () => {
    setNow("2027-02-11T03:30:00Z"); // 10:30 pm on February 10 in Toronto
    expect((await setDay("2027-02-11", "confirmed")).status).toBe(400);
    expect((await setDay("2027-02-10", "confirmed")).status).toBe(200);
  });

  test.each([
    ["a day that hasn't happened", "2027-02-11", { entry: "confirmed" }, "hasn't happened yet"],
    ["planning before the start date", "2027-01-29", { entry: "added" }, "before tracking starts"],
    ["a weekend day off", "2027-02-13", { entry: "day-off" }, "Only weekdays"],
    ["an impossible date", "2027-02-30", { entry: "added" }, "real date"],
    ["an unknown entry", "2027-02-10", { entry: "vacation" }, "one of: added"],
    ["a calculated state", "2027-02-10", { entry: "planned" }, "one of: added"],
    ["no entry", "2027-02-10", {}, "one of: added"],
    ["something that isn't JSON", "2027-02-10", "{", "one of: added"],
  ])("refuses %s, and saves nothing", async (_, date, body, message) => {
    const response = await send("PUT", `/api/days/${date}`, body);
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(message);
    expect(await savedDays()).toEqual([]);
  });

  test("refuses to remove an impossible date", async () => {
    expect((await send("DELETE", "/api/days/2027-02-30")).status).toBe(400);
  });
});

describe("changing several days", () => {
  beforeEach(setUp);
  const setDays = (...changes: unknown[]) => send("PUT", "/api/days", { changes });

  test("saves, replaces and clears them together", async () => {
    await setDay("2027-02-03", "skipped");
    await setDay("2027-02-05", "confirmed");
    const { status, body } = await setDays(
      { date: "2027-02-01", entry: "confirmed" },
      { date: "2027-02-03", entry: "day-off" },
      { date: "2027-02-05", entry: "clear" },
    );
    expect({ status, body }).toEqual({ status: 200, body: { saved: 3 } });
    expect(await savedDays()).toEqual([
      { date: "2027-02-01", entry: "confirmed" },
      { date: "2027-02-03", entry: "day-off" },
    ]);
  });

  test("works for the most days allowed", async () => {
    const weekdays = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2027, 2, 1 + i)))
      .filter((date) => date.getUTCDay() % 6 !== 0)
      .map((date) => ({ date: date.toISOString().slice(0, 10), entry: "day-off" }));
    expect(await setDays(...weekdays.slice(0, 100))).toMatchObject({ status: 200, body: { saved: 100 } });
    expect(await savedDays()).toHaveLength(100);
    expect((await setDays(...weekdays.slice(0, 101))).status).toBe(400);
  });

  test.each([
    ["one can't be confirmed yet", [{ date: "2027-02-11", entry: "confirmed" }], "2027-02-11: You can't confirm"],
    ["one is a weekend day off", [{ date: "2027-02-13", entry: "day-off" }], "Only weekdays"],
    ["one is an impossible date", [{ date: "2027-02-30", entry: "skipped" }], "real date"],
    ["one has an unknown entry", [{ date: "2027-02-05", entry: "vacation" }], "one of: added"],
    ["one is sent twice", [{ date: "2027-02-01", entry: "skipped" }], "only once"],
    ["one isn't a change at all", [null], "real date"],
  ])("saves none if %s", async (_, bad, message) => {
    const response = await setDays({ date: "2027-02-01", entry: "confirmed" }, ...bad);
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(message);
    expect(await savedDays()).toEqual([]);
  });

  test.each([{}, { changes: [] }, { changes: "all" }, "hello"])("refuses %j", async (body) => {
    expect((await send("PUT", "/api/days", body)).status).toBe(400);
  });
});

describe("reading a range of days", () => {
  beforeEach(setUp);

  test("can cross into another month", async () => {
    await setDay("2027-03-01", "day-off");
    const { status, body } = await send("GET", "/api/days?from=2027-02-26&to=2027-03-02");
    expect(status).toBe(200);
    expect(body.days).toEqual([
      { date: "2027-02-26", state: "planned" },
      { date: "2027-02-27", state: "none" },
      { date: "2027-02-28", state: "none" },
      { date: "2027-03-01", state: "day-off", entry: "day-off" },
      { date: "2027-03-02", state: "none" },
    ]);
  });

  test.each([
    ["", "real date"],
    ["?from=2027-02-30&to=2027-03-02", "real date"],
    ["?from=2027-03-02&to=2027-03-01", "before the first day"],
    ["?from=2027-03-01&to=2028-03-01", "100 days or fewer"],
  ])("refuses %s", async (query, message) => {
    const response = await send("GET", `/api/days${query}`);
    expect(response).toMatchObject({ status: 400, body: { error: expect.stringContaining(message) } });
  });
});

describe("habits", () => {
  beforeEach(setUp);
  const log = (habit: string, date: string) => send("PUT", `/api/habits/${habit}/${date}`);
  const undo = (habit: string, date: string) => send("DELETE", `/api/habits/${habit}/${date}`);

  test("are saved, and the answer has the new totals", async () => {
    await log("reading", "2027-02-09");
    const { status, body } = await log("stretching", "2027-02-10");
    expect(status).toBe(200);
    expect(body).toEqual({
      today: "2027-02-10",
      habits: [
        { habit: "stretching", days: ["2027-02-10"], lastSeven: 1, thisWeek: 1, streak: 0 },
        { habit: "reading", days: ["2027-02-09"], lastSeven: 1, thisWeek: 1, streak: 0 },
        { habit: "gym", days: [], lastSeven: 0, thisWeek: 0, streak: 0 },
      ],
      goals: [],
    });
    expect((await send("GET", "/api/habits")).body).toEqual(body);
  });

  test("saving and undoing are safe to repeat, and leave the other habit alone", async () => {
    for (const habit of ["stretching", "reading", "reading"]) expect((await log(habit, "2027-02-10")).status).toBe(200);
    expect(await savedHabits()).toEqual([
      { date: "2027-02-10", habit: "reading" },
      { date: "2027-02-10", habit: "stretching" },
    ]);
    for (const _ of ["first", "second"]) expect((await undo("reading", "2027-02-10")).status).toBe(200);
    expect(await savedHabits()).toEqual([{ date: "2027-02-10", habit: "stretching" }]);
  });

  test("don't change the month, and the month doesn't change them", async () => {
    const { body: before } = await send("GET", "/api/months/2027-02");
    await log("stretching", "2027-02-10");
    expect((await send("GET", "/api/months/2027-02")).body).toEqual(before);
    await setDay("2027-02-10", "confirmed");
    await send("DELETE", "/api/days/2027-02-10");
    expect(await savedHabits()).toEqual([{ date: "2027-02-10", habit: "stretching" }]);
  });

  test("late in the evening, today is still today in Toronto", async () => {
    setNow("2027-02-11T03:30:00Z"); // 10:30 pm on February 10 in Toronto
    expect((await log("reading", "2027-02-11")).status).toBe(400);
    expect((await log("reading", "2027-02-10")).body.today).toBe("2027-02-10");
  });

  test("an old day is sent too, for its month in the calendar", async () => {
    const { body } = await log("reading", "2026-12-01");
    expect(body.habits[1]).toEqual({ habit: "reading", days: ["2026-12-01"], lastSeven: 0, thisWeek: 0, streak: 0 });
    expect(await savedHabits()).toEqual([{ date: "2026-12-01", habit: "reading" }]);
  });

  test.each([
    ["an unknown habit", "juggling/2027-02-10", "one of: stretching, reading"],
    ["an impossible date", "reading/2027-02-30", "real date"],
    ["a day that hasn't happened", "reading/2027-02-11", "hasn't happened yet"],
  ])("refuse %s", async (_, address, message) => {
    for (const method of ["PUT", "DELETE"]) {
      const response = await send(method, `/api/habits/${address}`);
      expect(response).toMatchObject({ status: 400, body: { error: expect.stringContaining(message) } });
    }
    expect(await savedHabits()).toEqual([]);
  });
});

describe("habit goals", () => {
  beforeEach(setUp);
  const setGoal = (habit: string, days: unknown) => send("PUT", `/api/habit-goals/${habit}`, { days });

  test("start this week, and the answer has the goal", async () => {
    await send("PUT", "/api/habits/reading/2027-02-08");
    const { status, body } = await setGoal("reading", 3);
    expect(status).toBe(200);
    expect(body.habits[1]).toMatchObject({ habit: "reading", goal: 3, thisWeek: 1, streak: 0 });
    expect(body.habits[0]).not.toHaveProperty("goal");
    expect(await savedGoals()).toEqual([{ habit: "reading", from_date: "2027-02-08", days: 3 }]);
  });

  test("changing one replaces this week's, and keeps the ones before", async () => {
    await setGoal("reading", 3);
    await setGoal("reading", 4);
    setNow("2027-02-22T03:30:00Z"); // Still Sunday, February 21 in Toronto
    await setGoal("reading", 5);
    expect(await savedGoals()).toEqual([
      { habit: "reading", from_date: "2027-02-08", days: 4 },
      { habit: "reading", from_date: "2027-02-15", days: 5 },
    ]);
  });

  test("the streak uses days from before the recent weeks", async () => {
    await setGoal("reading", 1);
    for (const date of ["2027-02-08", "2027-02-09"]) await send("PUT", `/api/habits/reading/${date}`);
    setNow("2027-04-14T17:00:00Z");
    for (let week = 0; week < 8; week++) {
      await send("PUT", `/api/habits/reading/${new Date(Date.UTC(2027, 1, 15 + 7 * week)).toISOString().slice(0, 10)}`);
    }
    expect((await send("GET", "/api/habits")).body.habits[1]).toMatchObject({ streak: 9, milestone: 10 });
  });

  test("every goal is sent, for the full days of earlier weeks", async () => {
    await setGoal("reading", 5);
    await setGoal("gym", 3);
    setNow("2027-02-17T17:00:00Z");
    const { body } = await setGoal("gym", 4);
    expect(body.goals).toHaveLength(3);
    expect(body.goals).toContainEqual({ habit: "reading", from: "2027-02-08", days: 5 });
    expect(body.goals.filter(({ habit }: { habit: string }) => habit === "gym")).toEqual([
      { habit: "gym", from: "2027-02-08", days: 3 },
      { habit: "gym", from: "2027-02-15", days: 4 },
    ]);
  });

  test("can be every day, and 0 removes one", async () => {
    expect((await setGoal("reading", 7)).body.habits[1].goal).toBe(7);
    expect((await setGoal("reading", 0)).body.habits[1]).not.toHaveProperty("goal");
  });

  test.each([8, -1, 2.5, "3", null, undefined])("refuse %j days", async (days) => {
    expect(await setGoal("reading", days)).toMatchObject({ status: 400, body: { error: expect.stringContaining("1 to 7") } });
    expect(await savedGoals()).toEqual([]);
  });

  test("refuse an unknown habit", async () => {
    expect((await setGoal("juggling", 3)).status).toBe(400);
  });
});

describe("weights", () => {
  beforeEach(setUp);
  const weigh = (date: string, grams: unknown) => send("PUT", `/api/weights/${date}`, { grams });

  test("are saved, and the answer has the trend", async () => {
    await weigh("2027-02-10", 81_000);
    expect(await weigh("2027-02-09", 80_000)).toEqual({
      status: 200,
      body: {
        today: "2027-02-10",
        points: [
          { date: "2027-02-09", grams: 80_000, trend: 80_000 },
          { date: "2027-02-10", grams: 81_000, trend: 80_100 },
        ],
      },
    });
    expect((await send("GET", "/api/weights")).body.points).toHaveLength(2);
  });

  test("a second one replaces the first, and removing it is safe to repeat", async () => {
    await weigh("2027-02-10", 81_000);
    await weigh("2027-02-10", 80_500);
    expect(await savedWeights()).toEqual([{ date: "2027-02-10", grams: 80_500 }]);
    for (let time = 0; time < 2; time++) {
      expect(await send("DELETE", "/api/weights/2027-02-10")).toMatchObject({ status: 200, body: { points: [] } });
    }
    expect(await savedWeights()).toEqual([]);
  });

  test("can be from before tracking started, because that's a fact", async () => {
    expect((await weigh("2024-05-01", 80_000)).status).toBe(200);
  });

  test("late in the evening, tomorrow is refused even though UTC is already there", async () => {
    setNow("2027-02-11T03:30:00Z");
    expect(await weigh("2027-02-11", 80_000)).toMatchObject({ status: 400, body: { error: expect.stringContaining("hasn't happened") } });
    expect((await weigh("2027-02-10", 80_000)).status).toBe(200);
  });

  test.each([
    ["an impossible date", "2027-02-30", 80_000, "real date"],
    ["one that's too light", "2027-02-10", 7_240, "from 20 to 400 kg"],
    ["one that's too heavy", "2027-02-10", 724_000, "from 20 to 400 kg"],
    ["part of a gram", "2027-02-10", 80_000.5, "whole number"],
    ["text", "2027-02-10", "80000", "whole number"],
    ["nothing", "2027-02-10", undefined, "whole number"],
  ])("refuse %s", async (_, date, grams, message) => {
    expect(await weigh(date, grams)).toMatchObject({ status: 400, body: { error: expect.stringContaining(message) } });
    expect(await savedWeights()).toEqual([]);
  });

  test("refuse to remove an impossible date", async () => {
    expect((await send("DELETE", "/api/weights/2027-02-30")).status).toBe(400);
  });

  test("the unit is remembered, and changing it leaves the weights and settings alone", async () => {
    await weigh("2027-02-10", 80_000);
    const settings = (await send("GET", "/api/settings")).body;
    for (const unit of ["kg", "lb"]) {
      expect(await send("PUT", "/api/weight-unit", { unit })).toMatchObject({ status: 200, body: { unit, points: [{ grams: 80_000 }] } });
    }
    expect((await send("GET", "/api/settings")).body).toEqual(settings);
    await setUp(); // Saving the settings doesn't forget it
    expect((await send("GET", "/api/weights")).body).toMatchObject({ unit: "lb", points: [{ grams: 80_000 }] });
  });

  test.each(["stone", "", null, undefined])("refuse the unit %j", async (unit) => {
    expect((await send("PUT", "/api/weight-unit", { unit })).status).toBe(400);
    expect((await send("GET", "/api/weights")).body).not.toHaveProperty("unit");
  });

  test("the aim is remembered, and changing it leaves the weights and settings alone", async () => {
    await weigh("2027-02-10", 80_000);
    const settings = (await send("GET", "/api/settings")).body;
    for (const aim of ["steady", "up", "down"]) {
      expect(await send("PUT", "/api/weight-aim", { aim })).toMatchObject({ status: 200, body: { aim, points: [{ grams: 80_000 }] } });
    }
    expect((await send("GET", "/api/settings")).body).toEqual(settings);
    await setUp(); // Saving the settings doesn't forget it
    expect((await send("PUT", "/api/weight-unit", { unit: "kg" })).body).toMatchObject({ unit: "kg", aim: "down" });
    expect((await send("GET", "/api/weights")).body).toMatchObject({ unit: "kg", aim: "down" });
  });

  test.each(["sideways", "", null, undefined])("refuse the aim %j", async (aim) => {
    expect((await send("PUT", "/api/weight-aim", { aim })).status).toBe(400);
    expect((await send("GET", "/api/weights")).body).not.toHaveProperty("aim");
  });

  test("come with an answer from the gym days once there's an aim", async () => {
    // The five whole weeks before February 8, with the gym on Mondays and Wednesdays.
    const mondays = ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01"];
    for (const [week, monday] of mondays.entries()) {
      await weigh(monday, 82_000 - 500 * week);
      await send("PUT", `/api/habits/gym/${monday}`);
      await send("PUT", `/api/habits/gym/${monday.slice(0, 8)}${String(Number(monday.slice(8)) + 2).padStart(2, "0")}`);
    }
    const { body: before } = await send("GET", "/api/weights");
    expect(before).not.toHaveProperty("answer");

    const { body } = await send("PUT", "/api/weight-aim", { aim: "down" });
    expect(body.answer).toMatchObject({ kind: "yes", weeks: 5, gymDays: 10, weeksKept: 5, from: { trend: 82_000 }, to: { date: "2027-02-01" } });
    expect((await send("GET", "/api/weights")).body).toEqual(body);
    expect((await send("PUT", "/api/weight-aim", { aim: "up" })).body.answer.kind).toBe("not-yet");
    // A goal of three days a week starts this week, so the weeks before it are still judged without one.
    await send("PUT", "/api/habit-goals/gym", { days: 3 });
    expect((await send("GET", "/api/weights")).body.answer).toMatchObject({ kind: "not-yet", weeksKept: 5 });
  });
});

describe("a backup", () => {
  const backup = {
    app: "onpace",
    version: 6,
    downloadedOn: "2027-02-10",
    startDate: "2027-02-01",
    plans: [
      { from: "2027-02-01", weeklyPlan: [1, 3, 5], targetDays: [2, 3, 4] },
      { from: "2027-03-01", weeklyPlan: [], targetDays: [1] },
    ],
    days: [
      { date: "2027-02-01", entry: "confirmed" },
      { date: "2027-02-04", entry: "added" },
      { date: "2027-02-08", entry: "skipped" },
      { date: "2027-02-12", entry: "day-off" },
    ],
    habitDays: [
      { date: "2027-02-08", habit: "gym" },
      { date: "2027-02-08", habit: "reading" },
      { date: "2027-02-08", habit: "stretching" },
    ],
    habitGoals: [
      { habit: "stretching", from: "2027-02-01", days: 5 },
      { habit: "gym", from: "2027-02-08", days: 3 },
      { habit: "reading", from: "2027-02-08", days: 0 },
    ],
    weights: [
      { date: "2024-05-01", grams: 82_000 },
      { date: "2027-02-08", grams: 80_500 },
    ],
    weightUnit: "lb",
    weightAim: "down",
  };
  const everything = async () => [await savedSettings(), await savedPlans(), await savedDays(), await savedHabits(), await savedGoals(), await savedWeights()];
  const restore = (body: unknown) => send("PUT", "/api/backup", body);
  const emptyDatabase = async () => {
    await reset();
    await applyD1Migrations(db, TEST_MIGRATIONS);
  };

  test("holds everything, and restores all of it into an empty copy", async () => {
    await setUp();
    await send("PUT", "/api/settings", { weeklyPlan: [], targetDays: [1], startDate: "2027-02-01", from: "2027-03-01" });
    await setDay("2027-02-01", "confirmed");
    await setDay("2027-02-04", "added");
    await setDay("2027-02-08", "skipped");
    await setDay("2027-02-12", "day-off");
    await send("PUT", "/api/habits/stretching/2027-02-08");
    await send("PUT", "/api/habits/reading/2027-02-08");
    await send("PUT", "/api/habits/gym/2027-02-08");
    setNow("2027-02-03T17:00:00Z");
    await send("PUT", "/api/habit-goals/stretching", { days: 5 });
    setNow("2027-02-10T17:00:00Z");
    await send("PUT", "/api/habit-goals/reading", { days: 0 });
    await send("PUT", "/api/habit-goals/gym", { days: 3 });
    for (const { date, grams } of backup.weights) await send("PUT", `/api/weights/${date}`, { grams });
    await send("PUT", "/api/weight-unit", { unit: "lb" });
    await send("PUT", "/api/weight-aim", { aim: "down" });
    const { body: habits } = await send("GET", "/api/habits");
    const { body: weights } = await send("GET", "/api/weights");
    const { body: file } = await send("GET", "/api/backup");
    expect(file).toEqual(backup);
    await send("PUT", "/api/backup/downloaded");
    const before = await everything();
    const { body: month } = await send("GET", "/api/months/2027-02");

    await emptyDatabase();
    expect(await restore(file)).toEqual({ status: 200, body: { restored: 4 } });
    expect(await everything()).toEqual(before);
    expect((await send("GET", "/api/months/2027-02")).body).toEqual(month);
    expect((await send("GET", "/api/habits")).body).toEqual(habits);
    expect((await send("GET", "/api/weights")).body).toEqual(weights);
  });

  // If a new table or column is ever left out of the backup, this list is the reminder.
  test("covers every table and column there is", async () => {
    const { results } = await db
      .prepare(
        `SELECT t.name || '.' || c.name AS name FROM sqlite_schema t, pragma_table_info(t.name) c
         WHERE t.type = 'table' AND t.name NOT LIKE 'sqlite%' AND t.name NOT LIKE '_cf%' AND t.name NOT LIKE 'd1_%'
         ORDER BY 1`,
      )
      .all<{ name: string }>();
    expect(results.map(({ name }) => name)).toEqual([
      "habit_days.date",
      "habit_days.habit",
      "habit_goals.days",
      "habit_goals.from_date",
      "habit_goals.habit",
      "office_days.date",
      "office_days.entry",
      "settings.id",
      "settings.last_download",
      "settings.start_date",
      "settings.weight_aim",
      "settings.weight_unit",
      "weekly_plans.from_date",
      "weekly_plans.target_weekdays",
      "weekly_plans.weekdays",
      "weights.date",
      "weights.grams",
    ]);
  });

  test("from before there were habits still restores", async () => {
    const { habitDays: _days, habitGoals: _goals, weights: _weights, weightUnit: _unit, weightAim: _aim, ...file } = { ...backup, version: 1 };
    expect((await restore(file)).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toEqual({ ...file, version: 6, habitDays: [], habitGoals: [], weights: [] });
  });

  test("from before habits had goals still restores", async () => {
    const { habitGoals: _goals, weights: _weights, weightUnit: _unit, weightAim: _aim, ...file } = { ...backup, version: 2 };
    expect((await restore(file)).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toEqual({ ...file, version: 6, habitGoals: [], weights: [] });
  });

  test("from before there were weights still restores", async () => {
    const { weights: _weights, weightUnit: _unit, weightAim: _aim, ...file } = { ...backup, version: 3 };
    expect((await restore(file)).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toEqual({ ...file, version: 6, weights: [] });
  });

  test("from before the gym was a habit still restores", async () => {
    const habitDays = backup.habitDays.filter(({ habit }) => habit !== "gym");
    const habitGoals = backup.habitGoals.filter(({ habit }) => habit !== "gym");
    const { weightAim: _, ...file } = { ...backup, habitDays, habitGoals };
    expect((await restore({ ...file, version: 4 })).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toEqual(file);
  });

  test("from before the weight had an aim still restores", async () => {
    const { weightAim: _, ...file } = backup;
    expect((await restore({ ...file, version: 5 })).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toEqual(file);
  });

  test("without a unit for weights still restores", async () => {
    const { weightUnit: _, ...file } = backup;
    expect((await restore(file)).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toEqual(file);
  });

  test("works for many years of days", async () => {
    const days = Array.from({ length: 5000 }, (_, index) => ({
      date: new Date(Date.UTC(2013, 0, 1 + index)).toISOString().slice(0, 10),
      entry: "confirmed",
    }));
    const habitDays = days.flatMap(({ date }) => ["reading", "stretching"].map((habit) => ({ date, habit })));
    const weights = days.map(({ date }, index) => ({ date, grams: 80_000 + (index % 900) }));
    expect((await restore({ ...backup, days, habitDays, weights })).status).toBe(200);
    expect((await send("GET", "/api/backup")).body).toMatchObject({ days, habitDays, weights });
  });

  test("with a goal that starts today still restores", async () => {
    setNow("2027-02-15T17:00:00Z"); // A Monday
    const habitGoals = [{ habit: "reading", from: "2027-02-15", days: 3 }];
    expect((await restore({ ...backup, habitGoals })).status).toBe(200);
  });

  test("keeps a day that was planned before the start date was moved", async () => {
    const days = [{ date: "2027-01-20", entry: "added" }];
    expect((await restore({ ...backup, days })).status).toBe(200);
    expect(await savedDays()).toEqual(days);
  });

  describe("over data that is already there", () => {
    beforeEach(async () => {
      await setUp();
      await setDay("2027-02-03", "confirmed");
      await send("PUT", "/api/habits/reading/2027-02-03");
      await send("PUT", "/api/habit-goals/reading", { days: 3 });
      await send("PUT", "/api/weights/2027-02-03", { grams: 79_000 });
    });
    const replace = (body: unknown) => send("PUT", "/api/backup?replace=true", body);

    test("is compared with it first, which changes nothing", async () => {
      const before = await everything();
      expect(await send("POST", "/api/backup/compare", { ...backup, downloadedOn: "2027-02-09", startDate: "2027-01-04" })).toEqual({
        status: 200,
        body: {
          file: { downloadedOn: "2027-02-09", startDate: "2027-01-04", days: 4, habitDays: 3, weights: 2 },
          now: { downloadedOn: "2027-02-10", startDate: "2027-02-01", days: 1, habitDays: 1, weights: 1 },
        },
      });
      expect(await send("POST", "/api/backup/compare", { ...backup, plans: [] })).toMatchObject({ status: 400 });
      expect(await everything()).toEqual(before);
    });

    test("replaces all of it when asked to", async () => {
      expect(await replace(backup)).toEqual({ status: 200, body: { restored: 4 } });
      expect((await send("GET", "/api/backup")).body).toEqual(backup); // February 3 is gone
      expect((await send("GET", "/api/settings")).body).toMatchObject({ lastDownload: "2027-02-10" });
    });

    test("leaves it alone if the file is damaged", async () => {
      const before = await everything();
      expect((await replace({ ...backup, days: [{ date: "2027-02-30", entry: "confirmed" }] })).status).toBe(400);
      expect(await everything()).toEqual(before);
    });

    test("brings it back if storing the file fails partway", async () => {
      const before = await everything();
      const days = [{ date: "2027-02-04", entry: "nonsense" as "added" }];
      await expect(restoreBackup(db, { ...backup, days } as any, { replace: true })).rejects.toThrow("CHECK");
      expect(await everything()).toEqual(before);
    });
  });

  test("never replaces data unless asked to", async () => {
    await setUp();
    await setDay("2027-02-03", "confirmed");
    const before = await everything();
    expect(await restore(backup)).toMatchObject({ status: 409, body: { error: expect.stringContaining("already has data") } });
    expect(await everything()).toEqual(before);
  });

  test("is stored completely or not at all", async () => {
    // A day left over in the database makes the last step fail.
    await db.prepare("INSERT INTO office_days (date, entry) VALUES ('2027-02-12', 'skipped')").run();
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await restore(backup)).status).toBe(500);
    expect(await everything()).toEqual([[], [], [{ date: "2027-02-12", entry: "skipped" }], [], [], []]);
  });

  const plan = { from: "2027-02-01", weeklyPlan: [1], targetDays: [2] };
  test.each([
    ["another app's file", { hello: "there" }, "isn't a file downloaded from OnPace"],
    ["something that isn't JSON", "hello", "isn't a file downloaded from OnPace"],
    ["a newer version", { ...backup, version: 7 }, "newer version"],
    ["no version", { ...backup, version: undefined }, "version is missing"],
    ["an impossible start date", { ...backup, startDate: "2027-02-30" }, "start date"],
    ["a download date in the future", { ...backup, downloadedOn: "2027-02-11" }, "download date"],
    ["an impossible download date", { ...backup, downloadedOn: "2026-02-30" }, "download date"],
    ["a download date that isn't text", { ...backup, downloadedOn: 20270210 }, "download date"],
    ["no plans", { ...backup, plans: [] }, "no weekly plan"],
    ["a plan from an impossible day", { ...backup, plans: [{ ...plan, from: "2027-02-30" }] }, "real date"],
    ["a plan from something that isn't text", { ...backup, plans: [{ ...plan, from: 20270201 }] }, "real date"],
    ["a weekend in a plan", { ...backup, plans: [{ ...plan, weeklyPlan: [6] }] }, "wrong weekdays"],
    ["a plan without target days", { ...backup, plans: [{ ...plan, targetDays: [] }] }, "wrong weekdays"],
    ["two plans from one day", { ...backup, plans: [plan, plan] }, "same day"],
    ["no list of days", { ...backup, days: undefined }, "list of days is missing"],
    ["an impossible day", { ...backup, days: [{ date: "2027-02-30", entry: "confirmed" }] }, "real date"],
    ["an unknown entry", { ...backup, days: [{ date: "2027-02-01", entry: "clear" }] }, "unknown entry"],
    ["a day confirmed too early", { ...backup, days: [{ date: "2027-02-11", entry: "confirmed" }] }, "hasn't happened"],
    ["a weekend day off", { ...backup, days: [{ date: "2027-02-06", entry: "day-off" }] }, "Only weekdays"],
    ["a day twice", { ...backup, days: [backup.days[0], backup.days[0]] }, "same day twice"],
    ["no list of habits", { ...backup, habitDays: undefined }, "list of habits is missing"],
    ["a habit on an impossible day", { ...backup, habitDays: [{ date: "2027-02-30", habit: "reading" }] }, "real date"],
    ["an unknown habit", { ...backup, habitDays: [{ date: "2027-02-01", habit: "juggling" }] }, "unknown habit"],
    ["a habit logged too early", { ...backup, habitDays: [{ date: "2027-02-11", habit: "reading" }] }, "hasn't happened"],
    ["a habit twice on one day", { ...backup, habitDays: [backup.habitDays[0], backup.habitDays[0]] }, "same habit twice"],
    ["an unknown aim", { ...backup, weightAim: "sideways" }, "aim for the weight"],
    ["no list of goals", { ...backup, habitGoals: undefined }, "list of goals is missing"],
    ["a goal of 8 days", { ...backup, habitGoals: [{ habit: "reading", from: "2027-02-01", days: 8 }] }, "goals is unknown"],
    ["a goal from a Tuesday", { ...backup, habitGoals: [{ habit: "reading", from: "2027-02-02", days: 3 }] }, "on a Monday"],
    ["a goal from next week", { ...backup, habitGoals: [{ habit: "reading", from: "2027-02-15", days: 3 }] }, "on a Monday"],
    ["a goal from an impossible day", { ...backup, habitGoals: [{ habit: "reading", from: "2027-02-30", days: 3 }] }, "on a Monday"],
    ["a goal from something that isn't text", { ...backup, habitGoals: [{ habit: "reading", from: 20270201, days: 3 }] }, "on a Monday"],
    ["two goals in one week", { ...backup, habitGoals: [backup.habitGoals[0], backup.habitGoals[0]] }, "same week"],
    ["no list of weights", { ...backup, weights: undefined }, "list of weights is missing"],
    ["a weight on an impossible day", { ...backup, weights: [{ date: "2027-02-30", grams: 80_000 }] }, "real date"],
    ["a weight that isn't a number", { ...backup, weights: [{ date: "2027-02-01", grams: "80000" }] }, "whole number of grams"],
    ["a weight nobody has", { ...backup, weights: [{ date: "2027-02-01", grams: 80 }] }, "from 20 to 400 kg"],
    ["a weight from tomorrow", { ...backup, weights: [{ date: "2027-02-11", grams: 80_000 }] }, "hasn't happened"],
    ["two weights on one day", { ...backup, weights: [backup.weights[0], backup.weights[0]] }, "two weights on one day"],
    ["an unknown unit", { ...backup, weightUnit: "stone" }, "unit for weights"],
  ])("refuses %s", async (_, body, message) => {
    expect(await restore(body)).toMatchObject({ status: 400, body: { error: expect.stringContaining(message) } });
    expect(await everything()).toEqual([[], [], [], [], [], []]);
  });

  test("is asked for a month after the last one, and changing the settings doesn't forget it", async () => {
    await setUp();
    const due = async () => (await send("GET", "/api/months/2027-02")).body.backupDue;
    expect(await due()).toBe(false);
    setNow("2027-03-10T17:00:00Z");
    expect(await due()).toBe(true);

    expect((await send("PUT", "/api/backup/downloaded")).body).toMatchObject({ lastDownload: "2027-03-10" });
    expect(await due()).toBe(false);
    await setUp();
    expect((await send("GET", "/api/settings")).body).toMatchObject({ lastDownload: "2027-03-10" });
  });
});

test("the migrations keep the plan and target already in use, from the start date", async () => {
  await reset();
  await applyD1Migrations(db, TEST_MIGRATIONS.slice(0, 1));
  await db.prepare("INSERT INTO settings (id, weekly_plan, start_date) VALUES (1, '135', '2027-02-01')").run();
  await db.prepare("INSERT INTO office_days (date, entry) VALUES ('2027-02-03', 'confirmed')").run();

  await applyD1Migrations(db, TEST_MIGRATIONS);
  expect((await send("GET", "/api/settings")).body).toMatchObject({ weeklyPlan: [1, 3, 5], targetDays: [2, 3, 4], startDate: "2027-02-01" });
  expect(await savedPlans()).toEqual([{ from_date: "2027-02-01", weekdays: "135", target_weekdays: "234" }]);
  expect(await savedDays()).toEqual([{ date: "2027-02-03", entry: "confirmed" }]);
});

test("the migration for the gym keeps every habit and goal already logged", async () => {
  await reset();
  await applyD1Migrations(db, TEST_MIGRATIONS.slice(0, 7));
  await db.prepare("INSERT INTO habit_days (date, habit) VALUES ('2027-02-03', 'reading'), ('2027-02-03', 'stretching'), ('2027-02-04', 'reading')").run();
  await db.prepare("INSERT INTO habit_goals (habit, from_date, days) VALUES ('reading', '2027-02-01', 0), ('stretching', '2027-02-08', 7)").run();
  const before = [await savedHabits(), await savedGoals()];
  await expect(db.prepare("INSERT INTO habit_days (date, habit) VALUES ('2027-02-03', 'gym')").run()).rejects.toThrow("CHECK");

  await applyD1Migrations(db, TEST_MIGRATIONS);
  expect([await savedHabits(), await savedGoals()]).toEqual(before);
  await setUp();
  expect((await send("PUT", "/api/habits/gym/2027-02-03")).body.habits.at(-1)).toMatchObject({ habit: "gym", days: ["2027-02-03"] });
});

// The API checks first, so these only matter if it has a mistake or someone edits the data by hand.
describe("the database itself refuses", () => {
  const addDay = (date: string | null, entry: string | null) =>
    db.prepare("INSERT INTO office_days (date, entry) VALUES (?, ?)").bind(date, entry).run();
  const addHabit = (date: string | null, habit: string | null) =>
    db.prepare("INSERT INTO habit_days (date, habit) VALUES (?, ?)").bind(date, habit).run();
  const addWeight = (date: string | null, grams: number | string | null) =>
    db.prepare("INSERT INTO weights (date, grams) VALUES (?, ?)").bind(date, grams).run();
  const addSettings = (id: number, start: string) =>
    db.prepare("INSERT INTO settings (id, start_date) VALUES (?, ?)").bind(id, start).run();
  const addPlan = (from: string, weekdays: string, target = "234") =>
    db
      .prepare("INSERT INTO weekly_plans (from_date, weekdays, target_weekdays) VALUES (?, ?, ?)")
      .bind(from, weekdays, target)
      .run();

  test("two rows for one date", async () => {
    await addDay("2027-02-10", "confirmed");
    await expect(addDay("2027-02-10", "skipped")).rejects.toThrow("UNIQUE");
  });

  test.each(["2027-02-30", "2027-2-1", "tomorrow", "now", "", "2027-02-10T12:00", null])("the date %s", async (date) => {
    await expect(addDay(date, "confirmed")).rejects.toThrow();
    await expect(addHabit(date, "reading")).rejects.toThrow();
    await expect(addWeight(date, 80_000)).rejects.toThrow();
    if (date === null) return;
    await expect(addSettings(1, date)).rejects.toThrow();
    await expect(addPlan(date, "135")).rejects.toThrow();
  });

  test.each(["planned", "", null])("the entry %s", async (entry) => {
    await expect(addDay("2027-02-10", entry)).rejects.toThrow();
  });

  test.each(["juggling", "", null])("the habit %s", async (habit) => {
    await expect(addHabit("2027-02-10", habit)).rejects.toThrow();
  });

  test.each([
    ["on a Tuesday", "reading", "2027-02-09", 3],
    ["on an impossible date", "reading", "2027-02-30", 3],
    ["of 8 days", "reading", "2027-02-08", 8],
    ["of -1 days", "reading", "2027-02-08", -1],
    ["for an unknown habit", "juggling", "2027-02-08", 3],
  ])("a goal %s", async (_, habit, from, days) => {
    const add = db.prepare("INSERT INTO habit_goals (habit, from_date, days) VALUES (?, ?, ?)").bind(habit, from, days);
    await expect(add.run()).rejects.toThrow("CHECK");
  });

  test.each([19_999, 400_001, 80_000.5, "heavy", null])("the weight %s", async (grams) => {
    await expect(addWeight("2027-02-10", grams)).rejects.toThrow();
  });

  test("two weights on one day", async () => {
    await addWeight("2027-02-10", 80_000);
    await expect(addWeight("2027-02-10", 80_000)).rejects.toThrow("UNIQUE");
  });

  test("an unknown unit", async () => {
    await addSettings(1, "2027-02-01");
    await expect(db.prepare("UPDATE settings SET weight_unit = 'stone'").run()).rejects.toThrow("CHECK");
  });

  test("an unknown aim", async () => {
    await addSettings(1, "2027-02-01");
    await expect(db.prepare("UPDATE settings SET weight_aim = 'sideways'").run()).rejects.toThrow("CHECK");
  });

  test("one habit twice on one day", async () => {
    await addHabit("2027-02-10", "reading");
    await addHabit("2027-02-10", "stretching");
    await expect(addHabit("2027-02-10", "reading")).rejects.toThrow("UNIQUE");
  });

  test.each(["06", "7", "1,3", "Mon"])("the plan %s", async (plan) => {
    await expect(addPlan("2027-02-01", plan)).rejects.toThrow("CHECK");
    await expect(addPlan("2027-02-01", "135", plan)).rejects.toThrow("CHECK");
  });

  test("a plan with no target days", async () => {
    await expect(addPlan("2027-02-01", "135", "")).rejects.toThrow("CHECK");
  });

  test("two plans that start on one day", async () => {
    await addPlan("2027-02-01", "135");
    await expect(addPlan("2027-02-01", "24")).rejects.toThrow("UNIQUE");
  });

  test("an impossible download date", async () => {
    await addSettings(1, "2027-02-01");
    const download = (date: string) => db.prepare("UPDATE settings SET last_download = ?").bind(date).run();
    await expect(download("2027-02-30")).rejects.toThrow("CHECK");
  });

  test("a second row of settings", async () => {
    await addSettings(1, "2027-02-01");
    await expect(addSettings(1, "2027-02-02")).rejects.toThrow("UNIQUE");
    await expect(addSettings(2, "2027-02-01")).rejects.toThrow("CHECK");
  });
});
