import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { ContentBlock, Image } from "../index";
import imageUrl from "../test/fixtures/content-block-image.svg";

const meta = {
  title: "Components/ContentBlock/Image fit contract",
  tags: ["!autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const desktop = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };
const short = { width: 1440, height: 390 };
const geometryTolerance = 1;
const maximumNaturalScale = 2;

function PipelineImage() {
  return (
    <ContentBlock label="Pipeline image" title="Pipeline image" expansion="image">
      <div style={{ display: "grid", width: "100%", height: "100%", placeItems: "center" }}>
        <Image src={imageUrl} alt="Pipeline diagram" tooltip={false} width={120} height={60} />
      </div>
    </ContentBlock>
  );
}

async function showViewport(size: { width: number; height: number }) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { page } = await import("@vitest/browser/context");
  await page.viewport(size.width, size.height);
  await waitFor(() => expect([window.innerWidth, window.innerHeight]).toEqual([size.width, size.height]));
}

async function expandImage(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" }));
  const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Pipeline image" });
  const image = within(dialog).getByRole("img", { name: "Pipeline diagram" });
  if (!(image instanceof HTMLImageElement)) throw new Error("Pipeline content must be an image");
  await image.decode();
  // Baseline rectangles must exclude the dialog's opening scale animation.
  await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
  const viewport = dialog.querySelector<HTMLElement>('[data-content-block-viewport="expanded"]');
  if (!viewport) throw new Error("Expanded content viewport is missing");
  const fit = within(dialog).getByRole("button", { name: "Fit image" });
  return { dialog, image, viewport, fit };
}

async function expectFittedImage(image: HTMLImageElement, viewport: HTMLElement) {
  const available = viewport.getBoundingClientRect();
  const actual = image.getBoundingClientRect();
  const scale = Math.min(
    viewport.clientWidth / image.naturalWidth,
    viewport.clientHeight / image.naturalHeight,
    maximumNaturalScale,
  );
  await expect(Math.abs(actual.width - image.naturalWidth * scale)).toBeLessThanOrEqual(geometryTolerance);
  await expect(Math.abs(actual.height - image.naturalHeight * scale)).toBeLessThanOrEqual(geometryTolerance);
  await expect(Math.abs(actual.width - actual.height * image.naturalWidth / image.naturalHeight)).toBeLessThanOrEqual(geometryTolerance);
  await expect(actual.width).toBeLessThanOrEqual(image.naturalWidth * maximumNaturalScale + geometryTolerance);
  await expect(actual.height).toBeLessThanOrEqual(image.naturalHeight * maximumNaturalScale + geometryTolerance);
  await expect(actual.left).toBeGreaterThanOrEqual(available.left - geometryTolerance);
  await expect(actual.top).toBeGreaterThanOrEqual(available.top - geometryTolerance);
  await expect(actual.right).toBeLessThanOrEqual(available.right + geometryTolerance);
  await expect(actual.bottom).toBeLessThanOrEqual(available.bottom + geometryTolerance);
}

export const NaturalSizeCap: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { image, viewport, fit } = await expandImage(canvasElement);
    const before = image.getBoundingClientRect();
    await expect(fit).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(fit);
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(image.getBoundingClientRect().width).toBeGreaterThan(before.width + geometryTolerance);
      await expect(Math.abs(image.getBoundingClientRect().width - image.naturalWidth * maximumNaturalScale)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const WidthLimitedFit: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    await showViewport(narrow);
    const { image, viewport, fit } = await expandImage(canvasElement);
    await userEvent.click(fit);
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(Math.abs(image.getBoundingClientRect().width - viewport.clientWidth)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const HeightLimitedFit: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    await showViewport(short);
    const { image, viewport, fit } = await expandImage(canvasElement);
    await userEvent.click(fit);
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(Math.abs(image.getBoundingClientRect().height - viewport.clientHeight)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const ToggleRestoresSizeAndEnablingResetsZoom: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { dialog, image, viewport, fit } = await expandImage(canvasElement);
    const original = image.getBoundingClientRect();
    const reset = within(dialog).getByRole("button", { name: "Reset view" });

    await expect(fit.textContent?.trim()).toBe("");
    await userEvent.hover(fit);
    await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Fit image" });
    // Keep the pointer inside the modal; unhover would target its inert body.
    await userEvent.hover(image);
    await userEvent.click(fit);
    await expect(fit).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expectFittedImage(image, viewport));

    await userEvent.click(fit);
    await expect(fit).toHaveAttribute("aria-pressed", "false");
    await waitFor(async () => {
      const restored = image.getBoundingClientRect();
      await expect(Math.abs(restored.width - original.width)).toBeLessThanOrEqual(geometryTolerance);
      await expect(Math.abs(restored.height - original.height)).toBeLessThanOrEqual(geometryTolerance);
    });

    await userEvent.keyboard("+");
    await waitFor(async () => {
      await expect(reset).toBeEnabled();
      await expect(image.getBoundingClientRect().width).toBeGreaterThan(original.width + geometryTolerance);
    });
    await userEvent.click(fit);
    await expect(fit).toHaveAttribute("aria-pressed", "true");
    await waitFor(async () => {
      await expect(reset).toBeDisabled();
      await expectFittedImage(image, viewport);
    });
  },
};
