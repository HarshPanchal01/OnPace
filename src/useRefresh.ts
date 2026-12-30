import { useEffect } from "react";
import { todayInToronto, type Day } from "../rules/dates.ts";

/** Whether the page still shows an earlier day as today, because it was left open past midnight. */
export const isNewDay = (shown: Day | undefined) => shown !== undefined && shown !== todayInToronto(new Date());

/**
 * Loads again when the page comes back into view, because a phone can show a page it opened days ago, or one that
 * the PC has changed since. A page that stays in view does it within a minute of midnight. `today` is the day it shows.
 */
export function useRefresh(today: Day | undefined, refresh: () => unknown) {
  useEffect(() => {
    const refreshIfSeen = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", refreshIfSeen);
    const timer = setInterval(() => {
      if (isNewDay(today)) refreshIfSeen();
    }, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfSeen);
      clearInterval(timer);
    };
  }, [today, refresh]);
}
