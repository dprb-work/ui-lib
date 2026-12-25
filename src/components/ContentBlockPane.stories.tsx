import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, spyOn, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { hasBorderInk } from "../test/content-block-paint";
import { ContentBlock } from "./ContentBlock";

const meta = {
  title: "Components/ContentBlock/Pane motion contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
  globals: { theme: "light" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
type Part = "frame" | "viewport" | "caption" | "controls" | "image";
type Rect = { left: number; top: number; width: number; height: number };
type Motion = {
  name: string;
  transition: ViewTransition;
  seek: (fraction: number) => Promise<void>;
  finish: () => Promise<void>;
};
const tolerance = 1;
const samples = [0, 0.2, 0.5, 0.8, 1];
const picture = { width: 240, height: 120 };
const title = "Survey drawing with a caption longer than the inline picture and room for measurements";
const inset = 24;
// The parent sizes the block; this width leaves the block exactly as wide as the picture plus its 1px border.
const snugWidth = picture.width + 2 + 2 * inset;

function Example({ image = true, transparent = false, width = 620 }: { image?: boolean; transparent?: boolean; width?: number }) {
  return (
    <div style={{ padding: inset, paddingTop: 140, maxWidth: width }}>
      <ContentBlock label="Survey" title={title} expansion={image ? "image" : "scroll"}
        icon={<svg aria-hidden="true" viewBox="0 0 16 16"><rect width="16" height="16" fill="#ff00ff" /></svg>}
      >
        {image ? (
          <svg role="img" aria-label="Survey picture" width={picture.width} height={picture.height} viewBox="0 0 240 120" style={{ display: "block", flexShrink: 0 }}>
            <rect width="240" height="120" fill={transparent ? "none" : "#00ff00"} />
            <rect x="16" y="16" width="24" height="24" fill="#ff0000" />
          </svg>
        ) : (
          <div style={{ width: 1000, height: 1000, flexShrink: 0, background: "#00ff00" }}>
            <div style={{ width: 24, height: 24, margin: 16, background: "#ff0000" }} />
          </div>
        )}
      </ContentBlock>
    </div>
  );
}

function frame(): Promise<void> {
  // The project's ES2022 target does not provide Promise.withResolvers.
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function environment(narrow = false) {
  // Vitest browser context does not exist in the ordinary Storybook runtime.
  const { page, cdp } = await import("@vitest/browser/context");
  const size = narrow ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  await page.viewport(size.width, size.height);
  await cdp().send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([size.width, size.height]));
}

function style(motion: Motion, part: Part, layer = "group") {
  const name = part === "frame" ? motion.name : `${motion.name}-${part}`;
  return getComputedStyle(document.documentElement, `::view-transition-${layer}(${name})`);
}

function rect(motion: Motion, part: Part): Rect {
  const computed = style(motion, part);
  const transform = new DOMMatrixReadOnly(computed.transform);
  return { left: transform.e, top: transform.f, width: parseFloat(computed.width) * transform.a, height: parseFloat(computed.height) * transform.d };
}

async function near(actual: number, expected: number, reason: string) {
  await expect(Math.abs(actual - expected), reason).toBeLessThanOrEqual(tolerance);
}

async function capture(action: () => Promise<unknown>): Promise<Motion> {
  const previous = new Set(document.getAnimations());
  const animations = new Set<Animation>();
  let request = 0;
  const collect = () => {
    for (const animation of document.getAnimations()) {
      if (previous.has(animation) || !(animation.effect instanceof KeyframeEffect) || !animation.effect.pseudoElement?.startsWith("::view-transition-")) continue;
      animation.pause();
      animations.add(animation);
    }
    request = requestAnimationFrame(collect);
  };
  request = requestAnimationFrame(collect);
  try {
    await action();
    await waitFor(() => expect(document.activeViewTransition).toBeTruthy());
    const transition = document.activeViewTransition;
    if (!transition) throw new Error("A real View Transition is required");
    await transition.ready;
    await frame();
    await frame();
    const groups = Array.from(animations, (animation) => animation.effect instanceof KeyframeEffect ? animation.effect.pseudoElement : null);
    const group = groups.find((pseudo) => pseudo?.startsWith("::view-transition-group(ui-content-block-") && !/-(viewport|caption|controls|image)\)$/.test(pseudo));
    if (!group) throw new Error("A moving ContentBlock frame is required");
    return {
      name: group.slice("::view-transition-group(".length, -1),
      transition,
      async seek(fraction: number) {
        for (const animation of animations) {
          if (!animation.effect) continue;
          const timing = animation.effect.getComputedTiming();
          animation.currentTime = Number(timing.delay) + Number(timing.activeDuration) * fraction;
        }
        await frame();
      },
      async finish() {
        cancelAnimationFrame(request);
        for (const animation of animations) animation.finish();
        await transition.finished;
      },
    };
  } catch (error) {
    cancelAnimationFrame(request);
    for (const animation of animations) animation.finish();
    throw error;
  }
}

async function roundTrip(canvas: HTMLElement, check: (motion: Motion, closing: boolean) => Promise<void>, narrow = false) {
  // GIVEN
  await environment(narrow);
  // WHEN
  for (const closing of [false, true]) {
    const motion = await capture(async () => userEvent.click(closing
      ? within(document.body).getByRole("button", { name: "Close" })
      : within(canvas).getByRole("button", { name: "Expand" })));
    try {
      // THEN
      await check(motion, closing);
    } finally {
      await motion.finish();
    }
    await expect(within(document.body).queryByRole("dialog", { name: "Survey" }) !== null).toBe(!closing);
  }
}

export const PictureStaysInsideMovingFrame: Story = {
  render: () => <Example transparent />,
  play: async ({ canvasElement }) => roundTrip(canvasElement, async (motion) => {
    for (const fraction of samples) {
      await motion.seek(fraction);
      await frameColors(motion);
      const image = rect(motion, "image");
      const frame = rect(motion, "frame");
      const caption = rect(motion, "caption");
      await expect(image.width, "picture snapshot exists").toBeGreaterThan(0);
      await expect(image.left).toBeGreaterThanOrEqual(frame.left - tolerance);
      await expect(image.top).toBeGreaterThanOrEqual(frame.top - tolerance);
      await expect(image.left + image.width).toBeLessThanOrEqual(frame.left + frame.width + tolerance);
      await expect(image.top + image.height).toBeLessThanOrEqual(caption.top + tolerance);
    }
  }),
};

// The block is as wide as its picture, so the frame grows when it opens and the progress of both is defined.
export const PictureSharesFrameEasing: Story = {
  render: () => <Example width={snugWidth} />,
  play: async ({ canvasElement }) => roundTrip(canvasElement, async (motion) => {
    await motion.seek(0);
    const start = { frame: rect(motion, "frame"), image: rect(motion, "image") };
    await motion.seek(1);
    const end = { frame: rect(motion, "frame"), image: rect(motion, "image") };
    await expect(Math.abs(end.frame.width - start.frame.width), "the frame changes width, so its progress is defined").toBeGreaterThan(tolerance);
    for (const fraction of [0.2, 0.8]) {
      await motion.seek(fraction);
      const progress = (part: "frame" | "image") => (rect(motion, part).width - start[part].width) / (end[part].width - start[part].width);
      await expect(Math.abs(progress("frame") - progress("image")), "picture and frame travel together").toBeLessThan(0.02);
      if (fraction < 0.5) await expect(progress("image"), "ease-in-out starts slower than linear").toBeLessThan(fraction);
      else await expect(progress("image"), "ease-in-out finishes faster than linear").toBeGreaterThan(fraction);
    }
  }),
};

async function expectPanePaint(motion: Motion) {
  // Capture Chromium's painted snapshots, not the live DOM hidden underneath them.
  // Vitest browser context does not exist in the ordinary Storybook runtime.
  const { cdp } = await import("@vitest/browser/context");
  const { data } = await cdp().send("Page.captureScreenshot");
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
  if (!context) throw new Error("Screenshot needs a 2D context");
  context.drawImage(image, 0, 0);
  image.close();
  const pixels = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  const scale = pixels.width / innerWidth;
  const pane = rect(motion, "viewport");
  const red = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < pixels.width; x++) {
      const offset = (y * pixels.width + x) * 4;
      if (pixels.data[offset] < 250 || pixels.data[offset + 1] > 5 || pixels.data[offset + 2] > 5) continue;
      red.left = Math.min(red.left, x);
      red.top = Math.min(red.top, y);
      red.right = Math.max(red.right, x + 1);
      red.bottom = Math.max(red.bottom, y + 1);
    }
  }
  await near((red.right - red.left) / scale, 24, "content marker is painted at its own width");
  await near((red.bottom - red.top) / scale, 24, "content marker is painted at its own height");
  await near(red.left / scale - pane.left, 16, "painted content stays pinned left");
  await near(red.top / scale - pane.top, 16, "painted content stays pinned top");
  for (const y of [pane.top + 8, pane.top + pane.height - 8]) {
    const offset = (Math.round(y * scale) * pixels.width + Math.round((pane.left + pane.width / 2) * scale)) * 4;
    await expect(Array.from(pixels.data.slice(offset, offset + 3)), "green content reaches both pane edges without letterbox bands").toEqual([0, 255, 0]);
  }
}

export const PanesCropWithoutScalingOrLetterbox: Story = {
  render: () => <Example image={false} />,
  play: async ({ canvasElement }) => roundTrip(canvasElement, async (motion, closing) => {
    await motion.seek(closing ? 0 : 1);
    const expanded = { viewport: rect(motion, "viewport"), caption: rect(motion, "caption") };
    for (const fraction of samples) {
      await motion.seek(fraction);
      await expectPanePaint(motion);
      for (const part of ["viewport", "caption"] as const) {
        const snapshot = style(motion, part, closing ? "old" : "new");
        const pane = style(motion, part, "image-pair");
        await near(parseFloat(snapshot.width), expanded[part].width, "larger snapshot keeps its own width");
        await near(parseFloat(snapshot.height), expanded[part].height, "larger snapshot keeps its own height");
        await expect(snapshot.objectFit, "pane content is never scaled or letterboxed").toBe("none");
        await expect(snapshot.objectPosition, "crop is pinned top-left").toBe("0% 0%");
        await expect(pane.overflowX, "pane clips the larger snapshot").toBe("clip");
        await near(parseFloat(pane.height), rect(motion, part).height, "crop fills the pane height");
      }
    }
  }),
};

export const ButtonsRideCaptionEndAndCrossfade: Story = {
  render: () => <Example />,
  play: async ({ canvasElement }) => roundTrip(canvasElement, async (motion) => {
    const inlineCaption = canvasElement.querySelector("[data-content-block-caption]");
    if (!inlineCaption) throw new Error("Caption is required");
    const endInset = parseFloat(getComputedStyle(inlineCaption).paddingRight);
    await motion.seek(0);
    const old = style(motion, "controls", "old");
    const oldSize = { width: parseFloat(old.width), height: parseFloat(old.height) };
    await motion.seek(1);
    const next = style(motion, "controls", "new");
    const newSize = { width: parseFloat(next.width), height: parseFloat(next.height) };
    for (const fraction of [0.2, 0.5, 0.8]) {
      await motion.seek(fraction);
      const controls = rect(motion, "controls");
      const caption = rect(motion, "caption");
      await near(controls.left + controls.width, caption.left + caption.width - endInset, "controls stay at caption end inset");
      for (const [layer, size] of [["old", oldSize], ["new", newSize]] as const) {
        const snapshot = style(motion, "controls", layer);
        await near(parseFloat(snapshot.width), size.width, "buttons retain their own width");
        await near(parseFloat(snapshot.height), size.height, "buttons retain their own height");
        await near(parseFloat(snapshot.right), 0, "button snapshot is end-aligned inside its group");
        await expect(Number(snapshot.opacity), "button snapshot cross-fades").toBeGreaterThan(0);
        await expect(Number(snapshot.opacity)).toBeLessThan(1);
      }
    }
  }),
};

async function frameColors(motion: Motion) {
  const surface = within(document.body).queryByRole("dialog") ?? within(document.body).getByRole("region", { name: "Survey" });
  const expected = getComputedStyle(surface);
  const expectedCaption = getComputedStyle(surface.querySelector("[data-content-block-caption]")!);
  const swatch = new OffscreenCanvas(3, 1).getContext("2d")!;
  swatch.fillStyle = expected.borderTopColor;
  swatch.fillRect(0, 0, 1, 1);
  swatch.fillStyle = expected.backgroundColor;
  swatch.fillRect(1, 0, 1, 1);
  swatch.fillStyle = expectedCaption.backgroundColor;
  swatch.fillRect(2, 0, 1, 1);
  const colors = swatch.getImageData(0, 0, 3, 1).data;
  // Vitest browser context does not exist in the ordinary Storybook runtime.
  const { cdp } = await import("@vitest/browser/context");
  const { data } = await cdp().send("Page.captureScreenshot");
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
  context.drawImage(image, 0, 0);
  image.close();
  const pixels = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  const scale = pixels.width / innerWidth;
  const viewport = rect(motion, "viewport");
  const caption = rect(motion, "caption");
  const expectColor = async (x: number, y: number, offset: number, reason: string) => {
    const index = (Math.round(y * scale) * pixels.width + Math.round(x * scale)) * 4;
    for (let channel = 0; channel < 3; channel++) {
      await expect(Math.abs(pixels.data[index + channel] - colors[offset + channel]), reason).toBeLessThanOrEqual(1);
    }
  };
  await expectColor(viewport.left + viewport.width / 2, viewport.top + viewport.height / 2, 4, "moving viewport paints the block theme background without a flash");
  await expectColor(caption.left + caption.width / 2, caption.top + caption.height - 3, 8, "moving caption paints its theme surface");
  const frame = rect(motion, "frame");
  const y = Math.round((frame.top + frame.height / 2) * scale);
  const outside = Math.floor(frame.left * scale) - 2;
  const inside = Math.ceil(frame.left * scale) + 2;
  let border = false;
  for (let x = Math.floor(frame.left * scale) - 1; x <= Math.ceil(frame.left * scale); x++) {
    if (x < 0 || x >= pixels.width) continue;
    const index = (y * pixels.width + x) * 4;
    border ||= hasBorderInk(pixels.data, index, colors, outside < 0 ? undefined : (y * pixels.width + outside) * 4);
    if (inside < pixels.width) border ||= hasBorderInk(pixels.data, index, colors, (y * pixels.width + inside) * 4);
  }
  await expect(border, "moving frame paints the block theme border").toBe(true);
}

export const InterruptedCloseWaitsForOpen: Story = {
  globals: { theme: "dark" },
  render: () => <Example transparent />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await environment();
    const opening = await capture(async () => userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" })));
    let closing: Motion | undefined;
    try {
      await opening.seek(0.2);
      const before = rect(opening, "frame");
      // WHEN
      await userEvent.keyboard("{Escape}");
      await frame();
      // THEN
      await expect(document.activeViewTransition, "opening is not skipped for a close").toBe(opening.transition);
      await near(rect(opening, "frame").width, before.width, "close request does not jump to the centered endpoint");
      await expect(within(document.body).getByRole("dialog", { name: "Survey" })).toBeInTheDocument();
      await opening.seek(1);
      const expanded = rect(opening, "frame");
      closing = await capture(async () => opening.finish());
      await closing.seek(0);
      await near(rect(closing, "frame").width, expanded.width, "successor starts at the completed open size");
      await near(rect(closing, "frame").left, expanded.left, "successor starts at the completed open position");
      for (const fraction of samples) {
        await closing.seek(fraction);
        await frameColors(closing);
      }
    } finally {
      await closing?.finish();
      await opening.finish();
    }
    await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();
  },
};

export const MovingBorderMatchesRestingWeight: Story = {
  globals: { theme: "dark" },
  render: () => <Example transparent />,
  play: async ({ canvasElement }) => roundTrip(canvasElement, async (motion) => {
    for (const fraction of samples) {
      await motion.seek(fraction);
      const painted = style(motion, "frame", "image-pair");
      await expect(parseFloat(painted.outlineWidth) + parseFloat(painted.borderTopWidth)).toBe(1);
      await frameColors(motion);
    }
  }, true),
};

async function expectPictureSpansBlock(canvas: HTMLElement) {
  const region = within(canvas).getByRole("region", { name: "Survey" }).getBoundingClientRect();
  const image = within(canvas).getByRole("img", { name: "Survey picture" }).getBoundingClientRect();
  await near(image.width, region.width - 2, "picture spans the block, so its top corners sit in the frame's rounded corners");
}

// A centered picture narrower than its block has square corners; only a picture as wide as the block shows rounded ones.
export const PictureCornersStayRoundedWhileScaling: Story = {
  render: () => <Example width={snugWidth} />,
  play: async ({ canvasElement }) => {
    await environment();
    await expectPictureSpansBlock(canvasElement);
    await roundTrip(canvasElement, async (motion) => {
      for (const fraction of samples) {
        await motion.seek(fraction);
        const group = style(motion, "image");
        const transform = new DOMMatrixReadOnly(group.transform);
        const pair = style(motion, "image", "image-pair");
        const radius = pair.borderTopLeftRadius.split(" ").map(parseFloat);
        await near(radius[0] * transform.a, 7, "horizontal painted corner radius stays rounded, not stretched");
        await near((radius[1] ?? radius[0]) * transform.d, 7, "vertical painted corner radius stays rounded, not stretched");
        await expect(pair.overflowX, "picture is clipped to its rounded top corners").toBe("clip");
        await expect(pair.borderTopRightRadius).toBe(pair.borderTopLeftRadius);
      }
    });
  },
};

export const InlinePictureCentersInBlockAndTruncatesCaption: Story = {
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await environment(true);
    const region = within(canvasElement).getByRole("region", { name: "Survey" });
    const parent = region.parentElement;
    if (!parent) throw new Error("The block needs a parent that sets its width");
    // WHEN
    const image = within(region).getByRole("img", { name: "Survey picture" }).getBoundingClientRect();
    const block = region.getBoundingClientRect();
    const parentStyle = getComputedStyle(parent);
    const parentWidth = parent.clientWidth - parseFloat(parentStyle.paddingLeft) - parseFloat(parentStyle.paddingRight);
    // THEN
    await near(block.width, parentWidth, "block fills the width its parent gives it");
    await expect(block.width, "the picture is narrower than the block").toBeGreaterThan(image.width + 2 + 2 * tolerance);
    await near(image.left + image.width / 2, block.left + block.width / 2, "picture is centered in the block");
    await near(image.top, block.top + 1, "picture shares frame top edge");
    const caption = within(region).getByText(title);
    const truncation = caption.parentElement;
    if (!truncation) throw new Error("Caption needs a truncation container");
    await expect(truncation.scrollWidth, "long caption really truncates").toBeGreaterThan(truncation.clientWidth);
    await expect(getComputedStyle(truncation).textOverflow).toBe("ellipsis");
    await roundTrip(canvasElement, async (motion) => {
      for (const fraction of samples) {
        await motion.seek(fraction);
        const shown = rect(motion, "image");
        const frame = rect(motion, "frame");
        await near(shown.left + shown.width / 2, frame.left + frame.width / 2, "picture stays centered in the moving frame");
      }
    }, true);
  },
};

function RemovableDrawing() {
  const [visible, setVisible] = useState(true);
  return visible ? (
    <ContentBlock label="Removable drawing" expansion="scroll">
      <button onClick={() => setVisible(false)}>Remove drawing</button>
    </ContentBlock>
  ) : <p>Drawing removed</p>;
}

export const UnmountDiscardsQueuedClose: Story = {
  render: RemovableDrawing,
  play: async ({ canvasElement }) => {
    // GIVEN
    await environment();
    const previousState: unknown = history.state;
    const opening = await capture(async () => userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" })));
    const back = spyOn(history, "back");
    const start = spyOn(document, "startViewTransition");
    try {
      await opening.seek(0.2);
      // WHEN
      await userEvent.keyboard("{Escape}");
      await userEvent.click(within(document.body).getByRole("button", { name: "Remove drawing" }));
      await opening.finish();
      await frame();
      await frame();
      // THEN
      await expect(within(canvasElement).getByText("Drawing removed")).toBeVisible();
      await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();
      await expect(back, "a removed block must not navigate after its queued close").not.toHaveBeenCalled();
      await expect(start, "a removed block must not start a successor morph").not.toHaveBeenCalled();
    } finally {
      back.mockRestore();
      start.mockRestore();
      await opening.finish();
      history.replaceState(previousState, "");
    }
  },
};

export const UnloadedPictureCompletesWithoutInvalidTransforms: Story = {
  render: () => (
    <ContentBlock label="Unloaded picture" expansion="image">
      <img alt="" width={0} height={0} />
    </ContentBlock>
  ),
  play: async ({ canvasElement }) => {
    // GIVEN
    await environment();
    const image = canvasElement.querySelector("img")!;
    await expect(image.naturalWidth).toBe(0);
    await expect(image.getBoundingClientRect().width).toBe(0);
    await expect(image.getBoundingClientRect().height).toBe(0);
    const animate = spyOn(Element.prototype, "animate");
    let opening: Motion | undefined;
    try {
      // WHEN
      opening = await capture(async () => userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" })));
      await opening.finish();
      // THEN
      await expect(within(document.body).getByRole("dialog", { name: "Unloaded picture" })).toBeVisible();
      // Observe inputs to the real browser engine: invalid keyframes may be silently dropped from computed effects.
      for (const [keyframes] of animate.mock.calls) {
        for (const keyframe of Array.isArray(keyframes) ? keyframes : [keyframes]) {
          const transform = keyframe?.transform;
          for (const value of Array.isArray(transform) ? transform : [transform]) {
            if (typeof value === "string") {
              await expect(value, "a zero-box picture never sends nonfinite transforms to Web Animations").not.toMatch(/NaN|Infinity/);
            } else if (typeof value === "number") {
              await expect(Number.isFinite(value), "numeric transforms are finite").toBe(true);
            }
          }
        }
      }
      await userEvent.click(within(document.body).getByRole("button", { name: "Close" }));
      await document.activeViewTransition?.finished;
      await expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      animate.mockRestore();
      await opening?.finish();
    }
  },
};
