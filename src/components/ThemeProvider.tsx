"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import {
  getActiveCelebration,
  isSeasonalThemesEnabled,
  SEASONAL_THEMES_STORAGE_KEY,
  type ScheduledCelebration,
} from "@/utils/celebrations";

type Theme = "dark" | "light";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  seasonalThemesEnabled: boolean;
  setSeasonalThemesEnabled: (enabled: boolean) => void;
  activeCelebration: ScheduledCelebration | null;
};

const initialState: ThemeProviderState = {
  theme: "light",
  setTheme: () => null,
  seasonalThemesEnabled: true,
  setSeasonalThemesEnabled: () => null,
  activeCelebration: null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "vite-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return (window.localStorage.getItem(storageKey) as Theme) || defaultTheme;
    } catch {
      return defaultTheme;
    }
  });
  const [seasonalThemesEnabled, setSeasonalThemesEnabledState] = useState<boolean>(() =>
    isSeasonalThemesEnabled()
  );
  const [activeCelebration, setActiveCelebration] = useState<ScheduledCelebration | null>(() =>
    getActiveCelebration()
  );

  // Re-evaluate active celebration when returning to the tab or every hour (handles midnight rollovers)
  useEffect(() => {
    const syncCelebration = () => {
      const next = getActiveCelebration();
      setActiveCelebration((prev) => (prev?.id === next?.id ? prev : next));
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncCelebration();
      }
    };

    const interval = window.setInterval(syncCelebration, 1000 * 60 * 60);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Apply light/dark class
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme]);

  // Apply subtle seasonal celebration theme attribute
  useEffect(() => {
    const root = window.document.documentElement;
    if (seasonalThemesEnabled && activeCelebration) {
      root.setAttribute("data-celebration", activeCelebration.themeKey);
    } else {
      root.removeAttribute("data-celebration");
    }
  }, [seasonalThemesEnabled, activeCelebration]);

  const setSeasonalThemesEnabled = useCallback((enabled: boolean) => {
    try {
      window.localStorage.setItem(SEASONAL_THEMES_STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage failures
    }
    setSeasonalThemesEnabledState(enabled);
  }, []);

  const handleSetTheme = useCallback(
    (nextTheme: Theme) => {
      try {
        window.localStorage.setItem(storageKey, nextTheme);
      } catch {
        // ignore storage failures on restricted mobile browsers
      }
      setTheme(nextTheme);
    },
    [storageKey]
  );

  const value = useMemo(
    () => ({
      theme,
      setTheme: handleSetTheme,
      seasonalThemesEnabled,
      setSeasonalThemesEnabled,
      activeCelebration,
    }),
    [theme, handleSetTheme, seasonalThemesEnabled, setSeasonalThemesEnabled, activeCelebration]
  );

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");

  return context;
};