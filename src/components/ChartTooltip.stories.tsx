import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { Chart as RenderedChart } from "chart.js";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";
import { useState } from "react";

import {
  CartesianChart,
  DistributionChart,
  MultiSeriesLineChart,
  MultiSeriesLinePlot,
  StackedBarPlot,
  type ChartSeries,
  type PlotRecord,
} from "../charts";
import { Button } from "./Button";

type Point = { x: number; y: number };
type Marks = { x: number; highest: number; lowest: number };
type ClearTrigger = "leave" | "escape" | "scroll" | "resize";
type SourceChange = "series" | "compact" | "container";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const responseTime: ChartSeries[] = [
  { id: "api", label: "API", values: [182, 195, 203, 215, 240, 168, 150] },
  { id: "worker", label: "Worker", values: [64, 71, 69, 77, 85, 58, 52] },
];
const buildMinutes: PlotRecord[] = [34, 41, 38, 52, 47, 12, 9].map((value, index) => ({ label: weekdays[index], value }));
const buildStages: ChartSeries[] = [
  { id: "tests", label: "Tests", values: [18, 22, 20, 27, 24, 7, 5] },
  { id: "packaging", label: "Packaging", values: [9, 11, 10, 14, 12, 3, 2] },
];
const lastWeekResponseTime: ChartSeries[] = [
  { id: "api", label: "API", values: [176, 188, 199, 207, 231, 160, 147] },
  { id: "worker", label: "Worker", values: [61, 66, 70, 73, 80, 55, 50] },
];
const buildDurations: PlotRecord[] = [
  6.2, 7.1, 7.8, 8.4, 8.9, 9.3, 9.6, 10.1, 10.4, 10.8, 11.2, 11.5,
  11.9, 12.3, 12.8, 13.4, 14.1, 14.9, 15.8, 17.2, 18.9, 21.4, 24.8, 28.1,
].map((value, index) => ({ label: `Build ${index + 1}`, value }));

const desktop = { width: 1024, height: 900 };
const phone = { width: 390, height: 844 };
// The readout keeps this gap from its anchor mark and this margin from the viewport edges.
const anchorGapPx = 10;
const viewportMarginPx = 6;
const placementTolerancePx = 1;
const arrowTolerancePx = 1.5;
// Chart.js handles pointer input on the next animation frame; a delayed readout (500 ms) takes ~30.
const presentWithinFrames = 6;
const stillFrames = 20;
const readoutSelector = "[data-ui-chart-tooltip]";
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 });

const meta = {
  title: "Components/Chart tooltip",
  parameters: { layout: "centered" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function ResponseTimeChart({ className }: { className?: string }) {
  return (
    <MultiSeriesLineChart
      className={className}
      labels={weekdays}
      series={responseTime}
      xLabel="Day"
      yLabel="Response time"
      unit="ms"
      min={0}
      max={300}
      tableCaption="Median response time per weekday"
      ariaLabel="Median response time of the API and the worker per weekday"
    />
  );
}

function BareResponseTimePlot() {
  return (
    <MultiSeriesLinePlot
      className="w-full"
      labels={weekdays}
      series={responseTime}
      xLabel="Day"
      yLabel="Response time"
      unit="ms"
      min={0}
      max={250}
      showLegend={false}
      ariaLabel="Median response time of the API and the worker per weekday"
    />
  );
}

export const ResponseTimeByWeekday: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <section className="p-4">
      <ResponseTimeChart className="mx-auto max-w-3xl" />
    </section>
  ),
};

export const BuildMinutesByDay: Story = {
  render: () => (
    <CartesianChart
      className="h-64 w-[min(40rem,calc(100vw-2rem))]"
      type="bar"
      records={buildMinutes}
      min={0}
      max={60}
      unit="min"
      xLabel="Day"
      yLabel="Build time"
      ariaLabel="Build minutes per day this week"
    />
  ),
};

function chartHosts(canvasElement: HTMLElement): HTMLElement[] {
  return Array.from(canvasElement.querySelectorAll<HTMLElement>("[data-ui-chart]"));
}

function chartHost(canvasElement: HTMLElement): HTMLElement {
  const [host] = chartHosts(canvasElement);
  if (!host) throw new Error("The story renders no chart host");
  return host;
}

function renderedChart(host: HTMLElement) {
  const canvas = host.querySelector("canvas");
  const chart = canvas ? RenderedChart.getChart(canvas) : undefined;
  if (!canvas || !chart) throw new Error("The chart has not rendered on its canvas");
  return { canvas, chart };
}

function readouts(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(readoutSelector));
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

async function frames(count: number) {
  for (let frame = 0; frame < count; frame += 1) await nextFrame();
}

async function showViewport({ width, height }: { width: number; height: number }) {
  // Viewport control exists only in Vitest's browser runner, not Storybook's ordinary story runtime.
  const { page } = await import("@vitest/browser/context");
  await page.viewport(width, height);
  await waitFor(() => expect([window.innerWidth, window.innerHeight]).toEqual([width, height]));
  window.scrollTo(0, 0);
  // Chart.js resizes on a frame after ResizeObserver delivery.
  await frames(3);
}

function pagePoint({ x, y }: Point): Point {
  // CDP input uses top-level page coordinates; the story runs in a possibly scaled iframe.
  let point = { x, y };
  let frameWindow: Window = window;
  while (frameWindow.frameElement) {
    const frame = frameWindow.frameElement as HTMLElement;
    const rect = frame.getBoundingClientRect();
    const scale = rect.width / frame.offsetWidth;
    point = { x: rect.left + (frame.clientLeft + point.x) * scale, y: rect.top + (frame.clientTop + point.y) * scale };
    frameWindow = frameWindow.parent;
  }
  return point;
}

async function pointerTo(point: Point) {
  // Trusted pointer input through CDP exists only in Vitest's browser runner.
  const { cdp } = await import("@vitest/browser/context");
  const { x, y } = pagePoint(point);
  await cdp().send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
}

/** A client point over category `index`, inside the plot area at `yFraction` of its height. */
function pointAt(host: HTMLElement, index: number, xShift = 0, yFraction = 0.5): Point {
  const { canvas, chart } = renderedChart(host);
  const origin = canvas.getBoundingClientRect();
  const area = chart.chartArea as { top: number; bottom: number };
  return {
    x: origin.left + chart.getDatasetMeta(0).data[index].x + xShift,
    y: origin.top + area.top + (area.bottom - area.top) * yFraction,
  };
}

/** Client geometry of the marks active at `index`: their shared x, the highest top and the lowest mark. */
function activeMarks(host: HTMLElement, index: number): Marks {
  const { canvas, chart } = renderedChart(host);
  const origin = canvas.getBoundingClientRect();
  const marks = chart.data.datasets.flatMap((dataset, datasetIndex) =>
    dataset.data[index] == null ? [] : [chart.getDatasetMeta(datasetIndex).data[index]]);
  const ys = marks.map((mark) => mark.y);
  return { x: origin.left + marks[0].x, highest: origin.top + Math.min(...ys), lowest: origin.top + Math.max(...ys) };
}

async function settledRect(element: Element): Promise<DOMRect> {
  // Read the readout once its rectangle holds still for a few frames.
  let previous = element.getBoundingClientRect();
  let still = 0;
  for (let frame = 0; frame < 30 && still < 3; frame += 1) {
    await nextFrame();
    const current = element.getBoundingClientRect();
    const moved = Math.abs(current.left - previous.left) + Math.abs(current.top - previous.top)
      + Math.abs(current.width - previous.width) + Math.abs(current.height - previous.height);
    still = moved < 0.01 ? still + 1 : 0;
    previous = current;
  }
  return previous;
}

/** Moves the pointer and returns the one readout, which must be present without a delay. */
async function readoutAfterMove(point: Point): Promise<{ readout: HTMLElement; rect: DOMRect }> {
  await pointerTo(point);
  for (let frame = 0; frame < presentWithinFrames && readouts().length !== 1; frame += 1) await nextFrame();
  const shown = readouts();
  await expect(shown, `exactly one readout within ${presentWithinFrames} frames of the pointer move`).toHaveLength(1);
  return { readout: shown[0], rect: await settledRect(shown[0]) };
}

function textRuns(element: HTMLElement): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const runs: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim();
    if (text) runs.push(text);
  }
  return runs;
}

function arrowX(readout: HTMLElement, rect: DOMRect): number {
  return rect.left + parseFloat(getComputedStyle(readout, "::after").left);
}

async function expectNear(actual: number, expected: number, tolerance: number, what: string) {
  await expect(Math.abs(actual - expected), `${what}: ${actual.toFixed(2)} px, expected ${expected.toFixed(2)} px ±${tolerance}`).toBeLessThanOrEqual(tolerance);
}

function scrollExtents(host: HTMLElement) {
  const page = document.documentElement;
  return { host: [host.scrollWidth, host.scrollHeight], page: [page.scrollWidth, page.scrollHeight] };
}

async function expectAboveMarks(readout: HTMLElement, rect: DOMRect, marks: Marks) {
  await expect(readout).toHaveAttribute("data-side", "top");
  await expectNear(rect.bottom, marks.highest - anchorGapPx, placementTolerancePx, "readout bottom sits 10 px above the highest active mark");
  await expectNear(rect.left + rect.width / 2, marks.x, placementTolerancePx, "readout is centered on the active x");
  await expectNear(arrowX(readout, rect), marks.x, arrowTolerancePx, "arrow points at the active x");
}

/** GIVEN a chart host, WHEN the pointer rests on `index`, THEN one portaled readout shows `runs` above the marks. */
async function expectSharedReadout(host: HTMLElement, index: number, expectRuns: (runs: string[]) => Promise<void>) {
  const before = scrollExtents(host);
  const { readout, rect } = await readoutAfterMove(pointAt(host, index));
  await expect(host.contains(readout), "the readout renders in a portal, outside the chart host").toBe(false);
  await expect(readout).toHaveAttribute("aria-hidden", "true");
  await expect(scrollExtents(host), "showing the readout leaves host and page scroll extents unchanged").toEqual(before);
  await expectRuns(textRuns(readout));
  const marks = activeMarks(host, index);
  await expect(marks.highest - anchorGapPx - rect.height >= viewportMarginPx, "the fixture leaves room above the highest mark").toBe(true);
  await expectAboveMarks(readout, rect, marks);
}

function multiSeriesReadout(index: number, runs: string[]): Story["play"] {
  return async ({ canvasElement }) => {
    // GIVEN
    await showViewport(desktop);
    const host = chartHost(canvasElement);
    // WHEN / THEN: heading, then one row per series in series order with its formatted value.
    await expectSharedReadout(host, index, async (actual) => {
      await expect(actual).toEqual(runs);
    });
  };
}

function singleSeriesReadout(pick: (values: number[]) => number, valueText: (value: number) => string, exact: boolean): Story["play"] {
  return async ({ canvasElement }) => {
    // GIVEN
    await showViewport(desktop);
    const host = chartHost(canvasElement);
    const { chart } = renderedChart(host);
    const values = chart.data.datasets[0].data as number[];
    const index = pick(values);
    const label = String(chart.data.labels?.[index]);
    // WHEN / THEN: the active x label as heading, then the formatted value.
    await expectSharedReadout(host, index, async (actual) => {
      await expect(actual).toHaveLength(2);
      await expect(actual[0]).toBe(label);
      if (exact) await expect(actual[1]).toBe(valueText(values[index]));
      else await expect(actual[1]).toContain(valueText(values[index]));
    });
  };
}

const browserOnly = ["!dev", "!autodocs"];
// Room above the plot keeps its highest mark clear of the viewport top, so the readout stays on its default top side.
const roomAbove: Decorator = (Story) => <div className="pt-24"><Story /></div>;

export const ResponseTimeReadout: Story = {
  ...ResponseTimeByWeekday,
  // Trusted pointer input needs the browser runner.
  tags: browserOnly,
  play: multiSeriesReadout(3, ["Thu", "API", "215 ms", "Worker", "77 ms"]),
};

export const StackedBuildStagesReadout: Story = {
  tags: browserOnly,
  decorators: [roomAbove],
  render: () => (
    <StackedBarPlot
      className="w-[min(40rem,calc(100vw-2rem))]"
      labels={weekdays}
      series={buildStages}
      xLabel="Day"
      yLabel="Build time"
      unit="min"
      min={0}
      max={50}
      ariaLabel="Build minutes per stage per day, stacked"
    />
  ),
  play: multiSeriesReadout(3, ["Thu", "Tests", "27 min", "Packaging", "14 min"]),
};

export const BuildMinutesReadout: Story = {
  ...BuildMinutesByDay,
  tags: browserOnly,
  decorators: [roomAbove],
  play: singleSeriesReadout(() => 3, () => "52 min", true),
};

export const BuildDurationHistogramReadout: Story = {
  tags: browserOnly,
  decorators: [roomAbove],
  render: () => (
    <DistributionChart
      className="h-64 w-[min(40rem,calc(100vw-2rem))]"
      view="histogram"
      records={buildDurations}
      min={0}
      max={30}
      unit="min"
      yLabel="Build duration"
      ariaLabel="Distribution of build durations"
    />
  ),
  play: singleSeriesReadout((values) => values.indexOf(Math.max(...values)), (value) => numberFormat.format(value), false),
};

export const BuildDurationDensityReadout: Story = {
  ...BuildDurationHistogramReadout,
  render: () => (
    <DistributionChart
      className="h-64 w-[min(40rem,calc(100vw-2rem))]"
      view="density"
      records={buildDurations}
      min={0}
      max={30}
      unit="min"
      yLabel="Build duration"
      ariaLabel="Density of build durations"
    />
  ),
};

export const ReadoutHoldsWithinADay: Story = {
  ...ResponseTimeByWeekday,
  tags: browserOnly,
  play: async ({ canvasElement }) => {
    // GIVEN
    await showViewport(desktop);
    const host = chartHost(canvasElement);
    const { chart } = renderedChart(host);
    const points = chart.getDatasetMeta(0).data;
    const spacing = points[4].x - points[3].x;
    const first = await readoutAfterMove(pointAt(host, 3, -0.2 * spacing, 0.1));

    // WHEN the pointer moves within Thursday, across both series
    const second = await readoutAfterMove(pointAt(host, 3, 0.2 * spacing, 0.9));

    // THEN the readout holds still
    for (const side of ["left", "top", "width", "height"] as const) {
      await expectNear(second.rect[side], first.rect[side], 0.5, `readout ${side} within the same day`);
    }

    // WHEN the pointer moves to Friday
    const next = await readoutAfterMove(pointAt(host, 4));

    // THEN the readout follows the new day
    await expect(next.rect.left - first.rect.left, "the readout moves with the active day").toBeGreaterThan(spacing / 2);
  },
};

export const ReadoutClampsAtPhoneEdge: Story = {
  tags: browserOnly,
  parameters: { layout: "fullscreen" },
  render: () => <BareResponseTimePlot />,
  play: async ({ canvasElement }) => {
    // GIVEN a plot flush with both edges of a phone viewport
    await showViewport(phone);
    const host = chartHost(canvasElement);
    const viewportWidth = document.documentElement.clientWidth;

    for (const index of [0, weekdays.length - 1]) {
      // WHEN the pointer rests on the first or last day
      const { readout, rect } = await readoutAfterMove(pointAt(host, index));
      const marks = activeMarks(host, index);
      const atStart = index === 0;
      const centeredEdge = atStart ? marks.x - rect.width / 2 : marks.x + rect.width / 2;
      await expect(atStart ? centeredEdge < viewportMarginPx : centeredEdge > viewportWidth - viewportMarginPx, "a centered readout would cross the viewport margin").toBe(true);

      // THEN it stays 6 px inside the viewport while its arrow still points at the day
      if (atStart) await expectNear(rect.left, viewportMarginPx, placementTolerancePx, "readout left edge clamps to the viewport margin");
      else await expectNear(rect.right, viewportWidth - viewportMarginPx, placementTolerancePx, "readout right edge clamps to the viewport margin");
      await expectNear(arrowX(readout, rect), marks.x, arrowTolerancePx, `arrow points at ${weekdays[index]}`);
    }
  },
};

export const ReadoutFlipsBelowNearTop: Story = {
  tags: browserOnly,
  parameters: { layout: "fullscreen" },
  render: () => <BareResponseTimePlot />,
  play: async ({ canvasElement }) => {
    // GIVEN a plot at the top of the viewport whose Friday API mark nearly reaches its top
    await showViewport(desktop);
    const host = chartHost(canvasElement);
    const friday = 4;

    // WHEN the pointer rests on Friday
    const { readout, rect } = await readoutAfterMove(pointAt(host, friday));
    const marks = activeMarks(host, friday);
    await expect(marks.highest - anchorGapPx - rect.height < viewportMarginPx, "there is no room above the highest mark").toBe(true);

    // THEN it flips below the lowest active mark, still centered with its arrow at the day
    await expect(readout).toHaveAttribute("data-side", "bottom");
    await expectNear(rect.top, marks.lowest + anchorGapPx, placementTolerancePx, "readout top sits 10 px below the lowest active mark");
    await expectNear(rect.left + rect.width / 2, marks.x, placementTolerancePx, "readout is centered on the active x");
    await expectNear(arrowX(readout, rect), marks.x, arrowTolerancePx, "arrow points at the active x");
  },
};

async function expectClearedWhileStill(cause: string) {
  await waitFor(() => expect(readouts(), `${cause} removes the readout`).toHaveLength(0));
  const moves: Event[] = [];
  const record = (event: Event) => moves.push(event);
  window.addEventListener("mousemove", record, { capture: true });
  try {
    await frames(stillFrames);
  } finally {
    window.removeEventListener("mousemove", record, { capture: true });
  }
  await expect(moves, "the browser dispatched no pointer move while the pointer was still").toHaveLength(0);
  await expect(readouts(), `the readout does not reappear after ${cause} while the pointer is still`).toHaveLength(0);
}

async function pressWithKeyboard(button: HTMLElement) {
  // Trusted keyboard input exists only in Vitest's browser runner; the pointer stays where it is.
  const { userEvent: browserUser } = await import("@vitest/browser/context");
  button.focus();
  await browserUser.keyboard("{Enter}");
}

async function clear(trigger: ClearTrigger) {
  // Browser input and viewport control exist only in Vitest's browser runner.
  const { userEvent: browserUser } = await import("@vitest/browser/context");
  if (trigger === "leave") await pointerTo({ x: 4, y: 4 });
  else if (trigger === "escape") await browserUser.keyboard("{Escape}");
  else if (trigger === "scroll") window.scrollBy({ top: 60, behavior: "instant" });
  else await showViewport({ width: desktop.width - 80, height: desktop.height });
}

export const ClearsOnPointerLeave: StoryObj<Meta<{ trigger: ClearTrigger }>> = {
  tags: browserOnly,
  parameters: { layout: "fullscreen" },
  args: { trigger: "leave" },
  render: () => (
    // Room below the chart lets the page scroll while the pointer stays over the plot.
    <section className="min-h-[200vh] p-4">
      <ResponseTimeChart className="mx-auto max-w-3xl" />
    </section>
  ),
  play: async ({ canvasElement, args }) => {
    // GIVEN a readout for Thursday
    await showViewport(desktop);
    const host = chartHost(canvasElement);
    const thursday = 3;
    await readoutAfterMove(pointAt(host, thursday));

    // WHEN
    await clear(args.trigger);

    // THEN it is removed and stays removed while the pointer is still
    await expectClearedWhileStill(args.trigger);

    // WHEN a fresh pointer move reaches the chart, THEN exactly one readout returns
    await readoutAfterMove(pointAt(host, thursday, 4));
  },
};

export const ClearsOnEscape: typeof ClearsOnPointerLeave = { ...ClearsOnPointerLeave, args: { trigger: "escape" } };
export const ClearsOnPageScroll: typeof ClearsOnPointerLeave = { ...ClearsOnPointerLeave, args: { trigger: "scroll" } };
export const ClearsOnWindowResize: typeof ClearsOnPointerLeave = { ...ClearsOnPointerLeave, args: { trigger: "resize" } };

export const ClearsOnViewSwitch: Story = {
  ...ResponseTimeByWeekday,
  tags: browserOnly,
  play: async ({ canvasElement }) => {
    // GIVEN a readout for Thursday on the mounted graph view
    await showViewport(desktop);
    await readoutAfterMove(pointAt(chartHost(canvasElement), 3));

    // WHEN the keyboard switches to the values view while the pointer stays where the plot was
    await pressWithKeyboard(within(canvasElement).getByRole("button", { name: "Show values" }));

    // THEN the values table shows with no readout over it
    await expectClearedWhileStill("switching to the values view");
    await expect(within(canvasElement).getByRole("table")).toBeVisible();
  },
};

function AdjustableResponseTime() {
  const [lastWeek, setLastWeek] = useState(false);
  const [compact, setCompact] = useState(false);
  const [narrow, setNarrow] = useState(false);
  return (
    <section className="grid gap-3 p-4">
      <div className="flex gap-2">
        <Button onClick={() => setLastWeek((value) => !value)}>Show last week</Button>
        <Button onClick={() => setCompact((value) => !value)}>Compact view</Button>
        <Button onClick={() => setNarrow((value) => !value)}>Narrow panel</Button>
      </div>
      <div className={narrow ? "h-72 w-[32rem]" : "h-72 w-[48rem]"}>
        <MultiSeriesLinePlot
          compact={compact}
          className="h-full"
          plotClassName="h-full"
          labels={weekdays}
          series={lastWeek ? lastWeekResponseTime : responseTime}
          xLabel="Day"
          yLabel="Response time"
          unit="ms"
          min={0}
          max={300}
          showLegend={false}
          ariaLabel="Median response time of the API and the worker per weekday"
        />
      </div>
    </section>
  );
}

const sourceControls: Record<SourceChange, string> = {
  series: "Show last week",
  compact: "Compact view",
  container: "Narrow panel",
};

export const ClearsOnSeriesChange: StoryObj<Meta<{ change: SourceChange }>> = {
  tags: browserOnly,
  parameters: { layout: "fullscreen" },
  args: { change: "series" },
  render: () => <AdjustableResponseTime />,
  play: async ({ canvasElement, args }) => {
    // GIVEN a readout for Thursday
    await showViewport(desktop);
    const host = chartHost(canvasElement);
    const thursday = 3;
    await readoutAfterMove(pointAt(host, thursday));

    // WHEN the keyboard changes the chart's data, density or container width while the pointer stays still
    await pressWithKeyboard(within(canvasElement).getByRole("button", { name: sourceControls[args.change] }));

    // THEN it is removed and stays removed until a fresh pointer move
    await expectClearedWhileStill(`the ${args.change} change`);
    if (args.change === "compact") {
      await pointerTo(pointAt(host, thursday, 4));
      await frames(presentWithinFrames);
      await expect(readouts(), "the compact plot stays quiet after a fresh pointer move").toHaveLength(0);
    } else {
      await readoutAfterMove(pointAt(host, thursday, 4));
    }
  },
};

export const ClearsOnCompactToggle: typeof ClearsOnSeriesChange = { ...ClearsOnSeriesChange, args: { change: "compact" } };
export const ClearsOnContainerResize: typeof ClearsOnSeriesChange = { ...ClearsOnSeriesChange, args: { change: "container" } };

export const CompactSparklinesShowNoReadout: Story = {
  tags: browserOnly,
  render: () => (
    <dl className="grid grid-cols-[auto_10rem] items-center gap-x-4 gap-y-2 text-sm">
      <dt>Response time</dt>
      <dd className="h-12">
        <MultiSeriesLinePlot
          compact
          className="h-full"
          labels={weekdays}
          series={responseTime}
          xLabel="Day"
          yLabel="Response time"
          unit="ms"
          ariaLabel="Response time trend this week"
        />
      </dd>
      <dt>Build minutes</dt>
      <dd>
        <CartesianChart
          compact
          className="h-12"
          type="line"
          records={buildMinutes}
          min={0}
          max={60}
          unit="min"
          xLabel="Day"
          yLabel="Build time"
          ariaLabel="Build minutes trend this week"
        />
      </dd>
    </dl>
  ),
  play: async ({ canvasElement }) => {
    // GIVEN
    await showViewport(desktop);
    for (const host of chartHosts(canvasElement)) {
      // WHEN the pointer crosses a compact chart
      const bounds = renderedChart(host).canvas.getBoundingClientRect();
      for (const fraction of [0.3, 0.7]) {
        await pointerTo({ x: bounds.left + bounds.width * fraction, y: bounds.top + bounds.height / 2 });
        await frames(presentWithinFrames);
        // THEN no readout appears
        await expect(readouts(), `compact ${host.getAttribute("aria-label")} shows no readout`).toHaveLength(0);
      }
    }
  },
};
