import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chart as RenderedChart, PointElement } from "chart.js";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { MultiSeriesLineChart, type ChartSeries } from "../charts";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weeklyUsage: ChartSeries[] = [
  { id: "api", label: "API calls", values: [58, 64, 69, 73, 82, 76, 91] },
  { id: "storage", label: "Storage", values: [35, 38, 42, 44, 48, 51, 55] },
  { id: "compute", label: "Compute", values: [72, 68, 75, 79, 71, 83, 88] },
];
const denseUsage: ChartSeries[] = [
  ...weeklyUsage,
  { id: "bandwidth", label: "Bandwidth", values: [24, 29, 31, 36, 42, 39, 47] },
  { id: "builds", label: "Build minutes", values: [12, 18, 15, 22, 26, 31, 28] },
];
const seriesTokens = Array.from({ length: 5 }, (_, index) => `--color-ui-series-${index + 1}`);

type ContractArgs = { width: 390 | 1440; dense: boolean };

const meta = {
  title: "Foundations/Multi-series line chart contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  args: { width: 390, dense: false },
  render: ({ dense }) => (
    <section data-theme="light" aria-label="Multi-series chart contract" className="min-h-screen bg-ui-background p-4 text-ui-foreground">
      <div className="mx-auto w-full max-w-[1440px]">
        <button type="button" data-testid="focus-parking">Focus start</button>
        <MultiSeriesLineChart
          className="mt-4 w-full"
          labels={weekdays}
          series={dense ? denseUsage : weeklyUsage}
          xLabel="Day"
          yLabel="Allowance used"
          unit="%"
          min={0}
          max={100}
          tableCaption={dense ? "Dense weekly usage values" : "Weekly usage values"}
          ariaLabel={dense ? "Five weekly usage allowances" : "Three weekly usage allowances"}
        />
      </div>
    </section>
  ),
  play: async ({ canvasElement, args, globals }) => {
    // Vitest's browser platform is available only in browser-run story tests.
    const { page } = await import("@vitest/browser/context");
    const theme = globals.theme === "dark" ? "dark" : "light";
    const scope = within(canvasElement).getByRole("region", { name: "Multi-series chart contract" });
    scope.dataset.theme = theme;
    await page.viewport(args.width, 844);

    const doc = canvasElement.ownerDocument;
    await doc.fonts.ready;
    // Chart.js resizes after the legend wraps, on a frame following ResizeObserver delivery.
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await expect(doc.documentElement.clientWidth).toBe(args.width);
    await expect(doc.documentElement.scrollWidth, "The chart must not create page-level horizontal overflow").toBeLessThanOrEqual(args.width);
    const chart = within(scope);
    const count = args.dense ? 5 : 3;
    const tokens = seriesTokens.slice(0, count);
    const series = args.dense ? denseUsage : weeklyUsage;
    await expect(chart.queryAllByRole("tab")).toHaveLength(0);
    const showValues = chart.getByRole("button", { name: "Show values" });

    const legend = chart.getByRole("list", { name: "Series" });
    const legendItems = within(legend).getAllByRole("listitem");
    await expect(legendItems.map((item) => item.textContent)).toEqual(series.map((item) => item.label));
    const legendRect = legend.getBoundingClientRect();
    const scopeRect = scope.getBoundingClientRect();
    const itemRects = legendItems.map((item) => item.getBoundingClientRect());
    for (const rect of itemRects) {
      await expect(rect.left).toBeGreaterThanOrEqual(scopeRect.left);
      await expect(rect.right).toBeLessThanOrEqual(scopeRect.right);
      await expect(rect.top).toBeGreaterThanOrEqual(legendRect.top);
      await expect(rect.bottom).toBeLessThanOrEqual(legendRect.bottom);
    }
    for (let index = 0; index < itemRects.length; index++) {
      for (let otherIndex = index + 1; otherIndex < itemRects.length; otherIndex++) {
        const left = itemRects[index];
        const right = itemRects[otherIndex];
        const verticalOverlap = left.top < right.bottom && right.top < left.bottom;
        if (verticalOverlap) await expect(left.right).toBeLessThanOrEqual(right.left);
      }
    }

    const colorCanvas = doc.createElement("canvas");
    const colorContext = colorCanvas.getContext("2d", { willReadFrequently: true });
    if (!colorContext) throw new Error("Canvas color normalization is unavailable");
    const normalized = (value: string) => {
      colorContext.fillStyle = value;
      colorContext.fillRect(0, 0, 1, 1);
      return Array.from(colorContext.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const expectedColors: number[][] = [];
    for (const token of tokens) {
      const value = getComputedStyle(scope).getPropertyValue(token).trim();
      await expect(value, `The ${token} theme token is available`).not.toBe("");
      expectedColors.push(normalized(value));
    }
    const foreground = normalized(getComputedStyle(scope).getPropertyValue("--color-ui-foreground").trim());
    for (let index = 0; index < count; index++) {
      const swatch = legendItems[index].querySelector<HTMLElement>("[data-ui-chart-series-swatch]")!;
      await expect(normalized(getComputedStyle(swatch).backgroundColor), `${theme} legend color ${tokens[index]}`).toEqual(expectedColors[index]);
      await expect(normalized(getComputedStyle(legendItems[index]).color), `${theme} legend label foreground`).toEqual(foreground);
    }

    const parking = chart.getByTestId("focus-parking");
    parking.focus();
    await userEvent.tab();
    await expect(showValues).toHaveFocus();
    await expect(showValues.matches(":focus-visible")).toBe(true);

    const chartCanvas = scope.querySelector<HTMLCanvasElement>("[data-ui-chart] canvas")!;
    const canvasBounds = chartCanvas.getBoundingClientRect();
    await expect(canvasBounds.width).toBeGreaterThanOrEqual(200);
    await expect(canvasBounds.height).toBeGreaterThanOrEqual(150);
    const context = chartCanvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("The chart canvas context is unavailable");
    const pixels = context.getImageData(0, 0, chartCanvas.width, chartCanvas.height).data;
    for (let index = 0; index < count; index++) {
      await expect(hasColor(pixels, expectedColors[index]), `Canvas pixels contain ${tokens[index]} (${theme})`).toBe(true);
    }
    const rendered = RenderedChart.getChart(chartCanvas)!;
    await expect(rendered).toBeDefined();
    await waitFor(async () => {
      await expect(showValues.getBoundingClientRect().top, "Chart/data action lives below the chart").toBeGreaterThanOrEqual(chartCanvas.getBoundingClientRect().bottom);
      for (let index = 0; index < count; index++) {
        const points = rendered.getDatasetMeta(index).data;
        await expect(points).toHaveLength(weekdays.length);
        for (const point of points) {
          await expect(point).toBeInstanceOf(PointElement);
          if (point instanceof PointElement) await expect(point.options.radius, "Connected lines have no resting point markers").toBe(0);
        }
      }
    });

    await userEvent.keyboard("{Enter}");
    const table = chart.getByRole("table");
    await expect(table).toHaveAccessibleName(args.dense ? "Dense weekly usage values" : "Weekly usage values");
    await expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["ID", "Day", ...series.map((item) => item.label)]);
    await expect(within(table).getAllByRole("rowheader").map((header) => header.textContent)).toEqual(weekdays);
    for (let column = 0; column < count; column++) {
      const header = within(table).getAllByRole("columnheader")[column + 2];
      const swatch = header.querySelector<HTMLElement>("[data-ui-chart-series-swatch]")!;
      await expect(normalized(getComputedStyle(swatch).backgroundColor), `${theme} table header color ${tokens[column]}`).toEqual(expectedColors[column]);
      const cells = within(table).getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell")[column + 1].textContent);
      await expect(cells).toEqual(series[column].values.map((value) => `${value}%`));
      await expect(normalized(getComputedStyle(header).color), `${theme} table header foreground`).toEqual(foreground);
    }

    if (args.dense && args.width === 390) {
      const scroll = Array.from(scope.querySelectorAll<HTMLElement>("*")).find((element) =>
        element.contains(table) && /auto|scroll/.test(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth);
      await expect(scroll, "wide values remain horizontally scrollable").toBeDefined();
    }
    await expect(doc.documentElement.scrollWidth, "Scrollable table content stays inside its region").toBeLessThanOrEqual(args.width);
    const showGraph = chart.getByRole("button", { name: "Show graph" });
    showGraph.focus();
    await userEvent.keyboard(" ");
    const restoredCanvas = scope.querySelector<HTMLCanvasElement>("[data-ui-chart] canvas")!;
    await expect(restoredCanvas).toBeVisible();
    await expect(restoredCanvas.getBoundingClientRect().width).toBeGreaterThanOrEqual(200);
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

export const WeeklyPhoneLight: Story = { args: { width: 390, dense: false }, globals: { theme: "light" } };
export const WeeklyPhoneDark: Story = { ...WeeklyPhoneLight, globals: { theme: "dark" } };
export const WeeklyDesktopLight: Story = { args: { width: 1440, dense: false }, globals: { theme: "light" } };
export const WeeklyDesktopDark: Story = { ...WeeklyDesktopLight, globals: { theme: "dark" } };
export const DensePhoneLight: Story = { args: { width: 390, dense: true }, globals: { theme: "light" } };
export const DensePhoneDark: Story = { ...DensePhoneLight, globals: { theme: "dark" } };
export const DenseDesktopLight: Story = { args: { width: 1440, dense: true }, globals: { theme: "light" } };
export const DenseDesktopDark: Story = { ...DenseDesktopLight, globals: { theme: "dark" } };
