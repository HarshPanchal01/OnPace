import { Hono, type Context } from "hono";
import { whyRefused } from "../rules/changes.ts";
import { isDay, isMonth, todayInToronto, type Month } from "../rules/dates.ts";
import { headline, summarizeMonth } from "../rules/month.ts";
import { checkEntry, checkSettings } from "./input.ts";
import { requireLogin } from "./login.ts";
import { deleteEntry, readEntries, readSettings, saveEntry, saveSettings, type Settings } from "./store.ts";

type App = { Bindings: Env };

const app = new Hono<App>();

// Keep this above every route, so that none can be reached without it.
app.use(requireLogin);

app.get("/api/hello", (c) => c.json({ message: "Hello from the OnPace API" }));

app.get("/api/months/:month", async (c) => {
  const month = c.req.param("month");
  if (!isMonth(month)) return c.json({ error: "The month must be a real month, written YYYY-MM" }, 400);

  const settings = await readSettings(c.env.DB);
  if (!settings) return notSetUp(c);
  return sendMonth(c, month, settings);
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

app.put("/api/settings", async (c) => {
  const settings = checkSettings(await readBody(c));
  if (!settings.ok) return c.json({ error: settings.error }, 400);

  await saveSettings(c.env.DB, settings.value);
  return c.json(settings.value);
});

app.notFound((c) => c.json({ error: "There is nothing at this address" }, 404));

app.onError((error, c) => {
  // Details go to the server log. The caller only learns that something failed.
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

const NOT_A_DATE = "The day must be a real date, written YYYY-MM-DD";

/**
 * Sends a month, worked out from what is stored. Changing a day sends it too, so that
 * the page shows what was really saved, with the new target and headline.
 */
async function sendMonth(c: Context<App>, month: Month, settings: Settings) {
  const today = todayInToronto(new Date());
  const summary = summarizeMonth({
    month,
    today,
    plan: settings.weeklyPlan,
    startDate: settings.startDate,
    entries: await readEntries(c.env.DB, month),
  });
  return c.json({ month, today, headline: headline(summary), ...summary });
}

/** The code lets the page tell this apart from other problems, and ask for the settings. */
function notSetUp(c: Context<App>) {
  return c.json({ error: "Choose a weekly plan and a start date first", code: "not-set-up" }, 409);
}

/** What a request sent, or undefined if it isn't JSON. The checks then refuse it. */
async function readBody(c: Context<App>): Promise<unknown> {
  return c.req.json().catch(() => undefined);
}

export default app;
