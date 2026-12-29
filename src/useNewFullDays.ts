import { useEffect, useState } from "react";
import type { Day, Month } from "../rules/dates.ts";

const NONE: ReadonlySet<Day> = new Set();

/** Long enough for the whole animation in index.css. */
const PLAYING_FOR = 1800;

/**
 * Finds the days that became full while their month was on screen, to celebrate each once. Opening the app or
 * another month doesn't count, because those days were full already. `fullDays` is undefined until everything is loaded.
 */
export function useNewFullDays(month: Month, fullDays: readonly Day[] | undefined, covered: boolean) {
  const key = fullDays?.join();
  const [last, setLast] = useState({ month, key });
  const [days, setDays] = useState(NONE);
  const [playing, setPlaying] = useState(false);

  // Compared while drawing, so that the new look never flashes by before its animation.
  if (last.month !== month || last.key !== key) {
    setLast({ month, key });
    const known = last.month === month && last.key !== undefined && fullDays;
    const before = last.key?.split(",") ?? [];
    setDays(known ? new Set(fullDays.filter((date) => days.has(date) || !before.includes(date))) : NONE);
  }
  // It waits for a panel to close, but one that opens later doesn't stop it.
  if (days.size > 0 && !covered && !playing) setPlaying(true);
  if (days.size === 0 && playing) setPlaying(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setDays(NONE), PLAYING_FOR);
    return () => clearTimeout(timer);
  }, [playing, days]);

  return { days, playing };
}
