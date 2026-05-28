/**
 * Theme provider. Reads the sun_profile theme and exposes:
 *   - CSS variables on `:root` for hue, glow, and background gradient
 *   - a `theme` object for components that need to read it directly
 *   - `setTheme` for live updates during editing
 *
 * The whole UI re-skins instantly because everything that uses these is
 * driven by CSS variables.
 */
import {
  createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState,
} from "react";
import type { Theme } from "./types";

interface Ctx {
  theme: Theme;
  setTheme: (patch: Partial<Theme>) => void;
}

const DEFAULT: Theme = {
  hue: 280, glow: 60, material: "plasma",
  background: "nebula", font_mood: "editorial",
};

const ThemeCtx = createContext<Ctx | null>(null);

export function ThemeProvider({
  initial,
  children,
}: {
  initial?: Partial<Theme>;
  children: ReactNode;
}) {
  const [theme, setThemeState] = useState<Theme>({ ...DEFAULT, ...(initial ?? {}) });

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--hue", String(theme.hue));
    root.style.setProperty("--glow", String(theme.glow));
    root.style.setProperty("--c-primary", `hsl(${theme.hue} 90% 65%)`);
    root.style.setProperty("--c-primary-soft", `hsl(${theme.hue} 90% 70% / 0.18)`);
    root.style.setProperty("--c-primary-glow", `hsl(${theme.hue} 95% 60%)`);
    root.style.setProperty("--c-accent", `hsl(${(theme.hue + 60) % 360} 85% 65%)`);
    root.style.setProperty(
      "--c-accent-2",
      `hsl(${(theme.hue + 180) % 360} 80% 60%)`,
    );

    // Background style
    const bgMap: Record<Theme["background"], string> = {
      void: "radial-gradient(ellipse at center, #0b0d18 0%, #05060d 80%)",
      nebula:
        `radial-gradient(ellipse at top, hsl(${theme.hue} 80% 22% / 0.55), transparent 55%),` +
        `radial-gradient(ellipse at bottom right, hsl(${(theme.hue+60)%360} 80% 22% / 0.45), transparent 55%),` +
        `radial-gradient(ellipse at bottom left, hsl(${(theme.hue+180)%360} 80% 22% / 0.4), transparent 55%),` +
        `#06070f`,
      dusk:
        `linear-gradient(180deg, hsl(${theme.hue} 50% 12%) 0%, hsl(${(theme.hue+30)%360} 50% 6%) 100%)`,
      aurora:
        `radial-gradient(ellipse at top left, hsl(${theme.hue} 90% 30% / 0.6), transparent 60%),` +
        `radial-gradient(ellipse at bottom right, hsl(${(theme.hue+120)%360} 90% 30% / 0.6), transparent 60%),` +
        `#070912`,
    };
    root.style.setProperty("--app-bg", bgMap[theme.background]);
    root.dataset.material = theme.material;
    root.dataset.font = theme.font_mood;
  }, [theme]);

  const setTheme = useCallback((patch: Partial<Theme>) => {
    setThemeState((t) => ({ ...t, ...patch }));
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  const v = useContext(ThemeCtx);
  if (!v) throw new Error("ThemeProvider missing");
  return v;
}
