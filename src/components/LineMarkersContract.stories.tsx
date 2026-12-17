import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chart as RenderedChart, PointElement } from "chart.js";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { CartesianChart, MultiSeriesLinePlot, type ChartSeries } from "../charts";

type MarkerArgs = { surface: "series" | "cartesian"; singleton: boolean };
const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const connectedValues = [70, 65, 60, 55, 50, 45];
const islands: ChartSeries[] = [
  { label: "Intermittent", values: [20, 30, null, 60, null, 40] },
  { label: "Connected control", values: connectedValues },
];

const meta = {
  title: "Foundations/Line markers contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  args: { surface: "series", singleton: false },
  render: ({ surface, singleton }) => (
    <section aria-label="Line marker contract" className="bg-ui-background p-4 text-ui-foreground">
      <button type="button">Outside plot</button>
      <div className="h-72 w-full max-w-3xl">
        {surface === "series" ? (
          <MultiSeriesLinePlot
            labels={singleton ? ["Mon"] : labels}
            series={singleton ? [{ label: "Only observation", values: [40] }] : islands}
            xLabel="Day"
            yLabel="Requests"
            min={0}
            max={100}
            ariaLabel="Request observations"
          />
        ) : (
          <CartesianChart
            className="h-full"
            type="line"
            records={(singleton ? ["Mon"] : labels).map((label, index) => ({ label, value: singleton ? 40 : connectedValues[index] }))}
            xLabel="Day"
            yLabel="Requests"
            min={0}
            max={100}
            ariaLabel="Request observations"
          />
        )}
      </div>
    </section>
  ),
  play: async ({ canvasElement, args }) => {
    // Browser context does not exist when the story is rendered outside Vitest.
    const { page } = await import("@vitest/browser/context");
    await page.viewport(800, 700);
    const scope = within(canvasElement).getByRole("region", { name: "Line marker contract" });
    const canvas = scope.querySelector("canvas")!;
    await expect(canvas).toBeVisible();
    await page.elementLocator(within(scope).getByRole("button", { name: "Outside plot" })).hover();
    await waitFor(() => expect(RenderedChart.getChart(canvas)).toBeDefined());
    const rendered = RenderedChart.getChart(canvas)!;
    const point = (dataset: number, index: number) => {
      const element = rendered.getDatasetMeta(dataset).data[index];
      if (!(element instanceof PointElement)) throw new Error("The line renderer has no point at the observation");
      return element;
    };

    if (args.singleton) {
      await waitFor(() => expect(point(0, 0).options.radius, "A lone observation stays visible without hover").toBeGreaterThan(0));
      return;
    }

    const connected = args.surface === "series" ? [[0, 0], [0, 1], ...labels.map((_, index) => [1, index])] : labels.map((_, index) => [0, index]);
    await waitFor(async () => {
      for (const [dataset, index] of connected) {
        await expect(point(dataset, index).options.radius, "Connected observations have no resting dots").toBe(0);
      }
      if (args.surface === "series") {
        for (const index of [3, 5]) {
          await expect(point(0, index).options.radius, "Null-separated islands, including the last point, stay visible").toBeGreaterThan(0);
        }
      }
    });

    const hoveredDatasets = args.surface === "series" ? [0, 1] : [0];
    const x = point(0, 1).x;
    const y = rendered.chartArea.top + 8;
    for (const dataset of hoveredDatasets) {
      await expect(Math.abs(point(dataset, 1).y - y), "The pointer does not need to hit an invisible point").toBeGreaterThan(15);
    }
    const bounds = canvas.getBoundingClientRect();
    await page.elementLocator(canvas).hover({ position: { x: x * bounds.width / rendered.width, y: y * bounds.height / rendered.height } });
    await waitFor(async () => {
      for (const dataset of hoveredDatasets) {
        await expect(point(dataset, 1).options.radius, "Hovering the x index reveals every series at that index").toBeGreaterThan(0);
      }
      await expect(point(0, 0).options.radius, "Other connected observations remain unmarked").toBe(0);
    });
    await page.elementLocator(within(scope).getByRole("button", { name: "Outside plot" })).hover();
    await waitFor(async () => {
      for (const [dataset, index] of connected) await expect(point(dataset, index).options.radius, "Leaving the plot removes temporary markers").toBe(0);
      if (args.surface === "series") {
        for (const index of [3, 5]) await expect(point(0, index).options.radius, "Leaving does not hide isolated observations").toBeGreaterThan(0);
      }
    });
  },
} satisfies Meta<MarkerArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SeriesSingleton: Story = { args: { surface: "series", singleton: true } };
export const SeriesNullSeparatedIslands: Story = { args: { surface: "series", singleton: false } };
export const CartesianSingleton: Story = { args: { surface: "cartesian", singleton: true } };
export const CartesianConnectedHover: Story = { args: { surface: "cartesian", singleton: false } };
