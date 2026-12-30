import type {} from "@vitest/browser-playwright";
import type { CDPSession } from "playwright";
import type { BrowserCommand } from "vitest/node";

import type { ScreencastFrame } from "../../src/test/screencast";

type Recording = { session: CDPSession; frames: ScreencastFrame[]; acknowledgements: Promise<unknown>[] };

// The test runner, not the page under test, receives and acknowledges each frame. The browser sends a new frame
// only after the previous one is acknowledged, so a busy page main thread must not delay that acknowledgement.
const recordings = new Map<string, Recording>();

function recording(sessionId: string) {
  const found = recordings.get(sessionId);
  if (!found) throw new Error(`No screencast is recording for browser session ${sessionId}`);
  return found;
}

export const startScreencast: BrowserCommand<[]> = async ({ page, sessionId }) => {
  const session = await page.context().newCDPSession(page);
  const current: Recording = { session, frames: [], acknowledgements: [] };
  session.on("Page.screencastFrame", ({ data, sessionId: frame, metadata }) => {
    current.frames.push({ data, timestamp: metadata.timestamp ?? Number.NaN });
    current.acknowledgements.push(session.send("Page.screencastFrameAck", { sessionId: frame }));
  });
  recordings.set(sessionId, current);
  // JPEG keeps up with 1440px frames under gate load; PNG encoding left one or two in-flight frames per leg.
  await session.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 });
};

export const screencastFrameCount: BrowserCommand<[]> = ({ sessionId }) => recording(sessionId).frames.length;

export const stopScreencast: BrowserCommand<[]> = async ({ sessionId }) => {
  const { session, frames, acknowledgements } = recording(sessionId);
  recordings.delete(sessionId);
  await session.send("Page.stopScreencast");
  await Promise.all(acknowledgements);
  await session.detach();
  // Delivery can reorder frames; the browser's paint timestamps give the painted order.
  return frames.toSorted((first, second) => first.timestamp - second.timestamp);
};
