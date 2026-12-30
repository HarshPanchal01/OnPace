import { Hono, type Context } from "hono";
import {
  BACKUP_VERSION,
  backupDue,
  summarizeBackup,
  type Backup,
  type BackupComparison,
} from "../rules/backup.ts";
import { whyRangeRefused, whyRefused } from "../rules/changes.ts";
import { daysBetween, isDay, isMonth, mondayOf, todayInToronto, type Day, type Month } from "../rules/dates.ts";
import { HABITS, summarizeHabits, whyHabitRefused, type HabitsView } from "../rules/habits.ts";
import {
  describeDays,
  headline,
  summarizeMonth,
  unansweredDays,
  type MonthDay,
  type MonthView,
} from "../rules/month.ts";
import { changePlan, planOn, upcomingPlans, whyStartRefused, type SettingsView } from "../rules/plans.ts";
import { nextStep, rewardsSoFar } from "../rules/progress.ts";
import { summarizeRoutine, type WeightPageView } from "../rules/routine.ts";
import { summarizeWeights, whyWeightRefused } from "../rules/weight.ts";
import {
  checkAim,
  checkBackup,
  checkChanges,
  checkEntry,
  checkGoalDays,
  checkGrams,
  checkSettings,
  checkUnit,
  findHabit,
} from "./input.ts";
import { logRequests } from "./log.ts";
import { requireLogin } from "./login.ts";
import {
  deleteEntry,
  deleteHabitDay,
  deleteWeight,
  readAllEntries,
  readEntries,
  readHabits,
  readSettings,
  readWeights,
  restoreBackup,
  saveChanges,
  saveEntry,
  saveHabitDay,
  saveHabitGoal,
  saveLastDownload,
  saveSettings,
  saveWeight,
  saveWeightAim,
  saveWeightUnit,
  type Settings,
} from "./store.ts";

type App = { Bindings: Env };

const app = new Hono<App>();

app.use(logRequests);
// Keep this above every route, so that none can be reached without it.
app.use(requireLogin);

app.get("/api/months/:month", async (c) => {
  const month = c.req.param("month");
  if (!isMonth(month)) return c.json({ error: "The month must be a real month, written YYYY-MM" }, 400);

  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  return sendMonth(c, month, settings);
});

/** The days in a range, so that the page can show what a change to all of them would do. */
app.get("/api/days", async (c) => {
  const { from = "", to = "" } = c.req.query();
  if (!isDay(from) || !isDay(to)) return c.json({ error: NOT_A_DATE }, 400);
  const refusal = whyRangeRefused(from, to);
  if (refusal) return c.json({ error: refusal }, 400);

  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  const facts = { ...settings, today: todayInToronto(new Date()), entries: await readEntries(c.env.DB, from, to) };
  return c.json<{ days: MonthDay[] }>({ days: describeDays(daysBetween(from, to), facts) });
});

/** Saves changes to several days together. If one is refused, none are saved. */
app.put("/api/days", async (c) => {
  const changes = checkChanges(await readBody(c));
  if (!changes.ok) return c.json({ error: changes.error }, 400);

  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  const limits = { today: todayInToronto(new Date()), startDate: settings.startDate };
  for (const { date, entry } of changes.value) {
    const refusal = entry === "clear" ? undefined : whyRefused(entry, date, limits);
    if (refusal) return c.json({ error: `${date}: ${refusal}` }, 400);
  }

  await saveChanges(c.env.DB, changes.value);
  return c.json({ saved: changes.value.length });
});

app.put("/api/days/:date", async (c) => {
  const date = c.req.param("date");
  if (!isDay(date)) return c.json({ error: NOT_A_DATE }, 400);
  const entry = checkEntry(await readBody(c));
  if (!entry.ok) return c.json({ error: entry.error }, 400);

  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  const refusal = whyRefused(entry.value, date, {
    today: todayInToronto(new Date()),
    startDate: settings.startDate,
  });
  if (refusal) return c.json({ error: refusal }, 400);

  await saveEntry(c.env.DB, date, entry.value);
  return sendMonth(c, date.slice(0, 7), settings);
});

app.delete("/api/days/:date", async (c) => {
  const date = c.req.param("date");
  if (!isDay(date)) return c.json({ error: NOT_A_DATE }, 400);

  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  await deleteEntry(c.env.DB, date);
  return sendMonth(c, date.slice(0, 7), settings);
});

/** The habits are the same whichever month is on screen, so they have their own address. */
app.get("/api/habits", async (c) => {
  if (!(await readSettings(c.env.DB))) return notSetUp(c);
  return sendHabits(c);
});

// Both changes are safe to repeat, and both answer with what is stored now.
app.on(["PUT", "DELETE"], "/api/habits/:habit/:date", async (c) => {
  const habit = findHabit(c.req.param("habit"));
  if (!habit) return c.json({ error: UNKNOWN_HABIT }, 400);
  const date = c.req.param("date");
  if (!isDay(date)) return c.json({ error: NOT_A_DATE }, 400);
  const refusal = whyHabitRefused(date, todayInToronto(new Date()));
  if (refusal) return c.json({ error: refusal }, 400);
  // A backup is only possible once the settings exist, so nothing else is stored before them.
  if (!(await readSettings(c.env.DB))) return notSetUp(c);

  await (c.req.method === "PUT" ? saveHabitDay : deleteHabitDay)(c.env.DB, { date, habit });
  return sendHabits(c);
});

/** Changes how many days a week a habit should be done, from this week on. Earlier weeks keep the goal they had. */
app.put("/api/habit-goals/:habit", async (c) => {
  const habit = findHabit(c.req.param("habit"));
  if (!habit) return c.json({ error: UNKNOWN_HABIT }, 400);
  const days = checkGoalDays(await readBody(c));
  if (!days.ok) return c.json({ error: days.error }, 400);
  if (!(await readSettings(c.env.DB))) return notSetUp(c);

  await saveHabitGoal(c.env.DB, { habit, from: mondayOf(todayInToronto(new Date())), days: days.value });
  return sendHabits(c);
});

/** The weights have their own address too, because only their own page shows them. */
app.get("/api/weights", async (c) => {
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  return sendWeights(c, settings);
});

// These changes are safe to repeat, and each answers with what is stored now.
app.put("/api/weights/:date", async (c) => {
  const date = c.req.param("date");
  if (!isDay(date)) return c.json({ error: NOT_A_DATE }, 400);
  const grams = checkGrams(await readBody(c));
  if (!grams.ok) return c.json({ error: grams.error }, 400);
  const weight = { date, grams: grams.value };
  const refusal = whyWeightRefused(weight, todayInToronto(new Date()));
  if (refusal) return c.json({ error: refusal }, 400);
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);

  await saveWeight(c.env.DB, weight);
  return sendWeights(c, settings);
});

app.delete("/api/weights/:date", async (c) => {
  const date = c.req.param("date");
  if (!isDay(date)) return c.json({ error: NOT_A_DATE }, 400);
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);

  await deleteWeight(c.env.DB, date);
  return sendWeights(c, settings);
});

/** Changes the unit weights are typed and shown in. The weights themselves stay as they are. */
app.put("/api/weight-unit", async (c) => {
  const unit = checkUnit(await readBody(c));
  if (!unit.ok) return c.json({ error: unit.error }, 400);
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);

  await saveWeightUnit(c.env.DB, unit.value);
  return sendWeights(c, { ...settings, weightUnit: unit.value });
});

/** Changes which way the weight should go, which decides what counts as working. */
app.put("/api/weight-aim", async (c) => {
  const aim = checkAim(await readBody(c));
  if (!aim.ok) return c.json({ error: aim.error }, 400);
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);

  await saveWeightAim(c.env.DB, aim.value);
  return sendWeights(c, { ...settings, weightAim: aim.value });
});

app.get("/api/settings", async (c) => {
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  return c.json(viewSettings(settings, todayInToronto(new Date())));
});

app.put("/api/settings", async (c) => {
  const input = checkSettings(await readBody(c));
  if (!input.ok) return c.json({ error: input.error }, 400);

  const today = todayInToronto(new Date());
  const { weeklyPlan, targetDays, startDate, from = today } = input.value;
  const current = await readSettings(c.env.DB);
  if (current && from < today) return c.json({ error: "A change can start today or later, not in the past" }, 400);
  const refusal = whyStartRefused(startDate, today, current?.startDate);
  if (refusal) return c.json({ error: refusal }, 400);

  const plans = current
    ? changePlan(current.plans, { from, weeklyPlan, targetDays }, today)
    : [{ from: startDate, weeklyPlan, targetDays }];
  const settings = { ...current, plans, startDate };
  await saveSettings(c.env.DB, settings);
  return c.json(viewSettings(settings, today));
});

/** Cancels a change to the plan and target that hasn't started. */
app.delete("/api/settings/upcoming/:from", async (c) => {
  const from = c.req.param("from");
  if (!isDay(from)) return c.json({ error: NOT_A_DATE }, 400);
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  const today = todayInToronto(new Date());
  if (from <= today) return c.json({ error: "This change has already started" }, 400);

  const cancelled = upcomingPlans(settings.plans, today).find((plan) => plan.from === from);
  const left = { ...settings, plans: settings.plans.filter((plan) => plan !== cancelled) };
  if (cancelled) await saveSettings(c.env.DB, left);
  return c.json(viewSettings(left, today));
});

/** Everything that is stored, for the owner to keep as a file. */
app.get("/api/backup", async (c) => {
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  return c.json(await makeBackup(c.env.DB, settings));
});

/** Checks a file and compares it with what is stored, so that the owner can decide. Saves nothing. */
app.post("/api/backup/compare", async (c) => {
  const file = checkBackup(await readBody(c), todayInToronto(new Date()));
  if (!file.ok) return c.json({ error: file.error }, 400);
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  return c.json<BackupComparison>({
    file: summarizeBackup(file.value),
    now: summarizeBackup(await makeBackup(c.env.DB, settings)),
  });
});

/** The page calls this once it has the whole file, so that a failed download isn't counted. */
app.put("/api/backup/downloaded", async (c) => {
  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  const today = todayInToronto(new Date());
  await saveLastDownload(c.env.DB, today);
  return c.json(viewSettings({ ...settings, lastDownload: today }, today));
});

/** Restores a file. Data that is already there is only replaced if the request says so. */
app.put("/api/backup", async (c) => {
  const replace = c.req.query("replace") === "true";
  if (!replace && (await readSettings(c.env.DB))) {
    return c.json({ error: "This copy already has data, so nothing was restored" }, 409);
  }
  const backup = checkBackup(await readBody(c), todayInToronto(new Date()));
  if (!backup.ok) return c.json({ error: backup.error }, 400);
  await restoreBackup(c.env.DB, backup.value, { replace });
  return c.json({ restored: backup.value.days.length });
});

app.notFound((c) => c.json({ error: "There is nothing at this address" }, 404));

app.onError((error, c) => {
  // Details go to the server log. The caller only learns that something failed.
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

const UNKNOWN_HABIT = `The habit must be one of: ${HABITS.join(", ")}`;
const NOT_A_DATE = "The day must be a real date, written YYYY-MM-DD";

/**
 * Sends a month, worked out from what is stored. Changing a day sends it too, so that
 * the page shows what was really saved, with the new target and headline.
 */
async function sendMonth(c: Context<App>, month: Month, settings: Settings) {
  const today = todayInToronto(new Date());
  const { startDate, lastDownload } = settings;
  // The streak and the milestones look back to the beginning, so one read covers everything.
  const facts = { ...settings, today, entries: await readAllEntries(c.env.DB) };
  const summary = summarizeMonth({ ...facts, month });
  return c.json<MonthView>({
    month,
    today,
    startDate,
    headline: headline(summary),
    questions: unansweredDays(facts),
    nextStep: nextStep(summary, month, facts),
    rewards: rewardsSoFar(facts),
    backupDue: backupDue({ today, startDate, lastDownload }),
    ...summary,
  });
}

async function sendHabits(c: Context<App>) {
  const { habitDays, habitGoals } = await readHabits(c.env.DB);
  return c.json<HabitsView>(summarizeHabits(habitDays, habitGoals, todayInToronto(new Date())));
}

/** Reads the gym days too, because the answer says whether they and the weight go together. */
async function sendWeights(c: Context<App>, { weightUnit, weightAim }: Settings) {
  const today = todayInToronto(new Date());
  const [weights, habits] = await Promise.all([readWeights(c.env.DB), readHabits(c.env.DB)]);
  const view = summarizeWeights(weights, weightUnit, today);
  return c.json<WeightPageView>({ ...view, ...summarizeRoutine({ points: view.points, ...habits, aim: weightAim, today }) });
}

async function makeBackup(db: D1Database, { startDate, plans, weightUnit, weightAim }: Settings): Promise<Backup> {
  const [entries, habits, weights] = await Promise.all([readAllEntries(db), readHabits(db), readWeights(db)]);
  return {
    app: "onpace",
    version: BACKUP_VERSION,
    downloadedOn: todayInToronto(new Date()),
    startDate,
    plans,
    days: Array.from(entries, ([date, entry]) => ({ date, entry })),
    ...habits,
    weights,
    weightUnit,
    weightAim,
  };
}

function viewSettings({ plans, startDate, lastDownload }: Settings, today: Day): SettingsView {
  const { weeklyPlan = [], targetDays = [] } = planOn(plans, today) ?? {};
  return { today, startDate, weeklyPlan, targetDays, upcoming: upcomingPlans(plans, today), lastDownload };
}

/** The code lets the page tell this apart from other problems, and ask for the settings. */
function notSetUp(c: Context<App>) {
  return c.json({ error: "Choose the target days, a weekly plan and a start date first", code: "not-set-up" }, 409);
}

/** What a request sent, or undefined if it isn't JSON. The checks then refuse it. */
async function readBody(c: Context<App>): Promise<unknown> {
  return c.req.json().catch(() => undefined);
}

export default app;
