import { type ReactNode, useEffect, useInsertionEffect, useState } from "react";

import type { ResolvedThemeMode } from "../src/components/theme-context";
import { resolveSystemTheme, subscribeSystemTheme } from "../src/components/theme-system";
import {
  initializeStorybookThemeState,
  readStoredStorybookTheme,
  writeStoredStorybookTheme,
} from "./storybook-theme-state";

export function StorybookThemeSync({
  themeOverride,
  storyTheme,
  userTheme,
  children,
}: {
  themeOverride: ResolvedThemeMode | null;
  storyTheme: ResolvedThemeMode | null;
  userTheme: ResolvedThemeMode | null;
  children: ReactNode;
}) {
  const [systemTheme, setSystemTheme] = useState<ResolvedThemeMode>(resolveSystemTheme);
  const storedTheme = userTheme ?? readStoredStorybookTheme();
  const defaultTheme = storedTheme ?? systemTheme;
  const activeTheme = themeOverride ?? storyTheme ?? defaultTheme;

  useEffect(() => subscribeSystemTheme(setSystemTheme), []);

  useEffect(() => {
    if (userTheme !== null) {
      writeStoredStorybookTheme(userTheme);
    }
    initializeStorybookThemeState(defaultTheme);
  }, [defaultTheme, userTheme]);

  // Before any layout effect: a story that measures on mount must not compute styles in the previous theme, or its colors fade in.
  useInsertionEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", activeTheme === "dark");
    root.style.colorScheme = activeTheme;
  }, [activeTheme]);

  return children;
}
