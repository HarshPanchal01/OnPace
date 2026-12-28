import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

declare global {
  interface Window {
    /** In index.html, because the theme has to be known before this code has loaded. */
    applyTheme: (choice?: string | null) => void;
  }
}

const THEMES = [
  ["device", "Automatic"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;

/** Chooses light or dark for this device. It's kept in the browser, not with the office days. */
export function ThemeChoice() {
  const [theme, setTheme] = useState(readTheme);

  function choose(choice: string) {
    setTheme(choice);
    window.applyTheme(choice);
    try {
      localStorage.setItem("theme", choice);
    } catch {
      // The browser doesn't allow storing anything, so the choice lasts until the page is closed.
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 id="theme" className="font-medium lg:text-lg lg:font-semibold">
        Appearance
      </h2>
      <p className="text-sm text-muted-foreground">Automatic follows your device. This only changes the device you're on.</p>
      <ToggleGroup
        value={[theme]}
        // Tapping the chosen one again sends an empty list, and one of them must stay chosen.
        onValueChange={([choice]) => choice && choose(choice)}
        aria-labelledby="theme"
        className="w-full"
      >
        {THEMES.map(([value, name]) => (
          <ToggleGroupItem
            key={value}
            value={value}
            variant="outline"
            className="h-11 flex-1 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground lg:h-10 lg:aria-pressed:hover:bg-primary/85"
          >
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </section>
  );
}

function readTheme(): string {
  try {
    return localStorage.getItem("theme") ?? "device";
  } catch {
    return "device";
  }
}
