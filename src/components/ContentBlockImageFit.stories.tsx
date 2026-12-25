import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { ContentBlock, Image } from "../index";
import imageUrl from "../test/fixtures/content-block-image.svg";
import tallImageUrl from "../test/fixtures/content-block-tall-image.svg";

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

function PipelineImage({ tall = false }: { tall?: boolean }) {
  return (
    <ContentBlock label="Pipeline image" title="Pipeline image" expansion="image">
      <div style={{ display: "grid", width: "100%", height: "100%", placeItems: "center" }}>
        <Image src={tall ? tallImageUrl : imageUrl} alt="Pipeline diagram" tooltip={false} width={120} height={tall ? 480 : 60} />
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
  await document.activeViewTransition?.finished;
  await expect(within(dialog).queryByRole("button", { name: "Fit image" })).not.toBeInTheDocument();
  return { dialog, image, viewport };
}

async function expectFittedImage(image: HTMLImageElement, viewport: HTMLElement) {
  const available = viewport.getBoundingClientRect();
  const actual = image.getBoundingClientRect();
  const caption = viewport.closest('[role="dialog"]')?.querySelector("[data-content-block-caption]");
  if (!caption) throw new Error("Expanded caption is required for the available screen height");
  const windowFraction = innerWidth < 640 ? 1 : 0.9;
  const borderEdges = 2;
  const scale = Math.min(
    (innerWidth * windowFraction - borderEdges) / image.naturalWidth,
    (innerHeight * windowFraction - caption.getBoundingClientRect().height - borderEdges) / image.naturalHeight,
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
    // GIVEN
    await showViewport(desktop);
    // WHEN
    const { image, viewport } = await expandImage(canvasElement);
    // THEN
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(Math.abs(image.getBoundingClientRect().width - image.naturalWidth * maximumNaturalScale)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const WidthLimitedFit: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await showViewport(narrow);
    // WHEN
    const { image, viewport } = await expandImage(canvasElement);
    // THEN
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(Math.abs(image.getBoundingClientRect().width - viewport.clientWidth)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const HeightLimitedFit: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await showViewport(short);
    // WHEN
    const { image, viewport } = await expandImage(canvasElement);
    // THEN
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(Math.abs(image.getBoundingClientRect().height - viewport.clientHeight)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const TallImageOpensFitted: Story = {
  render: () => <PipelineImage tall />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await showViewport(desktop);
    // WHEN
    const { image, viewport } = await expandImage(canvasElement);
    // THEN
    await waitFor(async () => {
      await expectFittedImage(image, viewport);
      await expect(image.getBoundingClientRect().height).toBeLessThan(image.naturalHeight);
      await expect(Math.abs(image.getBoundingClientRect().height - viewport.clientHeight)).toBeLessThanOrEqual(geometryTolerance);
    });
  },
};

export const ZoomsOnTopOfFittedSize: Story = {
  render: () => <PipelineImage />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await showViewport(desktop);
    const { dialog, image, viewport } = await expandImage(canvasElement);
    const original = image.getBoundingClientRect();
    const reset = within(dialog).getByRole("button", { name: "Reset view" });
    await expectFittedImage(image, viewport);

    // WHEN
    await userEvent.keyboard("+");

    // THEN
    await waitFor(async () => {
      await expect(reset).toBeEnabled();
      await expect(image.getBoundingClientRect().width).toBeGreaterThan(original.width + geometryTolerance);
    });
    await userEvent.click(reset);
    await waitFor(async () => {
      await expect(reset).toBeDisabled();
      await expectFittedImage(image, viewport);
    });
  },
};
