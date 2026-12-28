import { useEffect, useRef } from "react";

/** Marks the extra step in the browser's history that stands for something being open. */
const isExtraStep = () => history.state?.somethingOpen === true;

/**
 * Makes the phone's back button close what's open, instead of leaving the app.
 *
 * Opening adds one step to the browser's history, so that going back only undoes that step.
 * Closing in any other way takes the step out again.
 */
export function useBackToClose(open: boolean, close: () => void) {
  const latest = useRef({ open, close });
  // The browser goes back a moment after it's asked to, and something else can open before it has.
  const removing = useRef(false);

  useEffect(() => {
    latest.current = { open, close };
  });

  useEffect(() => {
    if (removing.current || open === isExtraStep()) return;
    if (open) {
      history.pushState({ somethingOpen: true }, "");
    } else {
      removing.current = true;
      history.back();
    }
  }, [open]);

  useEffect(() => {
    function onStep() {
      const { open, close } = latest.current;
      if (removing.current) {
        removing.current = false;
        if (open) history.pushState({ somethingOpen: true }, "");
      } else if (open && !isExtraStep()) {
        close();
      }
    }
    window.addEventListener("popstate", onStep);
    return () => window.removeEventListener("popstate", onStep);
  }, []);
}
