import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import "../test/fixtures/content-block-morph.css";
import { ContentBlock } from "./ContentBlock";

const meta = {
  title: "Components/ContentBlock/Fullscreen morph contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
  globals: { theme: "light" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
type Box = { left: number; top: number; width: number; height: number };
type Pose = { frame: Box; caption: Box };
type Track = { subject: string; poses: Box[]; read: () => Box };
type Exit = "Close" | "Escape" | "Back";
type PageState = { scroll: number[]; neighbors: Box[]; drawings: Box[] };
type MotionObservation = { samples: PageState[]; tracks: () => Track[]; seek: (fraction: number) => void; stop: () => Promise<void> };

const desktop = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };
const tolerance = 2;
const drawingSize = { width: 180, height: 90 };
const fractions = [0, 0.5, 1];

function MorphExample() {
  return (
    <main style={{ paddingTop: 160, paddingLeft: 24, maxWidth: 640 }}>
      <p data-morph-neighbor="before">Measurements before the drawing</p>
      <ContentBlock
        label="Survey drawing"
        title="Survey drawing"
        icon={<svg aria-hidden="true" data-morph-key viewBox="0 0 16 16"><rect width="16" height="16" /></svg>}
        expansion="scroll"
      >
        <svg data-morph-drawing role="img" aria-label="Survey boundary" width={drawingSize.width} height={drawingSize.height} style={{ flexShrink: 0 }}>
          <rect x="4" y="4" width="172" height="82" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="90" cy="45" r="32" />
          <text x="90" y="50" textAnchor="middle" fill="white">10 m</text>
        </svg>
      </ContentBlock>
      <p data-morph-neighbor="after">Measurements after the drawing</p>
      <div style={{ height: "120vh" }} />
    </main>
  );
}

function box(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

function near(actual: Box, expected: Box) {
  return (Object.keys(expected) as (keyof Box)[]).every((key) => Math.abs(actual[key] - expected[key]) <= tolerance);
}

function pose(surface: Element): Pose {
  return { frame: box(surface), caption: box(surface.querySelector("[data-content-block-caption]")!) };
}

function frame(): Promise<void> {
  // ES2022 does not provide Promise.withResolvers.
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function environment(size = desktop, reduced = false) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { cdp, page } = await import("@vitest/browser/context");
  await page.viewport(size.width, size.height);
  await cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }],
  });
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([size.width, size.height]));
  return async () => { await cdp().send("Emulation.setEmulatedMedia", { features: [] }); };
}

function fullscreenPose(inline: Pose): Pose {
  const small = innerWidth < 640;
  const frameBox = small
    ? { left: 0, top: 0, width: innerWidth, height: innerHeight }
    : { left: innerWidth * 0.05, top: innerHeight * 0.05, width: innerWidth * 0.9, height: innerHeight * 0.9 };
  const border = small ? 0 : 1;
  return {
    frame: frameBox,
    caption: { left: frameBox.left + border, top: frameBox.top + frameBox.height - border - inline.caption.height, width: frameBox.width - border * 2, height: inline.caption.height },
  };
}

function pageState(): PageState {
  return {
    scroll: [scrollX, scrollY],
    neighbors: Array.from(document.querySelectorAll("[data-morph-neighbor]")).map(box),
    drawings: Array.from(document.querySelectorAll("[data-morph-drawing]")).map(box),
  };
}

function expectStill(samples: PageState[], initial: PageState) {
  for (const sample of samples) {
    expect(sample.scroll, "fullscreen does not move the page scroll position").toEqual(initial.scroll);
    expect(sample.neighbors.every((rect, index) => near(rect, initial.neighbors[index]!)), "surrounding page content stays still").toBe(true);
    expect(sample.drawings, "there is only one live content DOM, including during the morph").toHaveLength(1);
    expect(Math.abs(sample.drawings[0]!.width - drawingSize.width), "the content is not horizontally stretched with the frame").toBeLessThanOrEqual(tolerance);
    expect(Math.abs(sample.drawings[0]!.height - drawingSize.height), "the content is not vertically stretched with the frame").toBeLessThanOrEqual(tolerance);
  }
}

function snapshotBox(pseudo: string): Box {
  // Read Chromium's rendered View Transition group, not generated pseudo-element markup.
  const style = getComputedStyle(document.documentElement, pseudo);
  const transform = new DOMMatrixReadOnly(style.transform);
  const width = parseFloat(style.width);
  const height = parseFloat(style.height);
  const corners = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => transform.transformPoint({ x, y }));
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

function observeMotion(): MotionObservation {
  const previous = new Set(document.getAnimations());
  const animations = new Set<Animation>();
  const seek = (fraction: number) => {
    for (const animation of animations) {
      const timing = animation.effect!.getComputedTiming();
      animation.currentTime = Number(timing.delay) + Number(timing.activeDuration) * fraction;
    }
  };
  const samples: PageState[] = [];
  let stopped = false;
  let request = 0;
  const collect = () => {
    for (const animation of document.getAnimations()) {
      const duration = Number(animation.effect?.getComputedTiming().activeDuration);
      if (!previous.has(animation) && duration > 0 && Number.isFinite(duration)) {
        animation.pause();
        animations.add(animation);
      }
    }
    samples.push(pageState());
    if (!stopped) request = requestAnimationFrame(collect);
  };
  request = requestAnimationFrame(collect);
  return {
    samples,
    seek,
    tracks(): Track[] {
      const groups = new Set<string>();
      for (const animation of animations) {
        const effect = animation.effect;
        if (effect instanceof KeyframeEffect && effect.pseudoElement?.startsWith("::view-transition-group(")) groups.add(effect.pseudoElement);
      }
      const subjects: { subject: string; read: () => Box }[] = Array.from(groups, (pseudo) => ({ subject: pseudo, read: () => snapshotBox(pseudo) }));
      // A real rescale and a snapshot morph are both valid: measure whichever the browser paints.
      const surface = document.querySelector('[role="dialog"]') ?? document.querySelector("[data-content-block]");
      if (surface) {
        subjects.push({ subject: "live frame", read: () => box(surface) });
        const caption = surface.querySelector("[data-content-block-caption]");
        if (caption) subjects.push({ subject: "live caption", read: () => box(caption) });
      }
      const tracks = subjects.map((subject) => ({ ...subject, poses: [] as Box[] }));
      for (const fraction of fractions) {
        seek(fraction);
        for (const track of tracks) track.poses.push(track.read());
        samples.push(pageState());
      }
      return tracks;
    },
    async stop() {
      stopped = true;
      cancelAnimationFrame(request);
      for (const animation of animations) animation.play();
      await Promise.all(Array.from(animations, (animation) => animation.finished.catch(() => {})));
      await frame();
    },
  };
}

function expectConnected(tracks: Track[], from: Pose, to: Pose) {
  const connected = (part: keyof Pose) => {
    const track = tracks.find(({ poses }) => near(poses[0]!, from[part]) && near(poses[2]!, to[part]));
    expect(track, `${part} motion connects the inline spot and fullscreen, rather than popping near fullscreen; observed ${JSON.stringify(tracks)}`).toBeDefined();
    const middle = track!.poses[1]!;
    // Width changes substantially in both viewports. Midpoint must genuinely progress, not jump.
    expect(middle.width).toBeGreaterThan(Math.min(from[part].width, to[part].width) + tolerance);
    expect(middle.width).toBeLessThan(Math.max(from[part].width, to[part].width) - tolerance);
    for (const key of ["left", "top", "height"] as const) {
      expect(middle[key]).toBeGreaterThanOrEqual(Math.min(from[part][key], to[part][key]) - tolerance);
      expect(middle[key]).toBeLessThanOrEqual(Math.max(from[part][key], to[part][key]) + tolerance);
    }
    return track!.read;
  };
  return { frame: connected("frame"), caption: connected("caption") };
}

// Inspect composited pixels: the live drawing can be undistorted even when two snapshots are painted.
async function expectSingleTarget({ frame, caption }: Pose, opening: boolean, fraction: number) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { cdp } = await import("@vitest/browser/context");
  // Capture the viewport, not a body screenshot that scrolls the test page into view.
  const { data: encoded } = await cdp().send("Page.captureScreenshot");
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${encoded}`)).blob());
  const { width, height } = image;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(image, 0, 0);
  image.close();
  const pixels = context.getImageData(0, 0, width, height).data;
  const drawing = { left: width, top: height, right: -1, bottom: -1 };
  const key = { ...drawing };
  // Ignore neutral page ink and antialiasing. A faded target loses its fully saturated center.
  const ghostContrast = 40;
  const solidContrast = 240;
  const greenMidpoint = 128;
  let ghosts = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const contrast = (pixels[i]! - pixels[i + 2]!) * (opening ? 1 : -1);
    if (contrast < -ghostContrast) ghosts++;
    if (contrast < solidContrast) continue;
    const marker = pixels[i + 1]! < greenMidpoint ? drawing : key;
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    marker.left = Math.min(marker.left, x);
    marker.top = Math.min(marker.top, y);
    marker.right = Math.max(marker.right, x);
    marker.bottom = Math.max(marker.bottom, y);
  }
  const step = `${opening ? "fullscreen" : "inline"} at ${fraction}`;
  expect(ghosts, `${step}: no other drawing or caption remains`).toBe(0);
  const scale = width / innerWidth;
  for (const [name, marker, area] of [["drawing", drawing, frame], ["caption", key, caption]] as const) {
    const span = marker.right - marker.left;
    expect(span, `${step}: opaque target ${name} is visible`).toBeGreaterThan(0);
    expect(Math.abs(span - (marker.bottom - marker.top)), `${step}: ${name} is not stretched or doubled`).toBeLessThanOrEqual(tolerance);
    expect(marker.left / scale).toBeGreaterThanOrEqual(area.left - tolerance);
    expect(marker.right / scale).toBeLessThanOrEqual(area.left + area.width + tolerance);
    expect(marker.top / scale).toBeGreaterThanOrEqual(area.top - tolerance);
    expect(marker.bottom / scale).toBeLessThanOrEqual(area.top + area.height + tolerance);
  }
}

async function expand(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" }));
  return within(document.body).findByRole("dialog", { name: "Survey drawing" });
}

async function close(exit: Exit) {
  if (exit === "Back") history.back();
  else if (exit === "Escape") {
    // Vitest's browser context is unavailable in the ordinary Storybook runtime.
    const { userEvent: browserUserEvent } = await import("@vitest/browser/context");
    await browserUserEvent.keyboard("{Escape}");
  } else await userEvent.click(within(document.body).getByRole("button", { name: "Close" }));
}

async function morph(canvasElement: HTMLElement, exit?: Exit, size = desktop) {
  const restore = await environment(size);
  let observation: MotionObservation | undefined;
  // Begin on a scrolled page, not just at the top where an accidental reset is invisible.
  window.scrollTo({ top: 80, behavior: "instant" });
  await frame();
  try {
    const inline = pose(within(canvasElement).getByRole("region", { name: "Survey drawing" }));
    const fullscreen = fullscreenPose(inline);
    const initial = pageState();
    if (exit) {
      await expand(canvasElement);
      await waitFor(() => expect(near(pose(within(document.body).getByRole("dialog")).frame, fullscreen.frame)).toBe(true));
      await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})));
      await document.activeViewTransition?.finished;
    }
    const checkPixels = !exit || exit === "Close";
    if (checkPixels) await expectSingleTarget(exit ? fullscreen : inline, !!exit, 1);
    observation = observeMotion();
    if (exit) await close(exit);
    else await expand(canvasElement);
    const moving = await waitFor(() => expectConnected(observation!.tracks(), exit ? fullscreen : inline, exit ? inline : fullscreen));
    if (checkPixels) {
      for (const fraction of [0.2, 0.5, 0.8]) {
        observation.seek(fraction);
        const frame = moving.frame();
        const caption = moving.caption();
        expect(Math.abs(frame.top + frame.height - caption.top - caption.height), "caption follows the frame bottom").toBeLessThanOrEqual(tolerance);
        await expectSingleTarget({ frame, caption }, !exit, fraction);
      }
    }
    const samples = observation.samples;
    await observation.stop();
    observation = undefined;
    expectStill([...samples, pageState()], initial);
    if (exit) {
      await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
      expect(near(pose(within(canvasElement).getByRole("region")).frame, inline.frame)).toBe(true);
    } else {
      expect(near(pose(within(document.body).getByRole("dialog")).frame, fullscreen.frame)).toBe(true);
      await close("Close");
    }
  } finally {
    await observation?.stop();
    await restore();
  }
}

export const ExpandConnectsInlineAndFullscreen: Story = {
  render: MorphExample,
  play: async ({ canvasElement }) => morph(canvasElement),
};
export const ExpandConnectsNarrowDark: Story = {
  ...ExpandConnectsInlineAndFullscreen,
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => morph(canvasElement, undefined, narrow),
};
export const CloseReturnsToInlineSpot: Story = { render: MorphExample, play: async ({ canvasElement }) => morph(canvasElement, "Close") };
export const CloseReturnsNarrowDark: Story = {
  ...ExpandConnectsNarrowDark,
  play: async ({ canvasElement }) => morph(canvasElement, "Close", narrow),
};
export const EscapeReturnsToInlineSpot: Story = { render: MorphExample, play: async ({ canvasElement }) => morph(canvasElement, "Escape") };
export const BackReturnsToInlineSpot: Story = { render: MorphExample, play: async ({ canvasElement }) => morph(canvasElement, "Back") };

const spatialProperties: Readonly<Record<string, boolean>> = {
  transform: true, translate: true, scale: true, rotate: true,
  width: true, height: true, left: true, top: true, right: true, bottom: true,
  inset: true, clipPath: true, offsetDistance: true, opacity: true,
};

function movingAnimations() {
  // Focus/hover color transitions are not fullscreen movement and may remain enabled.
  return document.getAnimations().filter((animation) => {
    if (animation.playState !== "running" && !animation.pending) return false;
    return animation.effect instanceof KeyframeEffect
      && animation.effect.getKeyframes().some((keyframe) => Object.keys(keyframe).some((property) => spatialProperties[property]));
  });
}

async function instant(canvasElement: HTMLElement, reduced: boolean) {
  const restore = await environment(desktop, reduced);
  const descriptor = Object.getOwnPropertyDescriptor(document, "startViewTransition");
  if (!reduced) Object.defineProperty(document, "startViewTransition", { configurable: true, value: undefined });
  try {
    const initial = pageState();
    const inline = pose(within(canvasElement).getByRole("region"));
    const expected = fullscreenPose(inline);
    const dialog = await expand(canvasElement);
    // Do not settle or seek: the fallback must already be usable in its final geometry.
    expect(near(pose(dialog).frame, expected.frame), "fallback switches immediately to fullscreen").toBe(true);
    expect(movingAnimations(), "fallback has no pending or running movement").toHaveLength(0);
    expectStill([pageState()], initial);
    await close("Escape");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
    expect(near(pose(within(canvasElement).getByRole("region")).frame, inline.frame)).toBe(true);
    expect(movingAnimations()).toHaveLength(0);
    expectStill([pageState()], initial);
  } finally {
    if (!reduced) {
      if (descriptor) Object.defineProperty(document, "startViewTransition", descriptor);
      else Reflect.deleteProperty(document, "startViewTransition");
    }
    await restore();
  }
}

export const ReducedMotionSwitchesInstantly: Story = { render: MorphExample, play: async ({ canvasElement }) => instant(canvasElement, true) };
export const MissingViewTransitionsSwitchesInstantly: Story = { render: MorphExample, play: async ({ canvasElement }) => instant(canvasElement, false) };
