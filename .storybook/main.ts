import { mergeConfig } from "vite";
import type { StorybookConfig } from "@storybook/react-vite";

// Unset variables keep Vite's loopback-only defaults; a proxied deployment sets them.
const allowedHosts = process.env.STORYBOOK_ALLOWED_HOSTS?.split(",");
const hmrClientPort = process.env.STORYBOOK_HMR_CLIENT_PORT;

const config = {
  addons: [
    "@storybook/addon-a11y",
    "@storybook/addon-docs",
    "@storybook/addon-themes",
    "@storybook/addon-vitest",
  ],
  framework: "@storybook/react-vite",
  ...(allowedHosts ? { core: { allowedHosts } } : {}),
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      server: {
        ...(allowedHosts ? { allowedHosts } : {}),
        ...(hmrClientPort ? { hmr: { clientPort: Number(hmrClientPort) } } : {}),
      },
    }),
} satisfies StorybookConfig;

export default config;
