import { useMemo, useState } from "react";
import { ChartColumn, ChartLine, Table2 } from "lucide-react";
import { cn } from "../../cn";
import { useDataTable } from "../../components/DataTable";
import { ChatBlock } from "./ChatBlock";

const LINE_POINT_RADIUS = 1.5;

export type ChartPoint = { label: string; value: number };
export type ChartOutputProps = {
  title: string;
  points: ChartPoint[];
  unit: string;
  type?: "bar" | "line";
  markers?: boolean;
};
export function ChartOutput({
  title,
  points,
  unit,
  type = "bar",
  markers = false,
}: ChartOutputProps) {
  const [table, setTable] = useState(false);
  const valid = useMemo(() => points.filter((point) => Number.isFinite(point.value)), [points]);
  const rows = useMemo(
    () => table ? valid.map(({ label, value }) => [label, { text: `${value} ${unit}`, value }]) : [],
    [table, valid, unit],
  );
  const data = useDataTable({
    caption: `${title} data`,
    headers: ["Label", "Value"],
    rows,
  });
  const values = valid.map((point) => point.value);
  const observedMinimum = values.length ? Math.min(...values) : 0;
  const observedMaximum = values.length ? Math.max(...values) : 0;
  const minimum =
    observedMinimum === observedMaximum && observedMinimum === 0
      ? -1
      : Math.min(0, observedMinimum);
  const maximum =
    observedMinimum === observedMaximum && observedMaximum === 0
      ? 1
      : Math.max(0, observedMaximum);
  const range = maximum - minimum;
  const yFor = (value: number) => 10 + ((maximum - value) / range) * 80;
  const baseline = yFor(0);
  const pointSpacing = valid.length > 1 ? 84 / (valid.length - 1) : 0;
  const plotted = valid.map((point, index) => ({
    label: point.label,
    x: valid.length === 1 ? 50 : 8 + index * pointSpacing,
    y: yFor(point.value),
  }));
  const coordinates = plotted.map(({ x, y }) => `${x},${y}`).join(" ");
  const chartIcon =
    type === "line" ? (
      <ChartLine aria-hidden="true" />
    ) : (
      <ChartColumn aria-hidden="true" />
    );
  return (
    <ChatBlock
      title={title}
      controls={table ? data.controls : null}
      metadata={table ? data.metadata : undefined}
      icon={chartIcon}
      actions={[
        {
          kind: "button",
          label: table ? "Show chart" : "Show table",
          icon: table ? chartIcon : <Table2 aria-hidden="true" />,
          onSelect: () => setTable((current) => !current),
        },
      ]}
      expansion={table ? "scroll" : "zoom"}
    >
      <div className="flex h-[calc(17.5rem-var(--table-extra-height,0rem))] min-h-0 flex-col in-data-[content-block-viewport=expanded]:h-full">
        {table && data.viewport}
        {!table && valid.length === 0 && (
          <p className="text-sm text-ui-muted-foreground">
            No finite values to chart.
          </p>
        )}
        {!table && valid.length > 0 && (
          <figure className="min-h-0 flex-1">
            <svg
              viewBox="0 0 100 100"
              role="img"
              aria-label={`${title} chart`}
              className="h-full w-full overflow-visible"
            >
              {type === "bar" ? (
                valid.map((point, index) => {
                  const x =
                    valid.length === 1
                      ? 42
                      : 8 +
                        (index * 84) / valid.length +
                        (84 / valid.length) * 0.15;
                  const width =
                    valid.length === 1 ? 16 : (84 / valid.length) * 0.7;
                  const y = yFor(point.value);
                  return (
                    <rect
                      key={point.label}
                      x={x}
                      y={Math.min(y, baseline)}
                      width={width}
                      height={Math.abs(baseline - y)}
                      className="fill-ui-accent"
                    />
                  );
                })
              ) : (
                <>
                  <polyline
                    points={coordinates}
                    fill="none"
                    className="stroke-ui-accent"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                  {plotted.map((point, index) => {
                    const left = index === 0 ? 0 : point.x - pointSpacing / 2;
                    const right = index === plotted.length - 1 ? 100 : point.x + pointSpacing / 2;
                    return (
                      <g key={point.label} className="group/point">
                        <circle
                          cx={point.x}
                          cy={point.y}
                          r={LINE_POINT_RADIUS}
                          className={cn("fill-ui-accent", !markers && plotted.length > 1 && "invisible group-hover/point:visible")}
                        />
                        {/* The whole x interval reveals its point, not just the dot's hit area. */}
                        <rect x={left} y={0} width={right - left} height={100} fill="transparent" />
                      </g>
                    );
                  })}
                </>
              )}
              <text
                x="2"
                y="12"
                className="fill-ui-foreground text-[5px]"
              >
                {maximum} {unit}
              </text>
              <text
                x="2"
                y="94"
                className="fill-ui-foreground text-[5px]"
              >
                {minimum} {unit}
              </text>
            </svg>
          </figure>
        )}
      </div>
    </ChatBlock>
  );
}
