import type { Day, Month } from "../rules/dates.ts";
import type { Entry, MonthView, PlanWeekday } from "../rules/month.ts";

/** The only file that talks to the API. */

/** Something went wrong, with a message that can be shown to the owner. */
export class ApiError extends Error {
  readonly code: "not-set-up" | "signed-out" | "other";

  constructor(message: string, code: ApiError["code"] = "other") {
    super(message);
    this.code = code;
  }
}

export function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  console.error(error);
  return new ApiError("Something went wrong. Try again.");
}

export function loadMonth(month: Month, signal?: AbortSignal): Promise<MonthView> {
  return send("GET", `/api/months/${month}`, undefined, signal);
}

/** Saves what the owner said about a day, or removes it. Answers with the day's whole month. */
export function changeDay(date: Day, entry: Entry | "clear"): Promise<MonthView> {
  if (entry === "clear") return send("DELETE", `/api/days/${date}`);
  return send("PUT", `/api/days/${date}`, { entry });
}

export function saveSettings(settings: { weeklyPlan: PlanWeekday[]; startDate: Day }): Promise<unknown> {
  return send("PUT", "/api/settings", settings);
}

async function send<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  let answer: unknown;
  try {
    response = await fetch(path, {
      method,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        // Makes Cloudflare Access answer 401 when the sign-in has expired. Without it, the
        // request is sent to the login page, which looks the same as having no connection.
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    // Access answers with a web page rather than JSON, so an unreadable answer isn't an error yet.
    answer = await response.json().catch(() => undefined);
  } catch (error) {
    if (signal?.aborted) throw error;
    console.error(error);
    throw new ApiError("Couldn't reach OnPace. Check your connection and try again.");
  }

  if (response.status === 401) throw new ApiError("Your sign-in has expired.", "signed-out");
  if (response.ok && answer !== undefined) return answer as T;

  const { error, code } = (answer ?? {}) as { error?: string; code?: string };
  throw new ApiError(error ?? "Something went wrong. Try again.", code === "not-set-up" ? code : "other");
}
