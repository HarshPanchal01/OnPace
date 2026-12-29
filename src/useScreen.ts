import { useLayoutEffect, useRef, useState } from "react";
import { wideScreen } from "./Panel.tsx";
import type { Screen } from "./ScreenBar.tsx";

/**
 * Holds which screen is open, and how far down each one was scrolled. The positions are only in the page's
 * memory, so loading the page again starts every screen at the top.
 */
export function useScreen() {
  const [screen, setScreen] = useState<Screen>("month");
  /** The part above the bar, which scrolls on a phone. On a wide screen, the whole page does. */
  const part = useRef<HTMLDivElement>(null);
  const latest = useRef(screen);
  const positions = useRef<Partial<Record<Screen, number>>>({});
  /** Whether the screen is still too short for its position, because it's loading. */
  const waiting = useRef(false);

  const scroller = () => (wideScreen.matches ? document.documentElement : part.current!);

  /** Opens a screen. With `from`, only if that one is still open. */
  function showScreen(wanted: Screen, from = latest.current) {
    if (wanted === latest.current || from !== latest.current) return;
    if (!waiting.current) positions.current[latest.current] = scroller().scrollTop;
    latest.current = wanted;
    setScreen(wanted);
  }

  useLayoutEffect(() => {
    // Otherwise the browser also moves the page when going back, to where some other screen was.
    history.scrollRestoration = "manual";
  }, []);

  useLayoutEffect(() => {
    const box = scroller();
    const inside = part.current!;
    const wanted = positions.current[screen] ?? 0;
    const move = () => {
      box.scrollTop = wanted;
      waiting.current = box.scrollTop < Math.floor(wanted);
      if (!waiting.current) stop();
    };
    const content = new ResizeObserver(move);
    const stop = () => {
      waiting.current = false;
      content.disconnect();
      for (const event of TOUCHES) inside.removeEventListener(event, stop);
    };
    move();
    if (!waiting.current) return;
    // Tries again as the content arrives, unless the owner has started doing something.
    content.observe(inside.firstElementChild!);
    for (const event of TOUCHES) inside.addEventListener(event, stop, { passive: true });
    return stop;
  }, [screen]);

  return { screen, showScreen, part, scrollToTop: () => scroller().scrollTo(0, 0) };
}

const TOUCHES = ["pointerdown", "wheel", "keydown"] as const;
