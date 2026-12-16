import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chart as RenderedChart } from "chart.js";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { MultiSeriesLineChart, type ChartSeries } from "../charts";

const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const series: ChartSeries[] = [{ label: "Requests", values: [12, 20, 16, 24, 18, 30, 28] }];

function canvasGeometry(plot: HTMLElement) {
  const canvas = plot instanceof HTMLCanvasElement ? plot : plot.querySelector("canvas");
  if (!canvas) throw new Error("The public chart image contains no canvas");
  const rendered = RenderedChart.getChart(canvas);
  if (!rendered) throw new Error("The chart renderer has not initialized");
  const bounds = canvas.getBoundingClientRect();
  let top = bounds.top;
  let bottom = bounds.bottom;
  // Measure what the consumer can actually see, including any ancestor clipping.
  for (let ancestor = canvas.parentElement; ancestor; ancestor = ancestor.parentElement) {
    if (/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(ancestor).overflowY)) {
      const clip = ancestor.getBoundingClientRect();
      top = Math.max(top, clip.top + ancestor.clientTop);
      bottom = Math.min(bottom, clip.top + ancestor.clientTop + ancestor.clientHeight);
    }
  }
  const yScale = bounds.height / rendered.height;
  const xAxis = rendered.scales.x;
  const yAxis = rendered.scales.y;
  return {
    width: bounds.width,
    height: bounds.height,
    visibleHeight: Math.max(0, bottom - top),
    visibleTop: top,
    visibleBottom: bottom,
    xAxisTop: bounds.top + xAxis.top * yScale,
    xAxisBottom: bounds.top + xAxis.bottom * yScale,
    yAxisTop: bounds.top + yAxis.top * yScale,
    yAxisBottom: bounds.top + yAxis.bottom * yScale,
  };
}

const meta = {
  title: "Foundations/Multi-series line chart legend contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  render: () => (
    <section aria-label="Optional line legend comparison" className="grid grid-cols-2 items-start gap-4 bg-ui-background p-4 text-ui-foreground">
      <MultiSeriesLineChart
        labels={labels}
        series={series}
        xLabel="Day"
        yLabel="Requests"
        ariaLabel="Requests with legend"
        showLegend
      />
      <MultiSeriesLineChart
        labels={labels}
        series={series}
        xLabel="Day"
        yLabel="Requests"
        ariaLabel="Requests without legend"
        showLegend={false}
      />
    </section>
  ),
  play: async ({ canvasElement }) => {
    // Browser context exists only in browser-run tests, not ordinary Storybook rendering.
    const { page } = await import("@vitest/browser/context");
    await page.viewport(1100, 900);
    await canvasElement.ownerDocument.fonts.ready;
    const comparison = within(canvasElement).getByRole("region", { name: "Optional line legend comparison" });
    const plots = within(comparison);
    await expect(plots.getAllByRole("list", { name: "Series" })).toHaveLength(1);

    await waitFor(async () => {
      const withLegend = canvasGeometry(plots.getByRole("img", { name: "Requests with legend" }));
      const withoutLegend = canvasGeometry(plots.getByRole("img", { name: "Requests without legend" }));
      const geometry = JSON.stringify({ withLegend, withoutLegend });
      await expect(withLegend.visibleHeight, `The comparison chart is usable: ${geometry}`).toBeGreaterThan(0);
      await expect(Math.abs(withLegend.width - withoutLegend.width), "Both public charts receive equal consumer widths").toBeLessThanOrEqual(1);
      await expect(withoutLegend.visibleHeight, `Omitting the legend must not shrink the visible canvas: ${geometry}`).toBeGreaterThanOrEqual(withLegend.visibleHeight - 1);
      for (const [name, bounds] of [["with legend", withLegend], ["without legend", withoutLegend]] as const) {
        await expect(bounds.xAxisBottom - bounds.xAxisTop, `${name}: the x-axis keeps space for its labels`).toBeGreaterThan(0);
        await expect(bounds.xAxisBottom, `${name}: the x-axis label area is not clipped: ${geometry}`).toBeLessThanOrEqual(bounds.visibleBottom + 1);
        await expect(bounds.yAxisTop, `${name}: the y-axis label area starts inside the visible canvas: ${geometry}`).toBeGreaterThanOrEqual(bounds.visibleTop - 1);
        await expect(bounds.yAxisBottom, `${name}: the y-axis label area is not clipped: ${geometry}`).toBeLessThanOrEqual(bounds.visibleBottom + 1);
      }
    });
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const OmittingLegendPreservesPlot: Story = {};
