// A painted frame from the browser's screencast: JPEG data and the browser's paint timestamp in seconds.
export type ScreencastFrame = { data: string; timestamp: number };

// Implemented in tests/support/screencast-commands.ts and registered for the Storybook browser project.
declare module "vitest/browser" {
  interface BrowserCommands {
    startScreencast: () => Promise<void>;
    screencastFrameCount: () => Promise<number>;
    stopScreencast: () => Promise<ScreencastFrame[]>;
  }
}
