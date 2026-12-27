import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartDataset,
  type Element as ChartElement,
  type ScriptableContext,
} from "chart.js";
import { ChartColumn, ChartLine, Table2 } from "lucide-react";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "./cn";
import { ContentBlock } from "./components/ContentBlock";
import { useDataTable } from "./components/DataTable";
import { SelectInput } from "./components/Inputs";
import { usePortalContainer } from "./components/portal-context";
import { tooltipSurfaceClassName } from "./components/tooltipStyles";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement, Tooltip);

export type ChartHandle = { resize: () => void };
export type PlotRecord = { label: string; value: number };
export type DistributionView = "histogram" | "box" | "density" | "violin";
type ChartTooltipPoint = {
  raw: unknown;
  datasetIndex?: number;
  dataset?: { label?: string; borderColor?: unknown };
  element: ChartElement;
};
type ChartTooltipModel = {
  opacity: number;
  title: readonly string[];
  dataPoints: readonly ChartTooltipPoint[];
};
type ReadoutRow = { key: string; color: string; name?: string; value: string };
// Anchor coordinates are canvas CSS pixels, so the readout can be placed again after the page moves.
type ChartReadout = {
  canvas: HTMLCanvasElement;
  title: string;
  rows: readonly ReadoutRow[];
  x: number;
  top: number;
  bottom: number;
};
type ReadoutPlacement = { left: number; top: number; side: "top" | "bottom"; arrowX: number };

const READOUT_GAP_PX = 10;
const READOUT_VIEWPORT_MARGIN_PX = 6;
const READOUT_ARROW_INSET_PX = 8;

const SERIES_COLOR_TOKENS = [
  "--color-ui-series-1",
  "--color-ui-series-2",
  "--color-ui-series-3",
  "--color-ui-series-4",
  "--color-ui-series-5",
  "--color-ui-series-6",
  "--color-ui-series-7",
  "--color-ui-series-8",
  "--color-ui-series-9",
  "--color-ui-series-10",
] as const;


export type ChartPalette = {
  accent: string;
  surface: string;
  muted: string;
  foreground: string;
  grid: string;
};

const defaultPalette: ChartPalette = {
  accent: "--ui-chart-accent",
  surface: "--ui-chart-surface",
  muted: "--ui-chart-muted",
  foreground: "--ui-chart-foreground",
  grid: "--color-ui-border",
};

export type PlotProps = {
  records: readonly PlotRecord[];
  min: number;
  max: number;
  unit?: string;
  yLabel: string;
  compact?: boolean;
  className?: string;
  palette?: Partial<ChartPalette>;
  ariaLabel?: string;
};

export type CartesianChartProps = PlotProps & {
  type: "bar" | "line";
  xLabel: string;
};

const multiSeriesDefaultPalette: ChartPalette = {
  accent: "--color-ui-series-1",
  surface: "--color-ui-surface",
  muted: "--color-ui-muted-foreground",
  foreground: "--color-ui-foreground",
  grid: "--color-ui-border",
};

function cssColor(name: string, element?: Element | null): string {
  const target = element ?? document.documentElement;
  return getComputedStyle(target).getPropertyValue(name).trim();
}

function resolvedChartTheme(
  overrides?: Partial<ChartPalette>,
  element?: Element | null,
  basePalette: ChartPalette = defaultPalette,
) {
  const variables = { ...basePalette, ...overrides };
  return {
    accent: cssColor(variables.accent, element),
    surface: cssColor(variables.surface, element),
    muted: cssColor(variables.muted, element),
    foreground: cssColor(variables.foreground, element),
    grid: cssColor(variables.grid, element),
    fontFamily: cssColor("--font-sans", element) || "Inter, ui-sans-serif, system-ui, sans-serif",
  };
}

const numberFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 });

function formatValue(value: number, unit?: string) {
  const formatted = numberFormatter.format(value);
  if (!unit) return formatted;
  return unit === "%" ? `${formatted}%` : `${formatted} ${unit}`;
}

function singleValueReadout(
  canvas: HTMLCanvasElement,
  model: ChartTooltipModel,
  color: string,
  format: (value: number) => string,
): ChartReadout | null {
  return chartReadout(canvas, model, ([point]) => {
    const value = typeof point.raw === "number" ? point.raw : Number(point.raw);
    return [{ key: "value", color, value: Number.isFinite(value) ? format(value) : String(value) }];
  });
}

function seriesReadoutRows(
  points: readonly ChartTooltipPoint[],
  seriesColors: readonly string[],
  format: (value: number) => string,
): ReadoutRow[] {
  return points.map((point, index) => {
    const colorIndex = point.datasetIndex ?? index;
    const numeric = typeof point.raw === "number" ? point.raw : Number(point.raw);
    return {
      key: String(colorIndex),
      color: typeof point.dataset?.borderColor === "string" ? point.dataset.borderColor : (seriesColors[colorIndex] ?? ""),
      name: point.dataset?.label ?? "",
      value: point.raw == null || !Number.isFinite(numeric) ? "—" : format(numeric),
    };
  });
}

function chartReadout(
  canvas: HTMLCanvasElement,
  model: ChartTooltipModel,
  rows: (points: readonly ChartTooltipPoint[]) => ReadoutRow[],
): ChartReadout | null {
  if (model.opacity === 0 || model.dataPoints.length === 0) return null;
  // A bar spans from its value to its base; a point is its own extent.
  const extent = model.dataPoints.flatMap(({ element }) =>
    element instanceof BarElement ? [element.y, element.getProps(["base"], true).base] : [element.y],
  );
  return {
    canvas,
    title: model.title[0] ?? "",
    rows: rows(model.dataPoints),
    x: model.dataPoints[0].element.x,
    top: Math.min(...extent),
    bottom: Math.max(...extent),
  };
}

function placeReadout(
  anchor: { x: number; top: number; bottom: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): ReadoutPlacement {
  const roomAbove = anchor.top - READOUT_GAP_PX - size.height >= READOUT_VIEWPORT_MARGIN_PX;
  const roomBelow = anchor.bottom + READOUT_GAP_PX + size.height <= viewport.height - READOUT_VIEWPORT_MARGIN_PX;
  const side = roomAbove || !roomBelow ? "top" : "bottom";
  const left = Math.max(
    READOUT_VIEWPORT_MARGIN_PX,
    Math.min(viewport.width - READOUT_VIEWPORT_MARGIN_PX - size.width, anchor.x - size.width / 2),
  );
  return {
    left,
    top: side === "top" ? anchor.top - READOUT_GAP_PX - size.height : anchor.bottom + READOUT_GAP_PX,
    side,
    arrowX: Math.min(size.width - READOUT_ARROW_INSET_PX, Math.max(READOUT_ARROW_INSET_PX, anchor.x - left)),
  };
}

// Chart.js reports every change of the active marks, including replays after a resize. Once the reader dismisses
// the readout, it stays hidden until fresh pointer input over the canvas. Chart.destroy() reports nothing, so every
// chart rebuild clears the readout itself.
class ChartReadoutController {
  #latest: ChartReadout | null = null;
  #dismissed = false;
  readonly #show: (readout: ChartReadout | null) => void;

  constructor(show: (readout: ChartReadout | null) => void) {
    this.#show = show;
  }

  update = (readout: ChartReadout | null) => {
    this.#latest = readout;
    if (!this.#dismissed || readout === null) this.#show(readout);
  };

  dismiss = () => {
    this.#dismissed = true;
    this.#show(null);
  };

  resume = () => {
    if (!this.#dismissed) return;
    this.#dismissed = false;
    this.#show(this.#latest);
  };
}

function useChartReadout() {
  const [readout, setReadout] = useState<ChartReadout | null>(null);
  const [controller] = useState(() => new ChartReadoutController(setReadout));
  return { readout, controller };
}

function ChartReadoutLayer({ readout, onDismiss }: { readout: ChartReadout; onDismiss: () => void }) {
  const portalContainer = usePortalContainer();
  const surface = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    const canvasBox = readout.canvas.getBoundingClientRect();
    const viewport = element.ownerDocument.documentElement;
    const placement = placeReadout(
      { x: canvasBox.left + readout.x, top: canvasBox.top + readout.top, bottom: canvasBox.top + readout.bottom },
      { width: element.offsetWidth, height: element.offsetHeight },
      { width: viewport.clientWidth, height: viewport.clientHeight },
    );
    element.dataset.side = placement.side;
    element.style.left = `${placement.left}px`;
    element.style.top = `${placement.top}px`;
    element.style.setProperty("--ui-chart-tooltip-arrow-x", `${placement.arrowX}px`);
  }, [readout]);

  // Fixed placement is only true for the page position and canvas size it was measured at, so movement, a container
  // resize or hiding the canvas (a 0×0 size) dismisses it.
  useEffect(() => {
    const canvas = readout.canvas;
    const view = canvas.ownerDocument.defaultView;
    if (!view) return;
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    // ResizeObserver reports the canvas once on observe; every later report is a change.
    let observed = false;
    const resize = new ResizeObserver(() => {
      if (observed) onDismiss();
      observed = true;
    });
    resize.observe(canvas);
    view.addEventListener("keydown", dismissOnEscape);
    view.addEventListener("scroll", onDismiss, { capture: true, passive: true });
    view.addEventListener("resize", onDismiss);
    return () => {
      resize.disconnect();
      view.removeEventListener("keydown", dismissOnEscape);
      view.removeEventListener("scroll", onDismiss, { capture: true });
      view.removeEventListener("resize", onDismiss);
    };
  }, [onDismiss, readout.canvas]);

  return createPortal(
    <div
      ref={surface}
      data-ui-chart-tooltip=""
      data-state="instant-open"
      aria-hidden="true"
      className={cn(tooltipSurfaceClassName.data, "ui-tooltip-motion pointer-events-none fixed left-0 top-0")}
    >
      <span className="font-medium">{readout.title}</span>
      <span className="grid gap-0.5">
        {readout.rows.map((row) => (
          <span key={row.key} className="flex items-center gap-2 text-[0.6875rem]">
            <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
            {row.name !== undefined && <span className="min-w-0">{row.name}</span>}
            <span className="ml-auto pl-2 font-medium">{row.value}</span>
          </span>
        ))}
      </span>
    </div>,
    portalContainer ?? readout.canvas.ownerDocument.body,
  );
}

function chartA11y(ariaLabel?: string) {
  return ariaLabel ? { role: "img", "aria-label": ariaLabel } as const : { "aria-hidden": true } as const;
}

function watchTheme(render: () => void, element?: Element | null) {
  const observer = new MutationObserver(render);
  const observed = new Set<Element>([document.documentElement]);
  if (document.body) observed.add(document.body);
  let current: Element | null = element ?? null;
  while (current) {
    observed.add(current);
    current = current.parentElement;
  }
  for (const target of observed) {
    observer.observe(target, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
  }
  const media =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
  media?.addEventListener("change", render);
  return {
    disconnect() {
      observer.disconnect();
      media?.removeEventListener("change", render);
    },
  };
}

const LINE_POINT_RADIUS = 3;

function linePointRadius({ dataset, dataIndex }: ScriptableContext<"line">): number {
  const values = dataset.data;
  const connected = Number.isFinite(values[dataIndex - 1]) || Number.isFinite(values[dataIndex + 1]);
  return connected ? 0 : LINE_POINT_RADIUS;
}

export const CartesianChart = forwardRef<ChartHandle, CartesianChartProps>(function CartesianChart(props, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { readout, controller } = useChartReadout();
  const chart = useRef<Chart | undefined>(undefined);
  useImperativeHandle(ref, () => ({ resize: () => chart.current?.resize() }));

  useEffect(() => {
    function renderChart() {
      if (!canvas.current) return;
      controller.update(null);
      chart.current?.destroy();
      const palette = resolvedChartTheme(props.palette);
      chart.current = new Chart(canvas.current, {
        type: props.type,
        data: {
          labels: props.records.map((record) => record.label),
          datasets: [{
            data: props.records.map((record) => record.value),
            backgroundColor: props.type === "bar" ? palette.accent : "transparent",
            hoverBackgroundColor: props.type === "bar" ? palette.accent : "transparent",
            borderColor: palette.accent,
            borderRadius: props.type === "bar" ? 4 : undefined,
            borderSkipped: false,
            borderWidth: props.type === "bar" ? 0 : props.compact ? 2 : 2.5,
            maxBarThickness: 52,
            pointBackgroundColor: palette.accent,
            pointBorderWidth: 0,
            pointHoverBackgroundColor: palette.accent,
            pointHoverRadius: LINE_POINT_RADIUS,
            pointRadius: linePointRadius,
            clip: false,
            tension: 0.24,
          }],
        },
        options: {
          animation: false,
          maintainAspectRatio: false,
          events: props.compact ? [] : undefined,
          font: { family: palette.fontFamily, size: 12, lineHeight: 1.4 },
          interaction: { intersect: false, mode: "index" },
          layout: { padding: { top: 8, right: 8, bottom: 0, left: 4 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: false,
              external: props.compact ? undefined : ({ chart: activeChart, tooltip: model }) => {
                controller.update(singleValueReadout(activeChart.canvas, model, palette.accent, (value) => formatValue(value, props.unit)));
              },
            },
          },
          scales: {
            x: {
              border: { color: palette.grid },
              grid: { display: false },
              ticks: { color: palette.foreground, display: !props.compact, maxRotation: 0, padding: 8 },
              title: {
                display: !props.compact,
                text: props.xLabel,
                color: palette.foreground,
                font: { weight: 600 },
                padding: { top: 8 },
              },
            },
            y: {
              min: props.min,
              max: props.max,
              border: { display: false },
              grid: { color: palette.grid },
              ticks: { color: palette.foreground, display: !props.compact, padding: 8 },
              title: {
                display: !props.compact,
                text: props.unit ? `${props.yLabel} (${props.unit})` : props.yLabel,
                color: palette.foreground,
                font: { weight: 600 },
                padding: { bottom: 8 },
              },
            },
          },
        },
      });
    }

    renderChart();
    const observer = watchTheme(renderChart);
    if (!props.compact) {
      window.addEventListener("beforeprint", renderChart);
      window.addEventListener("afterprint", renderChart);
    }
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", renderChart);
      window.removeEventListener("afterprint", renderChart);
      chart.current?.destroy();
    };
  }, [controller, props.compact, props.max, props.min, props.palette, props.records, props.type, props.unit, props.xLabel, props.yLabel]);

  return (
    <div className={props.className} data-ui-chart {...chartA11y(props.ariaLabel)}>
      <canvas ref={canvas} onPointerDown={controller.resume} onPointerMove={controller.resume} />
      {readout && <ChartReadoutLayer readout={readout} onDismiss={controller.dismiss} />}
    </div>
  );
});

function sortedValues(records: readonly PlotRecord[]) {
  return records.map((record) => record.value).sort((left, right) => left - right);
}

function quantile(values: readonly number[], fraction: number) {
  if (values.length === 0) return 0;
  const position = (values.length - 1) * fraction;
  const lower = Math.floor(position);
  const remainder = position - lower;
  const upper = values[lower + 1];
  return upper === undefined ? values[lower] : values[lower] + remainder * (upper - values[lower]);
}

function densityPoints(values: readonly number[], min: number, max: number, count = 48) {
  if (values.length === 0) return [];
  const span = Math.max(Number.EPSILON, max - min);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length - 1);
  const bandwidth = Math.max(Math.sqrt(variance) * 1.06 * values.length ** -0.2, span / 100);
  return Array.from({ length: count }, (_, index) => {
    const value = min + span * index / Math.max(1, count - 1);
    const density = values.reduce((sum, sample) => {
      const distance = (value - sample) / bandwidth;
      return sum + Math.exp(-0.5 * distance ** 2);
    }, 0) / (values.length * bandwidth * Math.sqrt(2 * Math.PI));
    return { value, density };
  });
}

function histogramRecords(values: readonly number[], min: number, max: number) {
  const binCount = Math.max(4, Math.min(20, Math.ceil(Math.log2(Math.max(1, values.length)) + 1)));
  const span = Math.max(Number.EPSILON, max - min);
  const width = span / binCount;
  const counts = Array.from({ length: binCount }, () => 0);
  for (const value of values) {
    const index = Math.min(binCount - 1, Math.max(0, Math.floor((value - min) / width)));
    counts[index] += 1;
  }
  return counts.map((value, index) => ({
    label: `${(min + width * index).toPrecision(4)}–${(min + width * (index + 1)).toPrecision(4)}`,
    value,
  }));
}

const HistogramChart = forwardRef<ChartHandle, PlotProps>(function HistogramChart(props, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { readout, controller } = useChartReadout();
  const chart = useRef<Chart | undefined>(undefined);
  useImperativeHandle(ref, () => ({ resize: () => chart.current?.resize() }));

  useEffect(() => {
    function renderChart() {
      if (!canvas.current) return;
      controller.update(null);
      chart.current?.destroy();
      const records = histogramRecords(sortedValues(props.records), props.min, props.max);
      const palette = resolvedChartTheme(props.palette);
      chart.current = new Chart(canvas.current, {
        type: "bar",
        data: {
          labels: records.map((record) => record.label),
          datasets: [{
            data: records.map((record) => record.value),
            backgroundColor: palette.accent,
            hoverBackgroundColor: palette.accent,
            borderRadius: 3,
            borderSkipped: false,
            borderWidth: 0,
            maxBarThickness: 52,
          }],
        },
        options: {
          animation: false,
          maintainAspectRatio: false,
          events: props.compact ? [] : undefined,
          font: { family: palette.fontFamily, size: 12, lineHeight: 1.4 },
          interaction: { intersect: false, mode: "index" },
          layout: { padding: { top: 8, right: 8, bottom: 0, left: 4 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: false,
              external: props.compact ? undefined : ({ chart: activeChart, tooltip: model }) => {
                controller.update(singleValueReadout(activeChart.canvas, model, palette.accent, (value) => `${formatValue(value)} observation${value === 1 ? "" : "s"}`));
              },
            },
          },
          scales: {
            x: {
              border: { color: palette.grid },
              grid: { display: false },
              ticks: { color: palette.muted, display: !props.compact, maxRotation: 0, maxTicksLimit: 8, padding: 8 },
              title: {
                display: !props.compact,
                text: props.unit ? `${props.yLabel} (${props.unit})` : props.yLabel,
                color: palette.foreground,
                font: { weight: 600 },
                padding: { top: 8 },
              },
            },
            y: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: palette.grid },
              ticks: { color: palette.muted, display: !props.compact, padding: 8, precision: 0 },
              title: {
                display: !props.compact,
                text: "Frequency",
                color: palette.foreground,
                font: { weight: 600 },
                padding: { bottom: 8 },
              },
            },
          },
        },
      });
    }
    renderChart();
    const observer = watchTheme(renderChart);
    return () => { observer.disconnect(); chart.current?.destroy(); };
  }, [controller, props.compact, props.max, props.min, props.palette, props.records, props.unit, props.yLabel]);

  return (
    <div className={props.className} data-ui-chart {...chartA11y(props.ariaLabel)}>
      <canvas ref={canvas} onPointerDown={controller.resume} onPointerMove={controller.resume} />
      {readout && <ChartReadoutLayer readout={readout} onDismiss={controller.dismiss} />}
    </div>
  );
});

const DensityChart = forwardRef<ChartHandle, PlotProps>(function DensityChart(props, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { readout, controller } = useChartReadout();
  const chart = useRef<Chart | undefined>(undefined);
  useImperativeHandle(ref, () => ({ resize: () => chart.current?.resize() }));

  useEffect(() => {
    function renderChart() {
      if (!canvas.current) return;
      controller.update(null);
      chart.current?.destroy();
      const records = densityPoints(sortedValues(props.records), props.min, props.max);
      const palette = resolvedChartTheme(props.palette);
      chart.current = new Chart(canvas.current, {
        type: "line",
        data: {
          labels: records.map((record) => record.value.toPrecision(4)),
          datasets: [{
            data: records.map((record) => record.density),
            backgroundColor: "transparent",
            borderColor: palette.accent,
            borderWidth: props.compact ? 2 : 2.5,
            pointRadius: 0,
            pointHoverRadius: 3,
            tension: 0.32,
          }],
        },
        options: {
          animation: false,
          maintainAspectRatio: false,
          events: props.compact ? [] : undefined,
          font: { family: palette.fontFamily, size: 12, lineHeight: 1.4 },
          interaction: { intersect: false, mode: "index" },
          layout: { padding: { top: 8, right: 8, bottom: 0, left: 4 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: false,
              external: props.compact ? undefined : ({ chart: activeChart, tooltip: model }) => {
                controller.update(singleValueReadout(activeChart.canvas, model, palette.accent, (value) => `Density ${formatValue(value)}`));
              },
            },
          },
          scales: {
            x: {
              border: { color: palette.grid },
              grid: { display: false },
              ticks: { color: palette.muted, display: !props.compact, maxRotation: 0, maxTicksLimit: 8, padding: 8 },
              title: {
                display: !props.compact,
                text: props.unit ? `${props.yLabel} (${props.unit})` : props.yLabel,
                color: palette.foreground,
                font: { weight: 600 },
                padding: { top: 8 },
              },
            },
            y: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: palette.grid },
              ticks: { color: palette.muted, display: !props.compact, padding: 8 },
              title: {
                display: !props.compact,
                text: "Density",
                color: palette.foreground,
                font: { weight: 600 },
                padding: { bottom: 8 },
              },
            },
          },
        },
      });
    }
    renderChart();
    const observer = watchTheme(renderChart);
    return () => { observer.disconnect(); chart.current?.destroy(); };
  }, [controller, props.compact, props.max, props.min, props.palette, props.records, props.unit, props.yLabel]);

  return (
    <div className={props.className} data-ui-chart {...chartA11y(props.ariaLabel)}>
      <canvas ref={canvas} onPointerDown={controller.resume} onPointerMove={controller.resume} />
      {readout && <ChartReadoutLayer readout={readout} onDismiss={controller.dismiss} />}
    </div>
  );
});

function scaledX(value: number, min: number, max: number) {
  const span = Math.max(Number.EPSILON, max - min);
  return 5 + ((value - min) / span) * 90;
}

function formatRange(value: number, unit?: string) {
  return `${value.toPrecision(4)}${unit ? ` ${unit}` : ""}`;
}

const BoxPlot = forwardRef<ChartHandle, PlotProps>(function BoxPlot(props, ref) {
  useImperativeHandle(ref, () => ({ resize: () => undefined }));
  const stats = useMemo(() => {
    const values = sortedValues(props.records);
    const fallback = values[0] ?? props.min;
    return {
      min: scaledX(values[0] ?? fallback, props.min, props.max),
      q1: scaledX(quantile(values, 0.25), props.min, props.max),
      median: scaledX(quantile(values, 0.5), props.min, props.max),
      medianValue: quantile(values, 0.5),
      q3: scaledX(quantile(values, 0.75), props.min, props.max),
      max: scaledX(values.at(-1) ?? fallback, props.min, props.max),
    };
  }, [props.max, props.min, props.records]);
  return (
    <div className={props.className} data-ui-chart {...chartA11y(props.ariaLabel)}>
      <svg data-ui-distribution-svg viewBox="0 0 100 40" preserveAspectRatio="none">
        <line className="box-whisker" x1={stats.min} y1="20" x2={stats.max} y2="20" />
        <line className="box-whisker" x1={stats.min} y1="14" x2={stats.min} y2="26" />
        <line className="box-whisker" x1={stats.max} y1="14" x2={stats.max} y2="26" />
        <rect className="box-body" x={stats.q1} y="9" width={Math.max(0, stats.q3 - stats.q1)} height="22" />
        <line className="box-median" x1={stats.median} y1="9" x2={stats.median} y2="31" />
      </svg>
      {!props.compact && <p className="distribution-range" data-ui-distribution-range><span>{formatRange(props.min, props.unit)}</span><span>Median {formatRange(stats.medianValue, props.unit)}</span><span>{formatRange(props.max, props.unit)}</span></p>}
    </div>
  );
});

const ViolinPlot = forwardRef<ChartHandle, PlotProps>(function ViolinPlot(props, ref) {
  useImperativeHandle(ref, () => ({ resize: () => undefined }));
  const points = useMemo(() => {
    const density = densityPoints(sortedValues(props.records), props.min, props.max);
    const peak = Math.max(...density.map((point) => point.density)) || 1;
    const upper = density.map((point) => `${scaledX(point.value, props.min, props.max)},${20 - point.density / peak * 14}`);
    const lower = [...density].reverse().map((point) => `${scaledX(point.value, props.min, props.max)},${20 + point.density / peak * 14}`);
    return [...upper, ...lower].join(" ");
  }, [props.max, props.min, props.records]);
  return (
    <div className={props.className} data-ui-chart {...chartA11y(props.ariaLabel)}>
      <svg data-ui-distribution-svg viewBox="0 0 100 40" preserveAspectRatio="none">
        <line className="violin-axis" x1="5" y1="20" x2="95" y2="20" />
        <polygon className="violin-body" points={points} />
      </svg>
      {!props.compact && <p className="distribution-range" data-ui-distribution-range><span>{formatRange(props.min, props.unit)}</span><span>{formatRange(props.max, props.unit)}</span></p>}
    </div>
  );
});

export type DistributionChartProps = PlotProps & { view: DistributionView };

export const DistributionChart = forwardRef<ChartHandle, DistributionChartProps>(function DistributionChart({ view, ...props }, ref) {
  const Component = view === "histogram" ? HistogramChart : view === "box" ? BoxPlot : view === "density" ? DensityChart : ViolinPlot;
  return <Component ref={ref} {...props} />;
});

export type ChartSeries = {
  id?: string;
  label: string;
  values: readonly (number | null)[];
  color?: string;
};

export type SeriesPlotProps = {
  labels: readonly string[];
  series: readonly ChartSeries[];
  xLabel: string;
  yLabel: string;
  unit?: string;
  min?: number;
  max?: number;
  compact?: boolean;
  showLegend?: boolean;
  legendLabel?: string;
  formatValue?: (value: number) => string;
  className?: string;
  plotClassName?: string;
  legendClassName?: string;
  palette?: Partial<ChartPalette>;
  ariaLabel?: string;
};

export type SeriesChartView = "graph" | "values";

export type ChartTimeRange = "day" | "week" | "month" | "all";

export type SeriesChartProps = SeriesPlotProps & {
  id?: string;
  tableCaption?: string;
  view?: SeriesChartView;
  defaultView?: SeriesChartView;
  onViewChange?: (view: SeriesChartView) => void;
  graphActions?: ReactNode;
  forceMount?: boolean;
  tableClassName?: string;
  /** Epoch milliseconds, one per label in the same order; enables the time-range presets. */
  timestamps?: readonly number[];
  defaultTimeRange?: ChartTimeRange;
};

type SeriesPlotKind = "line" | "stackedBar";

function seriesCssColor(item: ChartSeries, index: number): string {
  const spec = item.color ?? SERIES_COLOR_TOKENS[index % SERIES_COLOR_TOKENS.length];
  return spec.startsWith("--") ? `var(${spec})` : spec;
}

function resolveSeriesPaint(item: ChartSeries, index: number, element: Element | null): string {
  const spec = item.color ?? SERIES_COLOR_TOKENS[index % SERIES_COLOR_TOKENS.length];
  return spec.startsWith("--") ? cssColor(spec, element) : spec;
}

function seriesDataset(
  kind: SeriesPlotKind,
  item: ChartSeries,
  color: string,
  compact: boolean,
): ChartDataset<"bar" | "line", (number | null)[]> {
  if (kind === "stackedBar") {
    // The tooltip marker reads borderColor, so bars carry their fill there too.
    return {
      label: item.label,
      data: [...item.values],
      backgroundColor: color,
      borderColor: color,
      borderWidth: 0,
      maxBarThickness: 48,
    };
  }
  return {
    label: item.label,
    data: [...item.values],
    backgroundColor: "transparent",
    borderColor: color,
    borderWidth: compact ? 2 : 2.5,
    pointBackgroundColor: color,
    pointBorderWidth: 0,
    pointHoverBackgroundColor: color,
    pointHoverRadius: LINE_POINT_RADIUS,
    pointRadius: linePointRadius,
    clip: false,
    tension: 0.24,
  };
}

const SeriesPlot = forwardRef<ChartHandle, SeriesPlotProps & { kind: SeriesPlotKind }>(
  function SeriesPlot(props, ref) {
    const {
      kind,
      labels,
      series,
      xLabel,
      yLabel,
      unit,
      min,
      max,
      compact = false,
      showLegend,
      legendLabel = "Series",
      formatValue: customFormat,
      className,
      plotClassName,
      legendClassName,
      palette: paletteOverrides,
      ariaLabel,
    } = props;
    const host = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const { readout, controller } = useChartReadout();
    const chart = useRef<Chart | undefined>(undefined);
    useImperativeHandle(ref, () => ({ resize: () => chart.current?.resize() }));

    const shouldShowLegend = (showLegend ?? !compact) && series.length > 0;

    useEffect(() => {
      function renderChart() {
        const canvasElement = canvas.current;
        if (!canvasElement) return;
        // Skip Chart.js instantiation in non-canvas test environments like jsdom.
        if (!canvasElement.getContext("2d")) return;
        controller.update(null);
        chart.current?.destroy();

        const scopeElement = host.current ?? canvasElement;
        const palette = resolvedChartTheme(paletteOverrides, scopeElement, multiSeriesDefaultPalette);
        const resolvedColors = series.map((item, index) => resolveSeriesPaint(item, index, scopeElement));
        const format = customFormat ?? ((value: number) => formatValue(value, unit));
        const stacked = kind === "stackedBar";

        chart.current = new Chart(canvasElement, {
          type: stacked ? "bar" : "line",
          data: {
            labels: [...labels],
            datasets: series.map((item, index) =>
              seriesDataset(kind, item, resolvedColors[index] || palette.accent, compact),
            ),
          },
          options: {
            animation: false,
            maintainAspectRatio: false,
            events: compact ? [] : undefined,
            font: { family: palette.fontFamily, size: 12, lineHeight: 1.4 },
            interaction: { intersect: false, mode: "index" },
            layout: { padding: { top: 8, right: 8, bottom: 0, left: 4 } },
            plugins: {
              legend: { display: false },
              tooltip: {
                enabled: false,
                external: compact
                  ? undefined
                  : ({ chart: activeChart, tooltip: model }) => {
                      controller.update(
                        chartReadout(activeChart.canvas, model, (points) => seriesReadoutRows(points, resolvedColors, format)),
                      );
                    },
              },
            },
            scales: {
              x: {
                stacked,
                border: { color: palette.grid },
                grid: { display: false },
                ticks: {
                  color: palette.foreground,
                  display: !compact,
                  autoSkip: true,
                  autoSkipPadding: 12,
                  maxRotation: 0,
                  padding: 6,
                },
                title: {
                  display: !compact,
                  text: xLabel,
                  color: palette.foreground,
                  font: { weight: 600 },
                  padding: { top: 6 },
                },
              },
              y: {
                stacked,
                min,
                max,
                border: { display: false },
                grid: { color: palette.grid },
                ticks: {
                  color: palette.foreground,
                  display: !compact,
                  maxTicksLimit: 6,
                  padding: 6,
                },
                title: {
                  display: !compact,
                  text: unit ? `${yLabel} (${unit})` : yLabel,
                  color: palette.foreground,
                  font: { weight: 600 },
                  padding: { bottom: 6 },
                },
              },
            },
          },
        });
      }

      renderChart();
      const observer = watchTheme(renderChart, host.current);
      if (!compact) {
        window.addEventListener("beforeprint", renderChart);
        window.addEventListener("afterprint", renderChart);
      }
      return () => {
        observer.disconnect();
        window.removeEventListener("beforeprint", renderChart);
        window.removeEventListener("afterprint", renderChart);
        chart.current?.destroy();
      };
    }, [compact, controller, customFormat, kind, labels, max, min, paletteOverrides, series, unit, xLabel, yLabel]);

    return (
      <div ref={host} className={cn("flex min-w-0 flex-col gap-3", className)} data-ui-multi-series-plot="">
        {shouldShowLegend && (
          <ul
            data-ui-chart-legend=""
            aria-label={legendLabel}
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ui-foreground",
              kind === "stackedBar" && "order-last",
              legendClassName,
            )}
          >
            {series.map((item, index) => (
              <li
                key={item.id ?? `${item.label}-${index}`}
                data-ui-chart-legend-item=""
                className="inline-flex items-center gap-2 text-ui-foreground"
              >
                <span
                  data-ui-chart-series-swatch=""
                  aria-hidden="true"
                  className="inline-block size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seriesCssColor(item, index) }}
                />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        )}
        <div
          className={cn("w-full min-w-0", compact ? "h-full" : "h-64 sm:h-72", plotClassName)}
          data-ui-chart
          {...chartA11y(ariaLabel)}
        >
          <canvas
            ref={canvas}
            className="block max-w-full"
            onPointerDown={controller.resume}
            onPointerMove={controller.resume}
          />
          {readout && <ChartReadoutLayer readout={readout} onDismiss={controller.dismiss} />}
        </div>
      </div>
    );
  },
);

export const MultiSeriesLinePlot = forwardRef<ChartHandle, SeriesPlotProps>(function MultiSeriesLinePlot(props, ref) {
  return <SeriesPlot ref={ref} kind="line" {...props} />;
});

export const StackedBarPlot = forwardRef<ChartHandle, SeriesPlotProps>(function StackedBarPlot(props, ref) {
  return <SeriesPlot ref={ref} kind="stackedBar" {...props} />;
});

const HOUR_MS = 60 * 60 * 1000;

const timeRangeWindowMs = {
  day: 24 * HOUR_MS,
  week: 7 * 24 * HOUR_MS,
  month: 30 * 24 * HOUR_MS,
} as const satisfies Record<Exclude<ChartTimeRange, "all">, number>;

const timeRangeOptions = [
  { value: "month", label: "Last month", shortLabel: "1M" },
  { value: "week", label: "Last week", shortLabel: "1W" },
  { value: "day", label: "Last 24 hours", shortLabel: "1D" },
  { value: "all", label: "All", shortLabel: "All" },
] as const satisfies readonly { value: ChartTimeRange; label: string; shortLabel: string }[];

type TimeRangeWindow = {
  range: ChartTimeRange;
  offersAll: boolean;
  labels: readonly string[];
  series: readonly ChartSeries[];
};

/** Keeps the points inside the range, anchored at the latest timestamp rather than the wall clock. */
function timeRangeWindow(
  labels: readonly string[],
  series: readonly ChartSeries[],
  timestamps: readonly number[],
  requested: ChartTimeRange | undefined,
): TimeRangeWindow {
  let earliest = Infinity;
  let latest = -Infinity;
  for (const timestamp of timestamps) {
    earliest = Math.min(earliest, timestamp);
    latest = Math.max(latest, timestamp);
  }
  // "All" is offered only when "Last month" would drop a point; otherwise both show the same points.
  const offersAll = latest - earliest >= timeRangeWindowMs.month;
  const widest = offersAll ? "all" : "month";
  const range = requested === undefined || requested === "all" ? widest : requested;
  if (range === "all") return { range, offersAll, labels, series };

  const start = latest - timeRangeWindowMs[range];
  const kept = timestamps.flatMap((timestamp, index) => (timestamp > start ? [index] : []));
  return {
    range,
    offersAll,
    labels: kept.map((index) => labels[index]),
    series: series.map((item) => ({ ...item, values: kept.map((index) => item.values[index] ?? null) })),
  };
}

function ChartTimeRangeMenu({
  offersAll,
  value,
  onValueChange,
}: {
  offersAll: boolean;
  value: ChartTimeRange;
  onValueChange: (range: ChartTimeRange) => void;
}) {
  return (
    <SelectInput label="Time range" density="compact" appearance="line" value={value} fitOptions
      className="h-8 pl-2 text-ui-foreground pointer-coarse:h-11"
      onValueChange={(next) => onValueChange(timeRangeOptions[timeRangeOptions.findIndex((option) => option.value === next)].value)}
      options={timeRangeOptions.filter((option) => offersAll || option.value !== "all").map((option) => ({ value: option.value, label: option.shortLabel, ariaLabel: option.label }))} />
  );
}

const SeriesChart = forwardRef<ChartHandle, SeriesChartProps & { kind: SeriesPlotKind }>(
  function SeriesChart(props, ref) {
    const {
      kind,
      id,
      labels,
      series,
      xLabel,
      yLabel,
      unit,
      min,
      max,
      compact = false,
      showLegend,
      legendLabel,
      formatValue: customFormat,
      className,
      plotClassName,
      legendClassName,
      palette,
      ariaLabel,
      tableCaption,
      view: controlledView,
      defaultView = "graph",
      onViewChange,
      graphActions,
      forceMount = true,
      tableClassName,
      timestamps,
      defaultTimeRange,
    } = props;
    if (timestamps && timestamps.length !== labels.length) {
      throw new RangeError(`Chart timestamps (${timestamps.length}) must match its labels (${labels.length}).`);
    }

    const [uncontrolledView, setUncontrolledView] = useState<SeriesChartView>(defaultView);
    const activeView = controlledView ?? uncontrolledView;
    const [timeRange, setTimeRange] = useState<ChartTimeRange | undefined>(defaultTimeRange);
    const plotRef = useRef<ChartHandle>(null);
    useImperativeHandle(ref, () => ({ resize: () => plotRef.current?.resize() }));

    const timeWindow = useMemo(
      () => (timestamps ? timeRangeWindow(labels, series, timestamps, timeRange) : undefined),
      [labels, series, timestamps, timeRange],
    );
    const shownLabels = timeWindow?.labels ?? labels;
    const shownSeries = timeWindow?.series ?? series;
    const yTitle = unit ? `${yLabel} (${unit})` : yLabel;
    const resolvedTableCaption = tableCaption ?? `${yTitle} exact values`;
    const Plot = kind === "stackedBar" ? StackedBarPlot : MultiSeriesLinePlot;

    function handleViewChange(next: SeriesChartView) {
      if (controlledView === undefined) {
        setUncontrolledView(next);
      }
      onViewChange?.(next);
      if (next === "graph") {
        requestAnimationFrame(() => plotRef.current?.resize());
      }
    }

    const graphIcon = kind === "stackedBar" ? <ChartColumn aria-hidden="true" /> : <ChartLine aria-hidden="true" />;
    const { rows, copyText } = useMemo(() => {
      const format = customFormat ?? ((value: number) => formatValue(value, unit));
      const headers = [xLabel, ...shownSeries.map((item) => item.label)];
      const rows = shownLabels.map((label, index) => [
        label,
        ...shownSeries.map((item) => {
          const value = item.values[index];
          return value == null || !Number.isFinite(value) ? { text: "—" } : { text: format(value), value };
        }),
      ]);
      const lines = rows.map((row) => row.map((cell) => typeof cell === "string" ? cell : cell.text).join("\t"));
      return { rows, copyText: [headers.join("\t"), ...lines].join("\n") };
    }, [shownLabels, shownSeries, xLabel, customFormat, unit]);
    const data = useDataTable({
      caption: resolvedTableCaption,
      headers: [xLabel, ...shownSeries.map((item, index) => ({
        text: item.label,
        content: (
          <span className="inline-flex items-baseline gap-1.5">
            <span data-ui-chart-series-swatch="" aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: seriesCssColor(item, index) }} />
            {item.label}
          </span>
        ),
      }))],
      rows,
      rowHeaders: true,
      tableClassName,
    });

    return (
      <ContentBlock
        id={id}
        label={ariaLabel ?? yLabel}
        title={yTitle}
        icon={graphIcon}
        className={className}
        expansion={activeView === "graph" ? "zoom" : "scroll"}
        metadata={activeView === "values" ? data.metadata : undefined}
        controls={(mode) => {
          const range = timeWindow && <ChartTimeRangeMenu offersAll={timeWindow.offersAll} value={timeWindow.range} onValueChange={setTimeRange} />;
          return activeView === "values" ? data.controls(mode, range) : range;
        }}
        actions={[
          {
            kind: "button",
            label: activeView === "graph" ? "Show values" : "Show graph",
            icon: activeView === "graph" ? <Table2 aria-hidden="true" /> : graphIcon,
            onSelect: () => handleViewChange(activeView === "graph" ? "values" : "graph"),
          },
          { kind: "copy", label: "Copy values", text: copyText },
        ]}
        data-ui-multi-series-chart=""
      >
        <div className="flex h-[23rem] min-h-0 min-w-0 flex-col in-data-[content-block-viewport=expanded]:h-full">
          {(forceMount || activeView === "graph") && (
            <div hidden={activeView !== "graph"} className="relative flex min-h-0 flex-1 flex-col p-3">
              <Plot
                ref={plotRef}
                labels={shownLabels}
                series={shownSeries}
                xLabel={xLabel}
                yLabel={yLabel}
                unit={unit}
                min={min}
                max={max}
                compact={compact}
                showLegend={showLegend}
                legendLabel={legendLabel}
                formatValue={customFormat}
                className="min-h-0 flex-1"
                plotClassName={cn("h-full min-h-0 flex-1 sm:h-full", plotClassName)}
                legendClassName={legendClassName}
                palette={palette}
                ariaLabel={ariaLabel}
              />
              {graphActions}
            </div>
          )}
          {(forceMount || activeView === "values") && (
            <div hidden={activeView !== "values"} className="flex min-h-0 flex-1 flex-col overflow-auto">
              {data.viewport}
            </div>
          )}
        </div>
      </ContentBlock>
    );
  },
);

export const MultiSeriesLineChart = forwardRef<ChartHandle, SeriesChartProps>(function MultiSeriesLineChart(props, ref) {
  return <SeriesChart ref={ref} kind="line" {...props} />;
});

export const StackedBarChart = forwardRef<ChartHandle, SeriesChartProps>(function StackedBarChart(props, ref) {
  return <SeriesChart ref={ref} kind="stackedBar" {...props} />;
});
