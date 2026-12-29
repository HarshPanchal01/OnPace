import { cn } from "cn";
import { CalendarCheck, Scale, Settings, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export type Screen = "month" | "weight" | "settings";

const SCREENS: [Screen, name: string, LucideIcon][] = [
  ["month", "Month", CalendarCheck],
  ["weight", "Weight", Scale],
  ["settings", "Settings", Settings],
];

type Props = {
  screen: Screen;
  /** Marks the settings, where changes wait until they're saved. */
  unsaved: boolean;
  /** Only on a wide screen. A phone always has the bar. */
  hidden: boolean;
  onHide: (hidden: boolean) => void;
  onGo: (screen: Screen) => void;
};

/**
 * Moves between the screens. It stays in view at the bottom of a phone, near the thumb, and down the left of a
 * wide screen, where it can be hidden to give the page the full width.
 */
export function ScreenBar({ screen, unsaved, hidden, onHide, onGo }: Props) {
  return (
    <>
      {/* One button in one place for both, so that a second click undoes the first. Without the bar, it's beside the title. */}
      <Button
        variant="ghost"
        className={cn("top-6.5 left-4 z-20 hidden size-10 not-hover:aria-expanded:bg-transparent lg:inline-flex", hidden ? "absolute" : "fixed")}
        aria-label={hidden ? `Show the bar${unsaved ? ", with settings that aren't saved" : ""}` : "Hide the bar"}
        title={hidden ? "Show the bar" : "Hide the bar"}
        aria-expanded={!hidden}
        aria-controls="screen-bar"
        onClick={() => onHide(!hidden)}
      >
        <MenuIcon open={!hidden} />
        {hidden && unsaved && <UnsavedDot className="top-1 right-1" />}
      </Button>
      {/* The space at the bottom is for the phone's own bar. */}
      <nav
        id="screen-bar"
        aria-label="Screens"
        className={cn(
          "sticky bottom-0 z-10 order-last border-t bg-background pb-[env(safe-area-inset-bottom)] lg:top-0 lg:bottom-auto lg:order-none lg:h-dvh lg:w-18 lg:shrink-0 lg:border-t-0 lg:border-r lg:pb-0",
          // It slides off the left edge, and the page widens with it. Once it's out, the Tab key skips it.
          "lg:transition-[margin,visibility] lg:duration-250 lg:ease-in-out",
          hidden && "lg:invisible lg:-ml-18",
        )}
      >
        <ul className="mx-auto flex h-(--bar) max-w-md px-2 lg:h-auto lg:flex-col lg:gap-2 lg:px-1 lg:pt-20">
          {SCREENS.map(([name, label, Icon]) => {
            const here = name === screen;
            return (
              <li key={name} className="flex flex-1">
                <button
                  type="button"
                  aria-current={here ? "page" : undefined}
                  onClick={() => onGo(name)}
                  className={cn(
                    "group flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset lg:gap-1 lg:py-1.5",
                    here ? "text-foreground" : "text-muted-foreground lg:hover:text-foreground",
                  )}
                >
                  <span className={cn("relative rounded-full px-4 py-1", here ? "bg-primary text-primary-foreground" : "lg:group-hover:bg-muted")}>
                    <Icon className="size-5" />
                    {name === "settings" && unsaved && <UnsavedDot className="top-0 right-2" />}
                  </span>
                  <span>
                    {label}
                    {name === "settings" && unsaved && <span className="sr-only">, with changes that aren't saved</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** Three lines that turn into an X while the bar is open. */
function MenuIcon({ open }: { open: boolean }) {
  const line = "origin-center transition-[translate,rotate,opacity] duration-250 ease-in-out [transform-box:fill-box]";
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-5">
      <path d="M4 5h16" className={cn(line, open && "translate-y-[7px] rotate-45")} />
      <path d="M4 12h16" className={cn(line, open && "opacity-0")} />
      <path d="M4 19h16" className={cn(line, open && "-translate-y-[7px] -rotate-45")} />
    </svg>
  );
}

const UnsavedDot = ({ className }: { className: string }) => (
  <span className={cn("absolute size-2.5 rounded-full bg-warning ring-2 ring-background", className)} />
);

/** Whether the bar is hidden on this device. Like the theme, it's kept in the browser, because it's only about the screen. */
export function useBarHidden() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem("bar") === "hidden";
    } catch {
      return false;
    }
  });
  function hide(next: boolean) {
    setHidden(next);
    try {
      localStorage.setItem("bar", next ? "hidden" : "shown");
    } catch {
      // The browser doesn't allow storing anything, so the choice lasts until the page is closed.
    }
  }
  return [hidden, hide] as const;
}
