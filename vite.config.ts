import "./scripts/test-scratch.mjs";
import tailwindcss from "@tailwindcss/vite";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";
import type { BrowserConfigOptions } from "vitest/node";
import { screencastFrameCount, startScreencast, stopScreencast } from "./tests/support/screencast-commands";

const root = fileURLToPath(new URL(".", import.meta.url));
const testExcludes = [
  ...configDefaults.exclude,
  ".scratch/**",
  ".venv/**",
  "coverage/**",
  "dist/**",
  "storybook-static/**",
];
// Vitest assigns browser instance names in place, so each project owns fresh options.
function createBrowserOptions(): BrowserConfigOptions {
  return {
    enabled: true,
    headless: true,
    provider: playwright(),
    screenshotDirectory: fileURLToPath(new URL(".scratch/playwright", import.meta.url)),
    instances: [{ browser: "chromium" }],
  };
}

export default defineConfig({
  root,
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "external-katex-fonts",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/katex.min.css")) return;
        // Library mode otherwise inlines fonts, which breaks self-only font CSP.
        return code.replace(/url\(([^)]+)\)/g, "url($1?no-inline)");
      },
    },
  ],
  build: {
    // Keep Vite 7's browser floor when upgrading the build pipeline.
    target: ["chrome107", "edge107", "firefox104", "safari16"],
    emptyOutDir: false,
    cssCodeSplit: true,
    lib: {
      entry: {
        index: fileURLToPath(new URL("src/index.ts", import.meta.url)),
        chat: fileURLToPath(new URL("src/chat.ts", import.meta.url)),
        charts: fileURLToPath(new URL("src/charts.tsx", import.meta.url)),
        "data-table": fileURLToPath(new URL("src/data-table.tsx", import.meta.url)),
      },
      formats: ["es"],
    },
    rollupOptions: {
      output: {
        assetFileNames: (asset) =>
          asset.names.includes("index.css")
            ? "styles.css"
            : asset.names.includes("chat.css")
              ? "chat.css"
              : "assets/[name]-[hash][extname]",
      },
      external: [
        // Chat imports per-icon subpaths; a bare name would inline them.
        /^@icons-pack\/react-simple-icons(?:\/|$)/,
        "katex",
        "lowlight",
        "mdast-util-directive",
        "react-markdown",
        "rehype-katex",
        "remark-directive",
        "remark-gfm",
        "remark-math",
        "strip-ansi",
        "unist-util-visit",
        "@tanstack/react-table",
        "chart.js",
        "clsx",
        "lucide-react",
        "radix-ui",
        "react",
        "react-dom",
        "react/jsx-runtime",
        "tailwind-merge",
      ],
    },
  },
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        // Tests and stories exercise the library; they are not shipped code.
        "src/**/*.test.{ts,tsx}",
        "src/**/*.stories.tsx",
        // Test setup, fixtures, and shared browser helpers are not shipped code.
        "src/test/**",
      ],
      reporter: ["text", "json", "json-summary"],
      reportsDirectory: ".scratch/coverage",
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          exclude: [...testExcludes, "src/**/*.stories.tsx", "tests/**"],
          globals: true,
          setupFiles: "./src/test/setup.ts",
        },
      },
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: fileURLToPath(new URL(".storybook", import.meta.url)),
          }),
        ],
        test: {
          name: "storybook",
          exclude: [...testExcludes, "src/**/ContentBlockNativeFrames.stories.@(ts|tsx)"],
          // Browser interactions can take 19 seconds under shared gate load.
          testTimeout: 30_000,
          browser: createBrowserOptions(),
        },
      },
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: fileURLToPath(new URL(".storybook", import.meta.url)),
          }),
        ],
        test: {
          name: "storybook-native-frames",
          exclude: [...testExcludes, "src/**/!(ContentBlockNativeFrames.stories).@(ts|tsx)"],
          testTimeout: 30_000,
          sequence: { groupOrder: 1 },
          maxWorkers: 1,
          browser: {
            ...createBrowserOptions(),
            commands: { startScreencast, screencastFrameCount, stopScreencast },
          },
        },
      },
    ],
  },
});
