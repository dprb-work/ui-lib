import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chart as RenderedChart } from "chart.js";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { StackedBarChart } from "../charts";
import { modelUsageLabels, modelUsageSeries, modelUsageTimestamps } from "../test/fixtures/model-usage";
import { openTableFilter } from "../test/table-region";

// The combobox's portaled listbox can mount after the 1 s default under the gate's parallel browser workers (load ~12).
const listboxWait = { timeout: 10_000 };

type ContractArgs = { width: 390 | 1440 };

const seriesTokens = modelUsageSeries.map((_, index) => `--color-ui-series-${index + 1}`);

const meta = {
  title: "Foundations/Chart time range contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  args: { width: 390 },
  render: () => (
    <section data-theme="light" aria-label="Chart time range contract" className="min-h-screen bg-ui-background p-4 text-ui-foreground">
      <div className="mx-auto w-full max-w-[1440px]">
        <StackedBarChart
          labels={modelUsageLabels}
          timestamps={modelUsageTimestamps}
          series={modelUsageSeries}
          xLabel="Day"
          yLabel="Model usage"
          unit="M tokens"
          tableCaption="Daily model usage values"
          ariaLabel="Daily model usage per account, stacked"
        />
      </div>
    </section>
  ),
  play: async ({ canvasElement, args, globals }) => {
    // Vitest's browser platform is available only in browser-run story tests.
    const { page, userEvent: browserUser } = await import("@vitest/browser/context");
    const theme = globals.theme === "dark" ? "dark" : "light";
    const scope = within(canvasElement).getByRole("region", { name: "Chart time range contract" });
    scope.dataset.theme = theme;
    await page.viewport(args.width, 844);

    const doc = canvasElement.ownerDocument;
    await expect(doc.documentElement.scrollWidth, "The chart must not create page-level horizontal overflow").toBeLessThanOrEqual(args.width);
    const chart = within(scope);

    await expect(chart.queryAllByRole("tab")).toHaveLength(0);
    const range = chart.getByRole<HTMLButtonElement>("combobox", { name: "Time range" });
    await doc.fonts.ready;
    const width = range.getBoundingClientRect().width;
    await expect(range).toHaveTextContent("All");
    // The caption's range trigger shows its whole value ("All", not "A…") at phone and desktop widths in both themes.
    for (const element of [range, ...range.querySelectorAll<HTMLElement>("*:not(svg, svg *)")]) {
      await expect(element.scrollWidth, `The range value is not truncated in <${element.localName}>`).toBeLessThanOrEqual(element.clientWidth);
    }
    await expect(parseFloat(getComputedStyle(range).paddingLeft), "All has an inset in the inline chart").toBeGreaterThan(0);
    const plot = chart.getByRole("img", { name: "Daily model usage per account, stacked" });
    const legend = chart.getByRole("list", { name: "Series" });
    await expect(legend.getBoundingClientRect().top, "Stacked legend is below the plot").toBeGreaterThanOrEqual(plot.getBoundingClientRect().bottom);
    await expect(range.getBoundingClientRect().top, "Range selector lives in the footer").toBeGreaterThanOrEqual(legend.getBoundingClientRect().bottom);

    const colorCanvas = doc.createElement("canvas");
    const colorContext = colorCanvas.getContext("2d", { willReadFrequently: true });
    if (!colorContext) throw new Error("Canvas color normalization is unavailable");
    const normalized = (value: string) => {
      colorContext.fillStyle = value;
      colorContext.fillRect(0, 0, 1, 1);
      return Array.from(colorContext.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const chartCanvas = scope.querySelector<HTMLCanvasElement>("[data-ui-chart] canvas")!;
    const context = chartCanvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("The chart canvas context is unavailable");
    const pixels = context.getImageData(0, 0, chartCanvas.width, chartCanvas.height).data;
    for (const token of seriesTokens) {
      const expected = normalized(getComputedStyle(scope).getPropertyValue(token).trim());
      await expect(hasColor(pixels, expected), `Stacked bars paint ${token} (${theme})`).toBe(true);
    }

    range.focus();
    await browserUser.keyboard("{Enter}");
    const listbox = await within(doc.body).findByRole("listbox", undefined, listboxWait);
    await expect(within(listbox).getAllByRole("option").map((item) => item.textContent)).toEqual(["1M", "1W", "1D", "All"]);
    await waitFor(() => expect(within(listbox).getByRole("option", { name: "All" })).toHaveFocus(), listboxWait);
    await browserUser.keyboard("{Home}");
    await waitFor(() => expect(within(listbox).getByRole("option", { name: "Last month" })).toHaveFocus());
    await browserUser.keyboard("{ArrowDown}");
    await waitFor(() => expect(within(listbox).getByRole("option", { name: "Last week" })).toHaveFocus());
    await browserUser.keyboard("{Enter}");
    await waitFor(() => expect(range).toHaveTextContent("1W"));
    await expect(range).toHaveFocus();
    await expect(range.getBoundingClientRect().width, "switching from All to 1W does not shift the footer").toBeCloseTo(width, 0);
    await waitFor(async () => {
      const visibleCanvas = scope.querySelector<HTMLCanvasElement>("[data-ui-chart] canvas")!;
      const rendered = RenderedChart.getChart(visibleCanvas);
      await expect(rendered?.data.labels, "The plot receives the filtered dates").toEqual(modelUsageLabels.slice(-7));
      await expect(rendered?.data.datasets.map((dataset) => dataset.data)).toEqual(modelUsageSeries.map((item) => item.values.slice(-7)));
    });
    await userEvent.click(chart.getByRole("button", { name: "Show values" }));
    const table = chart.getByRole("table");
    await expect(within(table).getAllByRole("rowheader").map((header) => header.textContent)).toEqual(modelUsageLabels.slice(-7));
    await expect(doc.documentElement.scrollWidth, "The values table stays inside its region").toBeLessThanOrEqual(args.width);
    await userEvent.click(chart.getByRole("button", { name: "Show graph" }));
    await waitFor(async () => {
      const visibleCanvas = scope.querySelector<HTMLCanvasElement>("[data-ui-chart] canvas")!;
      await expect(RenderedChart.getChart(visibleCanvas)?.data.labels, "Switching back preserves the plotted range").toEqual(modelUsageLabels.slice(-7));
    });
    const restored = chart.getByRole("combobox", { name: "Time range" });
    await expect(restored).toHaveTextContent("1W");
    restored.focus();
    await browserUser.keyboard(" ");
    const restoredListbox = await within(doc.body).findByRole("listbox", undefined, listboxWait);
    await waitFor(() => expect(within(restoredListbox).getByRole("option", { name: "Last week" })).toHaveFocus(), listboxWait);
    await browserUser.keyboard("{Home}");
    await waitFor(() => expect(within(restoredListbox).getByRole("option", { name: "Last month" })).toHaveFocus());
    await browserUser.keyboard("{ArrowDown}");
    await waitFor(() => expect(within(restoredListbox).getByRole("option", { name: "Last week" })).toHaveFocus());
    await browserUser.keyboard("{ArrowDown}");
    await waitFor(() => expect(within(restoredListbox).getByRole("option", { name: "Last 24 hours" })).toHaveFocus());
    await browserUser.keyboard("{Enter}");
    await expect(restored).toHaveTextContent("1D");
    await expect(restored).toHaveFocus();
  },
} satisfies Meta<ContractArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

function hasColor(pixels: Uint8ClampedArray, expected: number[]): boolean {
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] < 200) continue;
    if (expected.every((channel, offset) => Math.abs(pixels[index + offset] - channel) <= 4)) return true;
  }
  return false;
}

export const PhoneLight: Story = { args: { width: 390 }, globals: { theme: "light" } };
export const PhoneDark: Story = { ...PhoneLight, globals: { theme: "dark" } };
const desktopWidth = 1440;
export const DesktopLight: Story = { args: { width: desktopWidth }, globals: { theme: "light" } };
export const DesktopDark: Story = { ...DesktopLight, globals: { theme: "dark" } };

const allRows = `${modelUsageLabels.length} rows`;

export const ValuesFilterCoversTheRangeSelector: Story = {
  play: async ({ canvasElement }) => {
    // GIVEN
    // Viewport control is available only in the browser test runner.
    const { page } = await import("@vitest/browser/context");
    await page.viewport(desktopWidth, 900);
    const chart = within(canvasElement);
    await userEvent.click(chart.getByRole("button", { name: "Show values" }));
    const range = chart.getByLabelText("Time range");
    await expect(range).toHaveTextContent("All");
    await expect(chart.getByText(allRows)).toBeVisible();

    // WHEN
    await openTableFilter(canvasElement, range);

    // THEN
    await userEvent.keyboard("{Escape}");
    await expect(chart.getByRole("combobox", { name: "Time range" })).toHaveTextContent("All");
    await expect(chart.getByText(allRows)).toBeVisible();
  },
};

async function checkTouchTargets(container: HTMLElement, width: number, controls: HTMLElement[]) {
  const bounds = container.getBoundingClientRect();
  for (const control of controls) {
    const { left, right, top, bottom, width: w, height: h } = control.getBoundingClientRect();
    const label = control.getAttribute("aria-label");
    await expect(control).toBeVisible();
    await expect(Math.min(w, h), `${label} touch target at ${width}px`).toBeGreaterThanOrEqual(44);
    await expect(left, `${label} left`).toBeGreaterThanOrEqual(Math.max(bounds.left, 0));
    await expect(right, `${label} right at ${width}px`).toBeLessThanOrEqual(Math.min(bounds.right, width));
    await expect(top, `${label} top`).toBeGreaterThanOrEqual(Math.max(bounds.top, 0));
    await expect(bottom, `${label} bottom`).toBeLessThanOrEqual(Math.min(bounds.bottom, window.innerHeight));
    await expect(control).toBeEnabled();
    await expect(control.contains(document.elementFromPoint(left + w / 2, top + h / 2)), `${label} receives input`).toBe(true);
  }
}

async function checkValuesFooter(container: HTMLElement, width: number, mode: "inline" | "expanded") {
  const values = within(container);
  const range = values.getByRole("combobox", { name: "Time range" });
  const filter = values.getByRole("button", { name: "Filter rows" });
  const toggle = values.getByRole("button", { name: mode === "inline" ? "Expand" : "Close" });
  await checkTouchTargets(container, width, [range, filter, values.getByRole("button", { name: "Show graph" }),
    values.getByRole("button", { name: /copy/i }), toggle]);
  return { range, filter, toggle };
}

async function checkExpandedTouchFooter(canvasElement: HTMLElement, width: number) {
  // Only the Chromium test runner exposes touch emulation and viewport controls.
  const { cdp, page, userEvent: browserUser } = await import("@vitest/browser/context");
  const session = cdp();
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const touchPoints = navigator.maxTouchPoints;
  const coarse = matchMedia("(pointer: coarse)");
  const hover = matchMedia("(hover: hover)");
  const original = { coarse: coarse.matches, hover: hover.matches, touchPoints };
  try {
    // GIVEN a real coarse pointer, not just a narrow desktop window
    await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await page.viewport(width, 900);
    await waitFor(() => expect(coarse.matches).toBe(true));
    await document.fonts.ready;
    const canvas = within(canvasElement);
    const block = canvasElement.querySelector<HTMLElement>("[data-content-block]")!;
    const showValues = canvas.getByRole("button", { name: "Show values" });
    await checkTouchTargets(block, width, [canvas.getByRole("combobox", { name: "Time range" }), showValues,
      canvas.getByRole("button", { name: /copy/i }), canvas.getByRole("button", { name: "Expand" })]);
    const graph = block.getBoundingClientRect();
    await browserUser.click(showValues);
    const table = block.getBoundingClientRect();
    await expect(Math.abs(graph.height - table.height), "changing view preserves block height").toBeLessThanOrEqual(1);
    await expect(Math.abs(graph.width - table.width), "changing view preserves block width").toBeLessThanOrEqual(1);
    const { toggle: expand } = await checkValuesFooter(block, width, "inline");

    // WHEN
    await browserUser.click(expand);
    const dialog = await within(document.body).findByRole("dialog");
    await document.activeViewTransition?.finished;
    const expanded = within(dialog);
    // THEN every action fits without scrolling the footer or shrinking a touch target.
    const { range, filter, toggle: close } = await checkValuesFooter(dialog, width, "expanded");
    // The expanded table holds every value row and counts them; there is no pager to step through.
    await expect(within(expanded.getByRole("table")).getAllByRole("row")).toHaveLength(1 + modelUsageLabels.length);
    await expect(expanded.getByText(allRows)).toBeVisible();
    await openTableFilter(dialog, range);
    await browserUser.keyboard("{Escape}");
    await expect(filter).toHaveFocus();
    await browserUser.click(close);
    await waitFor(() => expect(expand).toHaveFocus());
    await expect(dialog).not.toBeInTheDocument();
  } finally {
    await session.send("Emulation.setTouchEmulationEnabled", touchPoints ? { enabled: true, maxTouchPoints: touchPoints } : { enabled: false });
    await page.viewport(viewport.width, viewport.height);
    // Disabling touch loses Playwright's headless hover preference. Chromium
    // reapplies WebPreferences after a capture beyond the viewport.
    if (hover.matches !== original.hover) {
      await session.send("Page.captureScreenshot", {
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: 1, height: 1, scale: 1 },
      });
    }
    await waitFor(() => expect({ coarse: coarse.matches, hover: hover.matches, touchPoints: navigator.maxTouchPoints }).toEqual(original));
  }
}

export const ExpandedTouchFooter390: Story = {
  play: ({ canvasElement }) => checkExpandedTouchFooter(canvasElement, 390),
};
export const ExpandedTouchFooter320: Story = {
  play: ({ canvasElement }) => checkExpandedTouchFooter(canvasElement, 320),
};
