import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import "../test/fixtures/content-block-native-frames.css";
import { resizeViewport } from "../test/viewport";
import type { ScreencastFrame } from "../test/screencast";
import { ContentBlock } from "./ContentBlock";

// Real-time open and close, read from the frames Chromium actually paints. No animation is paused, seeked or
// clock-controlled: separately driven pieces that drift apart only in native playback stay visible here.
const meta = {
  title: "Components/ContentBlock/Native frame contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  globals: { theme: "light" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

type Expansion = "image" | "scroll";
type Leg = "open" | "close";
type Size = { width: number; height: number };
type Box = { left: number; top: number; right: number; bottom: number };
type Extent = Box & { count: number };
type Paint = { picture?: Box; fill: number; ghosts: number; key?: Box; controls?: Box };
type Complete = Paint & { picture: Box; key: Box; controls: Box };
type Recording = { frames: ScreencastFrame[]; acted: number; before: Box; after: Box };

const phone = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };
const label = "Survey picture";
// Solid magenta and wider than every inline block, so the image leg resizes the picture at both widths.
const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='600'%3E%3Crect width='1200' height='600' fill='%23f0f'/%3E%3C/svg%3E";
// Larger than the inline block in both directions, like wide records: the expanded frame grows in both legs.
const drawing = { width: 1000, height: 600 };
const evidence = ".scratch/playwright/native-frames";

// An opaque marker channel is near full or near zero; blends with the surface or backdrop fall between.
const solid = 200;
const absent = 60;
// A faded or antialiased marker keeps at least this much chroma over the neutral surfaces of both themes.
const chroma = 40;
// A scaled snapshot blurs its edges by about one CSS pixel; the reported detachment is tens of pixels.
const tolerance = 4;
// Antialiasing can move a marker edge back by a pixel or two between painted frames.
const backStep = 3;
// One opaque picture fills its bounding box; two offset copies or a clipped one do not.
const minFill = 0.85;
// Antialiased edges are a small share of an opaque picture; a faded second copy is not.
const maxGhostShare = 0.2;
// Fewer in-flight frames than this cannot show the motion; that is missing evidence, not a pass.
const minMotionFrames = 3;
const calibration = 2;
// A consumer app's main thread is busy while the block morphs; more than one frame budget per frame
// makes main-thread and compositor-driven pieces drift apart whenever they are not sampled together.
const busyFrameMs = 20;
// Under gate load the browser can take seconds to settle and deliver its last frames.
const settleWait = { timeout: 10_000 };
const quietInterval = 250;

function Key() {
  return <svg aria-hidden="true" data-native-frame-key viewBox="0 0 16 16"><rect width="16" height="16" /></svg>;
}

function NativeExample({ expansion }: { expansion: Expansion }) {
  return (
    <main style={{ padding: "160px 16px" }}>
      {expansion === "image" ? (
        <ContentBlock label={label} title={label} icon={<Key />} expansion="image" className="max-w-[32rem]">
          <img data-native-frame-picture src={picture} alt="Survey area" className="max-w-full" />
        </ContentBlock>
      ) : (
        // A copy action keeps the same caption controls in both states while the frame around them resizes.
        <ContentBlock
          label={label}
          title={label}
          icon={<Key />}
          expansion="scroll"
          actions={[{ kind: "copy", label: "Copy survey", text: "Survey area" }]}
          className="w-full max-w-[32rem]"
        >
          {/* Like a code listing, the content scrolls in its own keyboard-focusable box that is capped inline and uncapped when expanded. */}
          <div role="group" aria-label="Survey area" tabIndex={0} className="min-w-0 max-h-[calc(10lh+0.5rem)] overflow-auto in-data-[content-block-viewport=expanded]:max-h-none">
            <svg data-native-frame-picture aria-hidden="true" width={drawing.width} height={drawing.height} style={{ display: "block" }}>
              <rect width={drawing.width} height={drawing.height} fill="#f0f" />
            </svg>
          </div>
        </ContentBlock>
      )}
    </main>
  );
}

function isPicture(r: number, g: number, b: number) {
  return r >= solid && b >= solid && g <= absent;
}

function isPictureBlend(r: number, g: number, b: number) {
  return r - g >= chroma && b - g >= chroma && Math.abs(r - b) <= chroma;
}

function isKey(r: number, g: number, b: number) {
  return g >= solid && b >= solid && r <= absent;
}

function isControl(r: number, g: number, b: number) {
  return r - b >= chroma && g - b >= chroma && Math.abs(r - g) <= chroma;
}

function extent(): Extent {
  return { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, count: 0 };
}

function include(marker: Extent, x: number, y: number) {
  marker.left = Math.min(marker.left, x);
  marker.top = Math.min(marker.top, y);
  marker.right = Math.max(marker.right, x + 1);
  marker.bottom = Math.max(marker.bottom, y + 1);
  marker.count++;
}

function cssBox(marker: Extent, scale: number): Box | undefined {
  if (!marker.count) return undefined;
  return { left: marker.left / scale, top: marker.top / scale, right: marker.right / scale, bottom: marker.bottom / scale };
}

function measure({ data, width }: ImageData, scale: number): Paint {
  const picture = extent();
  const key = extent();
  const controls = extent();
  let blends = 0;
  for (let index = 0; index < data.length; index += 4) {
    const [r, g, b] = [data[index], data[index + 1], data[index + 2]];
    const x = (index / 4) % width;
    const y = Math.floor(index / 4 / width);
    if (isPicture(r, g, b)) include(picture, x, y);
    else if (isPictureBlend(r, g, b)) blends++;
    else if (isKey(r, g, b)) include(key, x, y);
    else if (isControl(r, g, b)) include(controls, x, y);
  }
  const area = Math.max(1, (picture.right - picture.left) * (picture.bottom - picture.top));
  return {
    picture: cssBox(picture, scale),
    fill: picture.count / area,
    ghosts: blends / Math.max(1, picture.count),
    key: cssBox(key, scale),
    controls: cssBox(controls, scale),
  };
}

async function decode({ data }: ScreencastFrame) {
  const image = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
  const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
  context.drawImage(image, 0, 0);
  const scale = image.width / innerWidth;
  image.close();
  return measure(context.getImageData(0, 0, context.canvas.width, context.canvas.height), scale);
}

function rect(element: Element): Box {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom };
}

async function settledKey() {
  await waitFor(() => expect(document.getAnimations().filter((animation) => animation.playState === "running" || animation.pending)).toHaveLength(0), settleWait);
  await document.activeViewTransition?.finished;
  // The inline copy stays mounted while expanded, hidden and inert; only a shown, interactive copy is live.
  const keys = Array.from(document.querySelectorAll("[data-native-frame-key]")).filter(
    (element) => element.checkVisibility({ visibilityProperty: true }) && element.closest("[inert]") === null,
  );
  await expect(keys, "one live caption key once settled").toHaveLength(1);
  return rect(keys[0]);
}

// Wait until the browser has painted and delivered its last frame: no new frame for one interval.
async function quiet(count: () => Promise<number>) {
  let seen = -1;
  await waitFor(async () => {
    const previous = seen;
    seen = await count();
    await expect(seen).toBe(previous);
  }, { ...settleWait, interval: quietInterval });
}

function busyMainThread() {
  let request = 0;
  const work = () => {
    request = requestAnimationFrame(work);
    const end = performance.now() + busyFrameMs;
    while (performance.now() < end) {
      // Hold the main thread for the rest of this frame's work.
    }
  };
  request = requestAnimationFrame(work);
  return () => cancelAnimationFrame(request);
}

async function capture(act: () => Promise<unknown>, arrived: () => Promise<unknown>, count: () => Promise<number>) {
  const before = await settledKey();
  // The screencast starts before the browser delivers its first frame; quiet is only meaningful after one arrives.
  await waitFor(async () => expect(await count(), "the settled starting frame was painted").toBeGreaterThan(0), settleWait);
  await quiet(count);
  const acted = await count();
  const idle = busyMainThread();
  let after: Box;
  try {
    await act();
    await arrived();
    after = await settledKey();
  } finally {
    idle();
  }
  await quiet(count);
  return { acted, before, after };
}

async function record(act: () => Promise<unknown>, arrived: () => Promise<unknown>): Promise<Recording> {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { commands } = await import("@vitest/browser/context");
  await commands.startScreencast();
  let captured: Omit<Recording, "frames">;
  try {
    captured = await capture(act, arrived, commands.screencastFrameCount);
  } catch (error) {
    await commands.stopScreencast();
    throw error;
  }
  return { ...captured, frames: await commands.stopScreencast() };
}

function middle({ top, bottom }: Box) {
  return (top + bottom) / 2;
}

function near(actual: Box, expected: Box) {
  return (Object.keys(expected) as (keyof Box)[]).every((side) => Math.abs(actual[side] - expected[side]) <= calibration);
}

function isComplete(paint: Paint): paint is Complete {
  return paint.picture !== undefined && paint.key !== undefined && paint.controls !== undefined;
}

// Each relation is linear in one shared progress while the frame, picture, caption and controls move together,
// so every painted frame lies between the settled values. A piece that leads or lags leaves that range.
const relations: Readonly<Record<string, (paint: Complete) => number>> = {
  "caption key left edge from picture left edge": ({ key, picture }) => key.left - picture.left,
  "caption controls right edge from picture right edge": ({ controls, picture }) => controls.right - picture.right,
  "caption row below picture bottom": ({ key, picture }) => middle(key) - picture.bottom,
  "caption controls on the caption key's row": ({ controls, key }) => middle(controls) - middle(key),
};

// Positions progress one way between the settled poses; a step back or a jump outside them is a flash.
const tracked: Readonly<Record<string, (paint: Complete) => number>> = {
  "picture left": ({ picture }) => picture.left,
  "picture top": ({ picture }) => picture.top,
  "picture right": ({ picture }) => picture.right,
  "picture bottom": ({ picture }) => picture.bottom,
  "caption key left": ({ key }) => key.left,
  "caption key top": ({ key }) => key.top,
};

function between(value: number, first: number, last: number) {
  return value >= Math.min(first, last) - tolerance && value <= Math.max(first, last) + tolerance;
}

function inspectFrames(leg: Leg, paints: Paint[], { frames, acted, before, after }: Recording) {
  const first = paints[0];
  const last = paints[paints.length - 1];
  if (!isComplete(first) || !isComplete(last)) return [`${leg}: settled frames do not show the picture, caption key and controls markers`];
  if (!near(first.key, before) || !near(last.key, after)) return [`${leg}: painted caption key does not match its settled DOM box; frame mapping is wrong`];
  const problems: string[] = [];
  const start = frames[acted]?.timestamp ?? Number.NaN;
  const moving = paints.filter((paint, index) => index >= acted && paint.picture !== undefined
    && !near(paint.picture, first.picture) && !near(paint.picture, last.picture)).length;
  if (moving < minMotionFrames) problems.push(`${leg}: evidence gap, only ${moving} in-flight painted frames`);
  let previous = first;
  paints.forEach((paint, index) => {
    const at = `${leg} frame ${index} (+${Math.round((frames[index].timestamp - start) * 1000)} ms)`;
    if (!isComplete(paint)) {
      problems.push(`${at}: missing ${(["picture", "key", "controls"] as const).filter((part) => paint[part] === undefined).join(", ")}`);
      return;
    }
    if (paint.fill < minFill || paint.ghosts > maxGhostShare) problems.push(`${at}: picture is not one opaque copy (fill ${paint.fill.toFixed(2)}, faded share ${paint.ghosts.toFixed(2)})`);
    for (const [name, relation] of Object.entries(relations)) {
      const value = relation(paint);
      if (!between(value, relation(first), relation(last))) problems.push(`${at}: ${name} ${value.toFixed(1)} outside settled ${relation(first).toFixed(1)}..${relation(last).toFixed(1)}`);
    }
    for (const [name, position] of Object.entries(tracked)) {
      const direction = Math.sign(position(last) - position(first));
      const value = position(paint);
      if (!between(value, position(first), position(last))) problems.push(`${at}: ${name} ${value.toFixed(1)} outside settled ${position(first).toFixed(1)}..${position(last).toFixed(1)}`);
      else if (direction && (value - position(previous)) * direction < -backStep) problems.push(`${at}: ${name} moves back from ${position(previous).toFixed(1)} to ${value.toFixed(1)}`);
    }
    previous = paint;
  });
  return problems;
}

async function inspect(leg: Leg, recording: Recording, id: string) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { commands } = await import("@vitest/browser/context");
  const paints: Paint[] = [];
  for (const [index, frame] of recording.frames.entries()) {
    paints.push(await decode(frame));
    await commands.writeFile(`${evidence}/${id}/${leg}-${String(index).padStart(3, "0")}.jpg`, frame.data, "base64");
  }
  await commands.writeFile(`${evidence}/${id}/${leg}.json`, JSON.stringify({
    acted: recording.acted,
    frames: recording.frames.map(({ timestamp }, index) => ({ index, timestamp, ...paints[index] })),
  }, null, 2));
  return inspectFrames(leg, paints, recording);
}

async function nativeLegs(canvasElement: HTMLElement, id: string, size: Size) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { cdp, userEvent } = await import("@vitest/browser/context");
  await resizeViewport(size.width, size.height);
  await cdp().send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  try {
    await canvasElement.querySelector("img")?.decode();
    await document.fonts.ready;
    const opening = await record(
      () => userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" })),
      () => within(document.body).findByRole("dialog", { name: label }),
    );
    const closing = await record(
      () => userEvent.click(within(document.body).getByRole("button", { name: "Close" })),
      () => waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(), settleWait),
    );
    const problems = [...await inspect("open", opening, id), ...await inspect("close", closing, id)];
    await expect(problems, "every painted frame keeps one picture inside its moving frame with the caption and its controls attached").toEqual([]);
  } finally {
    await cdp().send("Emulation.setEmulatedMedia", { features: [] });
  }
}

function story(expansion: Expansion, size: Size, theme: "light" | "dark"): Story {
  return {
    globals: { theme },
    render: () => <NativeExample expansion={expansion} />,
    play: async ({ canvasElement, id }) => nativeLegs(canvasElement, id, size),
  };
}

export const ImagePhoneLight = story("image", phone, "light");
export const ImagePhoneDark = story("image", phone, "dark");
export const ImageDesktopLight = story("image", desktop, "light");
export const ImageDesktopDark = story("image", desktop, "dark");
export const ScrollPhoneLight = story("scroll", phone, "light");
export const ScrollPhoneDark = story("scroll", phone, "dark");
export const ScrollDesktopLight = story("scroll", desktop, "light");
export const ScrollDesktopDark = story("scroll", desktop, "dark");
