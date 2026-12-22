import type { Decorator, Preview } from "@storybook/react-vite";

import "katex/dist/katex.min.css";
import "../src/styles.css";
import "../src/chat/composer/styles.css";
import "../src/chat/content/styles.css";
import { OverlayLayer } from "../src/components/portal-context";
import { StorybookThemeSync } from "./StorybookThemeSync";
import { initializeStorybookThemeState, isResolvedTheme } from "./storybook-theme-state";

initializeStorybookThemeState();

function themeFromGlobals(globals: unknown) {
  if (!globals || typeof globals !== "object" || !("theme" in globals)) return null;
  return isResolvedTheme(globals.theme) ? globals.theme : null;
}

const withSystemTheme: Decorator = (Story, context) => {
  const themeParameters = context.parameters?.themes as { themeOverride?: unknown } | undefined;
  const themeOverride = isResolvedTheme(themeParameters?.themeOverride) ? themeParameters.themeOverride : null;
  const storyTheme = themeFromGlobals(context.storyGlobals);
  const userTheme = themeFromGlobals(context.userGlobals);
  return (
    <StorybookThemeSync
      themeOverride={themeOverride}
      storyTheme={storyTheme}
      userTheme={userTheme}
    >
      <OverlayLayer>
        <Story />
      </OverlayLayer>
    </StorybookThemeSync>
  );
};

const preview = {
  decorators: [withSystemTheme],
  parameters: {
    a11y: {
      test: "error",
    },
    backgrounds: {
      options: {
        light: { name: "Light", value: "#f8fafc" },
        dark: { name: "Dark", value: "#0f172a" },
      },
    },
    layout: "centered",
    viewport: {
      options: {
        mobile: { name: "Mobile", styles: { width: "390px", height: "844px" } },
        desktop: { name: "Desktop", styles: { width: "1280px", height: "900px" } },
      },
    },
  },
} satisfies Preview;

export default preview;
