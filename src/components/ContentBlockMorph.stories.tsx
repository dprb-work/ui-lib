import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import "../test/fixtures/content-block-morph.css";
import { hasBorderInk } from "../test/content-block-paint";
import chartsMeta, { ModelUsageTimeRange } from "./Charts.stories";
import { ContentBlock } from "./ContentBlock";
import catalogMeta, { Code, Image } from "./ContentBlock.stories";

const UsageChart = composeStory(ModelUsageTimeRange, chartsMeta);
const Records = composeStory(Code, catalogMeta);
const Pipeline = composeStory(Image, catalogMeta);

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
type Example = "drawing" | "chart" | "diagram" | "code";
type PageState = { scroll: number[]; neighbors: Box[]; drawings: Box[] };
type MotionObservation = { samples: PageState[]; tracks: () => Track[]; seek: (fraction: number) => void; stop: () => Promise<void> };

const desktop = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };
const tolerance = 2;
const alignment = 1;
const maxMargin = 16;
const minWidthRem = 20;
const catalogInset = 16;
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
      {/* Below the centered expanded frame, so the moving frame's border never crosses page text and the border check sees only the block's own content. */}
      <p data-morph-neighbor="after" style={{ marginTop: 420 }}>Measurements after the drawing</p>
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

async function expectCentered({ left, top, width, height }: Box) {
  await expect(Math.abs(left + width / 2 - innerWidth / 2), "horizontal distance from window center").toBeLessThanOrEqual(alignment);
  await expect(Math.abs(top + height / 2 - innerHeight / 2), "vertical distance from window center").toBeLessThanOrEqual(alignment);
}

async function expectFit(dialog: HTMLElement, example: Example, inline: Pose) {
  const { frame, caption } = pose(dialog);
  await expectCentered(frame);
  const limit = innerWidth < 640 ? 1 : 0.9;
  const maxWidth = innerWidth * limit;
  const maxHeight = innerHeight * limit;
  const minWidth = Math.min(maxWidth, minWidthRem * parseFloat(getComputedStyle(document.documentElement).fontSize));
  await expect(frame.width).toBeGreaterThanOrEqual(minWidth - alignment);
  await expect(frame.width).toBeLessThanOrEqual(maxWidth + alignment);
  await expect(frame.height).toBeLessThanOrEqual(maxHeight + alignment);
  await expect(Math.abs(frame.top + frame.height - caption.top - caption.height)).toBeLessThanOrEqual(tolerance);
  const height = frame.height - caption.height;
  if (example === "drawing") {
    await expect(Math.abs(frame.width - Math.max(minWidth, Math.min(inline.frame.width, maxWidth))), "expanded drawing is not narrower than its inline block").toBeLessThanOrEqual(tolerance);
    await expect(Math.abs(height - drawingSize.height), "no forced minimum height").toBeLessThanOrEqual(tolerance);
    return;
  }

  const content = await contentBounds(dialog, example);
  const margin = maxMargin + alignment;
  await expect(content.left - frame.left, "left margin").toBeLessThanOrEqual(margin);
  await expect(frame.left + frame.width - content.right, "right margin").toBeLessThanOrEqual(margin);
  await expect(content.top - frame.top, "top margin").toBeLessThanOrEqual(margin);
  await expect(caption.top - content.bottom, "bottom margin").toBeLessThanOrEqual(margin);
  if (example === "chart") {
    // Include the legend and padding in the aspect, not the reflowing axes or the caption.
    const aspect = inline.frame.width / (inline.frame.height - inline.caption.height);
    await expect(Math.abs(frame.width / aspect - height), "chart keeps its inline aspect").toBeLessThanOrEqual(tolerance);
    await expect(Math.min(maxWidth - frame.width, maxHeight - frame.height), "chart grows to a window bound").toBeLessThanOrEqual(tolerance);
  } else {
    await expect(frame.width, "no needless horizontal clipping").toBeGreaterThanOrEqual(Math.min(content.right - content.left, maxWidth) - tolerance);
    await expect(height, "no needless vertical clipping").toBeGreaterThanOrEqual(content.bottom - content.top - tolerance);
  }
}

async function contentBounds(dialog: HTMLElement, example: Exclude<Example, "drawing">) {
  if (example === "chart") {
    const legend = within(dialog).getByRole("list", { name: "Series" }).getBoundingClientRect();
    const { left, right, bottom } = dialog.querySelector("canvas")!.getBoundingClientRect();
    return { left, right, top: legend.top, bottom };
  }
  if (example === "diagram") {
    const image = dialog.querySelector("img")!;
    const rect = image.getBoundingClientRect();
    await expect(Math.abs(rect.width - rect.height * image.naturalWidth / image.naturalHeight)).toBeLessThanOrEqual(tolerance);
    await expect(rect.width).toBeGreaterThanOrEqual(Math.min(image.naturalWidth, innerWidth) - tolerance);
    return rect;
  }
  // Measure the records and gutter, not the full-width pre or the ink of the last glyph.
  const rows = dialog.querySelectorAll("pre code > *");
  const range = document.createRange();
  let right = 0;
  for (const row of rows) {
    range.selectNodeContents(row.lastElementChild!);
    right = Math.max(right, range.getBoundingClientRect().right);
  }
  const { left, top } = rows[0].getBoundingClientRect();
  return { left, top, right, bottom: rows[rows.length - 1].getBoundingClientRect().bottom };
}

// The inline copy stays mounted while expanded (owner, 22 Dec), hidden and inert; only a shown, interactive copy is live.
function isLive(element: Element) {
  return element.checkVisibility({ visibilityProperty: true }) && element.closest("[inert]") === null;
}

function pageState(): PageState {
  return {
    scroll: [scrollX, scrollY],
    neighbors: Array.from(document.querySelectorAll("[data-morph-neighbor]")).map(box),
    drawings: Array.from(document.querySelectorAll("[data-morph-drawing]")).filter(isLive).map(box),
  };
}

async function expectStill(samples: PageState[], initial: PageState) {
  for (const sample of samples) {
    await expect(sample.scroll, "fullscreen does not move the page scroll position").toEqual(initial.scroll);
    await expect(sample.neighbors.every((rect, index) => near(rect, initial.neighbors[index])), "surrounding page content stays still").toBe(true);
    await expect(sample.drawings, "there is only one shown, interactive content DOM, including during the morph").toHaveLength(1);
    await expect(Math.abs(sample.drawings[0].width - drawingSize.width), "the content is not horizontally stretched with the frame").toBeLessThanOrEqual(tolerance);
    await expect(Math.abs(sample.drawings[0].height - drawingSize.height), "the content is not vertically stretched with the frame").toBeLessThanOrEqual(tolerance);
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
  const capture = () => {
    for (const animation of document.getAnimations()) {
      const duration = Number(animation.effect?.getComputedTiming().activeDuration);
      if (!previous.has(animation) && duration > 0 && Number.isFinite(duration)) {
        animation.pause();
        animations.add(animation);
      }
    }
  };
  const collect = () => {
    capture();
    samples.push(pageState());
    if (!stopped) request = requestAnimationFrame(collect);
  };
  request = requestAnimationFrame(collect);
  // Under parallel browser load, animation frames can stall long enough for a whole morph to finish
  // between two polls. Pause a view transition's animations the moment the browser creates them.
  const startViewTransition = document.startViewTransition.bind(document);
  document.startViewTransition = (...args: Parameters<Document["startViewTransition"]>) => {
    const transition = startViewTransition(...args);
    void transition.ready.then(capture, () => {});
    return transition;
  };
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
      Reflect.deleteProperty(document, "startViewTransition");
      for (const animation of animations) animation.play();
      await Promise.all(Array.from(animations, (animation) => animation.finished.catch(() => {})));
      await frame();
    },
  };
}

async function expectConnected(tracks: Track[], from: Pose, to: Pose, closing: boolean) {
  const connected = async (part: keyof Pose) => {
    const track = tracks.find(({ poses }) => near(poses[0], from[part]) && near(poses[2], to[part]));
    await expect(track, `${part} motion connects the inline spot and fullscreen, rather than popping near fullscreen; observed ${JSON.stringify(tracks)}`).toBeDefined();
    if (part === "frame") await expectCentered(track!.poses[closing ? 0 : 2]);
    const middle = track!.poses[1];
    // A pane can move without changing width when the inline block already sets its minimum.
    if (Math.abs(from[part].width - to[part].width) > tolerance * 2) {
      await expect(middle.width).toBeGreaterThan(Math.min(from[part].width, to[part].width) + tolerance);
      await expect(middle.width).toBeLessThan(Math.max(from[part].width, to[part].width) - tolerance);
    } else {
      await expect(Math.abs(middle.width - from[part].width), "equal-width endpoints keep their width through the morph").toBeLessThanOrEqual(tolerance);
    }
    for (const key of ["left", "top", "height"] as const) {
      await expect(middle[key]).toBeGreaterThanOrEqual(Math.min(from[part][key], to[part][key]) - tolerance);
      await expect(middle[key]).toBeLessThanOrEqual(Math.max(from[part][key], to[part][key]) + tolerance);
    }
    return track!.read;
  };
  return { frame: await connected("frame"), caption: await connected("caption") };
}

// Scan every row and column of the straight edges. A content snapshot can hide
// just the middle of one border even though the frame's DOM box is correct.
function missingEdges(image: ImageData, frame: Box, step: string) {
  const { data, width, height } = image;
  const scale = width / innerWidth;
  const corner = Math.ceil(10 * scale);
  const swatch = new OffscreenCanvas(1, 1).getContext("2d")!;
  swatch.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--color-ui-border");
  swatch.fillRect(0, 0, 1, 1);
  const border = swatch.getImageData(0, 0, 1, 1).data;
  // Flush viewport edges have no outside pixel; an exposed corner supplies the same backdrop.
  let backdropX = Math.max(0, Math.floor(frame.left * scale) - 2);
  let backdropY = Math.max(0, Math.floor(frame.top * scale) - 2);
  let exposedBackdrop = backdropX < frame.left * scale || backdropY < frame.top * scale;
  if (!exposedBackdrop) {
    backdropX = Math.min(width - 1, Math.ceil((frame.left + frame.width) * scale) + 1);
    backdropY = Math.min(height - 1, Math.ceil((frame.top + frame.height) * scale) + 1);
    exposedBackdrop = backdropX >= (frame.left + frame.width) * scale || backdropY >= (frame.top + frame.height) * scale;
  }
  const backdrop = (backdropY * width + backdropX) * 4;
  const isBorderBlend = (x: number, y: number, neighborX: number, neighborY: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    let neighbor: number | undefined;
    if (neighborX >= 0 && neighborY >= 0 && neighborX < width && neighborY < height) {
      neighbor = (neighborY * width + neighborX) * 4;
    } else if (exposedBackdrop) {
      neighbor = backdrop;
    }
    return hasBorderInk(data, (y * width + x) * 4, border, neighbor);
  };
  const missing: string[] = [];
  for (const edge of ["left", "right", "top", "bottom"] as const) {
    const vertical = edge === "left" || edge === "right";
    const start = vertical ? frame.top : frame.left;
    const end = start + (vertical ? frame.height : frame.width);
    const position = (vertical ? frame.left : frame.top) + (edge === "right" ? frame.width : edge === "bottom" ? frame.height : 0);
    const inward = edge === "left" || edge === "top";
    const outside = inward ? Math.floor(position * scale) - 2 : Math.ceil(position * scale) + 1;
    const inside = inward ? Math.ceil(position * scale) + 2 : Math.floor(position * scale) - 3;
    let gaps = 0;
    for (let along = Math.ceil(start * scale) + corner; along < end * scale - corner; along++) {
      let found = false;
      for (let across = Math.floor(position * scale) - 1; across <= Math.ceil(position * scale); across++) {
        if (vertical
          ? isBorderBlend(across, along, outside, along) || isBorderBlend(across, along, inside, along)
          : isBorderBlend(along, across, along, outside) || isBorderBlend(along, across, along, inside)) found = true;
      }
      if (!found) gaps++;
    }
    if (gaps) missing.push(`${step}: ${edge} missing on ${gaps} pixels`);
  }
  return missing;
}

async function inspectPaint({ frame, caption }: Pose, opening: boolean, fraction: number, markers: boolean) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { cdp } = await import("@vitest/browser/context");
  // Capture the viewport, not a body screenshot that scrolls the test page into view.
  const { data: encoded } = await cdp().send("Page.captureScreenshot");
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${encoded}`)).blob());
  const { width, height } = image;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(image, 0, 0);
  image.close();
  const pixels = context.getImageData(0, 0, width, height);
  const step = `${opening ? "fullscreen" : "inline"} at ${fraction}`;
  if (markers) await expectSingleTarget(pixels, { frame, caption }, opening, step);
  return missingEdges(pixels, frame, step);
}

// The live drawing can be undistorted even when two snapshots are painted.
async function expectSingleTarget({ data: pixels, width, height }: ImageData, { frame, caption }: Pose, opening: boolean, step: string) {
  const drawing = { left: width, top: height, right: -1, bottom: -1 };
  const key = { ...drawing };
  // Ignore neutral page ink and antialiasing. A faded target loses its fully saturated center.
  const ghostContrast = 40;
  const solidContrast = 240;
  const greenMidpoint = 128;
  let ghosts = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const contrast = (pixels[i] - pixels[i + 2]) * (opening ? 1 : -1);
    if (contrast < -ghostContrast) ghosts++;
    if (contrast < solidContrast) continue;
    const marker = pixels[i + 1] < greenMidpoint ? drawing : key;
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    marker.left = Math.min(marker.left, x);
    marker.top = Math.min(marker.top, y);
    marker.right = Math.max(marker.right, x);
    marker.bottom = Math.max(marker.bottom, y);
  }
  await expect(ghosts, `${step}: no other drawing or caption remains`).toBe(0);
  const scale = width / innerWidth;
  for (const [name, marker, area] of [["drawing", drawing, frame], ["caption", key, caption]] as const) {
    const span = marker.right - marker.left;
    await expect(span, `${step}: opaque target ${name} is visible`).toBeGreaterThan(0);
    await expect(Math.abs(span - (marker.bottom - marker.top)), `${step}: ${name} is not stretched or doubled`).toBeLessThanOrEqual(tolerance);
    await expect(marker.left / scale).toBeGreaterThanOrEqual(area.left - tolerance);
    await expect(marker.right / scale).toBeLessThanOrEqual(area.left + area.width + tolerance);
    await expect(marker.top / scale).toBeGreaterThanOrEqual(area.top - tolerance);
    await expect(marker.bottom / scale).toBeLessThanOrEqual(area.top + area.height + tolerance);
  }
}

async function expand(canvasElement: HTMLElement, example: Example = "drawing") {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" }));
  return within(document.body).findByRole("dialog", example === "drawing" ? { name: "Survey drawing" } : {});
}

async function close(exit: Exit) {
  if (exit === "Back") history.back();
  else if (exit === "Escape") {
    // Vitest's browser context is unavailable in the ordinary Storybook runtime.
    const { userEvent: browserUserEvent } = await import("@vitest/browser/context");
    await browserUserEvent.keyboard("{Escape}");
  } else await userEvent.click(within(document.body).getByRole("button", { name: "Close" }));
}

async function morph(canvasElement: HTMLElement, exit?: Exit, size = desktop, example: Example = "drawing") {
  const restore = await environment(size);
  let observation: MotionObservation | undefined;
  // Begin on a scrolled page, not just at the top where an accidental reset is invisible.
  const markers = example === "drawing";
  if (markers) window.scrollTo({ top: 80, behavior: "instant" });
  await frame();
  try {
    if (example === "diagram") await canvasElement.querySelector("img")!.decode();
    const inline = pose(within(canvasElement).getByRole("region", markers ? { name: "Survey drawing" } : {}));
    const missing: string[] = [];
    const initial = pageState();
    let current = inline;
    if (exit) {
      const dialog = await expand(canvasElement, example);
      await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})));
      await document.activeViewTransition?.finished;
      current = pose(dialog);
      await expectCentered(current.frame);
    }
    const checkPixels = !exit || exit === "Close";
    if (checkPixels) missing.push(...await inspectPaint(current, !!exit, 1, markers));
    observation = observeMotion();
    if (exit) await close(exit);
    else await expand(canvasElement, example);
    const { moving, destination } = await waitFor(async () => {
      const tracks = observation!.tracks();
      const destination = exit ? inline : pose(within(document.body).getByRole("dialog"));
      return { moving: await expectConnected(tracks, current, destination, !!exit), destination };
    });
    if (checkPixels) {
      for (const fraction of [0.1, 0.2, 0.5, 0.8, 0.9]) {
        observation.seek(fraction);
        const frame = moving.frame();
        const caption = moving.caption();
        await expect(Math.abs(frame.top + frame.height - caption.top - caption.height), "caption follows the frame bottom").toBeLessThanOrEqual(tolerance);
        missing.push(...await inspectPaint({ frame, caption }, true, fraction, markers));
      }
    }
    const samples = observation.samples;
    await observation.stop();
    observation = undefined;
    if (markers) await expectStill([...samples, pageState()], initial);
    if (exit) {
      await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
    }
    const surface = exit ? within(canvasElement).getByRole("region") : within(document.body).getByRole("dialog");
    const settled = pose(surface);
    await expect(near(settled.frame, destination.frame)).toBe(true);
    await expect(near(settled.caption, destination.caption)).toBe(true);
    if (checkPixels) missing.push(...await inspectPaint(settled, !exit, 1, markers));
    if (!exit) {
      await expectFit(surface, example, inline);
      await close("Close");
    }
    await expect(missing, "all four painted borders stay continuous").toEqual([]);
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

export const UsageChartExpands: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <UsageChart />,
  play: async ({ canvasElement }) => morph(canvasElement, undefined, desktop, "chart"),
};
export const UsageChartCloses: Story = { ...UsageChartExpands, play: async ({ canvasElement }) => morph(canvasElement, "Close", desktop, "chart") };
export const UsageChartExpandsNarrow: Story = {
  ...UsageChartExpands,
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => morph(canvasElement, undefined, narrow, "chart"),
};
export const UsageChartClosesNarrow: Story = { ...UsageChartExpandsNarrow, play: async ({ canvasElement }) => morph(canvasElement, "Close", narrow, "chart") };
// Vitest does not apply the catalog's padded layout. Leave room for width motion on phones.
export const DiagramFits: Story = {
  render: () => <div style={{ padding: catalogInset }}><Pipeline /></div>,
  play: async ({ canvasElement }) => morph(canvasElement, undefined, desktop, "diagram"),
};
export const DiagramFitsNarrow: Story = { ...DiagramFits, globals: { theme: "dark" }, play: async ({ canvasElement }) => morph(canvasElement, undefined, narrow, "diagram") };
export const RecordsFit: Story = {
  render: () => <div style={{ padding: catalogInset }}><Records /></div>,
  play: async ({ canvasElement }) => morph(canvasElement, undefined, desktop, "code"),
};
export const RecordsFitNarrow: Story = { ...RecordsFit, globals: { theme: "dark" }, play: async ({ canvasElement }) => morph(canvasElement, undefined, narrow, "code") };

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
    // A view transition from the previous story can still be finishing on the shared document; it is not this block's.
    await waitFor(() => expect(movingAnimations(), "no movement left over from an earlier story").toHaveLength(0));
    const initial = pageState();
    const inline = pose(within(canvasElement).getByRole("region"));
    const dialog = await expand(canvasElement);
    // Do not settle or seek: the fallback must already be usable in its final geometry.
    const openingMotion = movingAnimations();
    const opened = pageState();
    await expectFit(dialog, "drawing", inline);
    await expect(openingMotion, "fallback has no pending or running movement").toHaveLength(0);
    await expectStill([opened], initial);
    await close("Escape");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
    const restored = pose(within(canvasElement).getByRole("region"));
    const closingMotion = movingAnimations();
    const closed = pageState();
    await expect(near(restored.frame, inline.frame)).toBe(true);
    await expect(closingMotion).toHaveLength(0);
    await expectStill([closed], initial);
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
