import { applyD1Migrations, reset, type D1Migration } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import app from "./index.ts";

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

const setUp = () => send("PUT", "/api/settings", { weeklyPlan: [1, 3, 5], startDate: "2027-02-01" });
const setDay = (date: string, entry: string) => send("PUT", `/api/days/${date}`, { entry });
const savedDays = async () => (await db.prepare("SELECT date, entry FROM office_days ORDER BY date").all()).results;
const savedSettings = async () => (await db.prepare("SELECT * FROM settings").all()).results;
const stateOn = (body: any, date: string) => body.days.find((day: any) => day.date === date).state;

describe("before OnPace is set up", () => {
  test.each([
    ["GET", "/api/months/2027-02", undefined],
    ["PUT", "/api/days/2027-02-10", { entry: "confirmed" }],
    ["DELETE", "/api/days/2027-02-10", undefined],
  ])("%s %s asks for the settings", async (method, path, body) => {
    expect(await send(method, path, body)).toMatchObject({ status: 409, body: { code: "not-set-up" } });
    expect(await savedDays()).toEqual([]);
  });
});

describe("settings", () => {
  test("are saved, with the plan in order and without repeats", async () => {
    const settings = { weeklyPlan: [5, 1, 3, 1], startDate: "2027-02-01" };
    expect(await send("PUT", "/api/settings", settings)).toEqual({
      status: 200,
      body: { weeklyPlan: [1, 3, 5], startDate: "2027-02-01" },
    });
    expect(await savedSettings()).toEqual([{ id: 1, weekly_plan: "135", start_date: "2027-02-01" }]);
  });

  test("replace the old ones, and leave entries alone", async () => {
    await setUp();
    await setDay("2027-02-10", "confirmed");
    await send("PUT", "/api/settings", { weeklyPlan: [2], startDate: "2027-02-08" });

    expect(await savedSettings()).toEqual([{ id: 1, weekly_plan: "2", start_date: "2027-02-08" }]);
    const { body } = await send("GET", "/api/months/2027-02");
    expect(stateOn(body, "2027-02-10")).toBe("confirmed");
    expect(stateOn(body, "2027-02-16")).toBe("planned"); // A Tuesday, now in the plan
    expect(stateOn(body, "2027-02-17")).toBe("none"); // A Wednesday, no longer in it
  });

  test("allow an empty plan, for someone who adds every day by hand", async () => {
    await send("PUT", "/api/settings", { weeklyPlan: [], startDate: "2027-02-01" });
    expect((await send("GET", "/api/months/2027-02")).body).toMatchObject({ planned: 0, target: 12 });
  });

  test.each([
    ["a Saturday in the plan", { weeklyPlan: [1, 6], startDate: "2027-02-01" }, "weekly plan"],
    ["a Sunday in the plan", { weeklyPlan: [0], startDate: "2027-02-01" }, "weekly plan"],
    ["a plan written as text", { weeklyPlan: "135", startDate: "2027-02-01" }, "weekly plan"],
    ["weekdays written as text", { weeklyPlan: ["1"], startDate: "2027-02-01" }, "weekly plan"],
    ["no plan", { startDate: "2027-02-01" }, "weekly plan"],
    ["an impossible start date", { weeklyPlan: [1], startDate: "2027-02-30" }, "start date"],
    ["no start date", { weeklyPlan: [1] }, "start date"],
    ["something that isn't JSON", "hello", "weekly plan"],
    ["nothing", undefined, "weekly plan"],
  ])("refuse %s", async (_, body, message) => {
    const response = await send("PUT", "/api/settings", body);
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(message);
    expect(await savedSettings()).toEqual([]);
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

  test("uses only that month's entries", async () => {
    setNow("2027-03-10T17:00:00Z");
    for (const date of ["2027-01-31", "2027-02-01", "2027-02-28", "2027-03-01"]) await setDay(date, "confirmed");
    expect((await send("GET", "/api/months/2027-02")).body.done).toBe(2);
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

// The API checks first, so these only matter if it has a mistake or someone edits the data by hand.
describe("the database itself refuses", () => {
  const addDay = (date: string | null, entry: string | null) =>
    db.prepare("INSERT INTO office_days (date, entry) VALUES (?, ?)").bind(date, entry).run();
  const addSettings = (id: number, plan: string, start: string) =>
    db.prepare("INSERT INTO settings (id, weekly_plan, start_date) VALUES (?, ?, ?)").bind(id, plan, start).run();

  test("two rows for one date", async () => {
    await addDay("2027-02-10", "confirmed");
    await expect(addDay("2027-02-10", "skipped")).rejects.toThrow("UNIQUE");
  });

  test.each(["2027-02-30", "2027-2-1", "tomorrow", "now", "", "2027-02-10T12:00", null])("the date %s", async (date) => {
    await expect(addDay(date, "confirmed")).rejects.toThrow();
    if (date !== null) await expect(addSettings(1, "135", date)).rejects.toThrow();
  });

  test.each(["planned", "", null])("the entry %s", async (entry) => {
    await expect(addDay("2027-02-10", entry)).rejects.toThrow();
  });

  test.each(["06", "7", "1,3", "Mon"])("the plan %s", async (plan) => {
    await expect(addSettings(1, plan, "2027-02-01")).rejects.toThrow("CHECK");
  });

  test("a second row of settings", async () => {
    await addSettings(1, "135", "2027-02-01");
    await expect(addSettings(1, "24", "2027-02-01")).rejects.toThrow("UNIQUE");
    await expect(addSettings(2, "24", "2027-02-01")).rejects.toThrow("CHECK");
  });
});
