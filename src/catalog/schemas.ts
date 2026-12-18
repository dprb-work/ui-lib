import { z } from "zod";

const text = z.string().regex(/\S/u, "Expected nonblank text");
const source = z.string().regex(/^[^,\s]+(?:\s*,\s*[^,\s]+)*$/u, "Expected comma-separated source IDs");
const metric = z.strictObject({
  label: text,
  value: z.number(),
  unit: text.optional(),
  context: text.optional(),
  source: source.optional(),
  asOf: text.optional(),
  basis: text.optional(),
  prior: z.number().optional(),
  target: z.number().optional(),
  delta: z.number().optional(),
  status: text.optional(),
});
const tab = z.strictObject({ label: text, body: z.string() });
const tabs = z.strictObject({ tabs: z.array(tab).min(1) });

const axes = {
  id: text, title: text, x: text, y: text, source,
  unit: text.optional(), takeaway: text.optional(),
  min: z.number().optional(), max: z.number().optional(),
};
const records = z.array(z.strictObject({ label: text, value: z.number() })).min(1);
const view = z.enum(["histogram", "box", "density", "violin"]);
function columns(point: z.ZodNumber) {
  return {
    labels: z.array(text).min(1),
    timestamps: z.array(z.int()).optional(),
    series: z.array(z.strictObject({
      label: text, values: z.array(point.nullable()).min(1),
    })).min(1),
  };
}
const chart = z.discriminatedUnion("type", [
  z.strictObject({ ...axes, type: z.literal("bar"), records }),
  z.strictObject({
    ...axes, type: z.literal("distribution"), records,
    views: z.array(view).min(1), view: view.optional(),
  }),
  z.strictObject({ ...axes, type: z.literal("line"), ...columns(z.number()), markers: z.boolean().optional() }),
  z.strictObject({ ...axes, type: z.literal("stacked-bar"), ...columns(z.number().nonnegative()) }),
]).superRefine((data, ctx) => {
  const { min, max } = data;
  if (min !== undefined && max !== undefined && min >= max) {
    ctx.addIssue({ code: "custom", path: ["max"], message: "Maximum must exceed minimum" });
  }
  if (data.type === "distribution") {
    if (new Set(data.views).size !== data.views.length) {
      ctx.addIssue({ code: "custom", path: ["views"], message: "Views must be unique" });
    }
    if (data.view && !data.views.includes(data.view)) {
      ctx.addIssue({ code: "custom", path: ["view"], message: "Initial view must occur in views" });
    }
  }
  const outside = (value: number) =>
    (min !== undefined && value < min) || (max !== undefined && value > max);
  if ("records" in data) {
    const index = data.records.findIndex(({ value }) => outside(value));
    if (index >= 0) ctx.addIssue({ code: "custom", path: ["records", index, "value"], message: "Value outside bounds" });
    return;
  }
  validateSeries(data, ctx, outside);
});

function validateSeries(
  data: Extract<ChartProps, { series: unknown }>,
  ctx: z.RefinementCtx,
  outside: (value: number) => boolean,
) {
  const { labels, series, timestamps } = data;
  if (timestamps && timestamps.length !== labels.length) {
    ctx.addIssue({ code: "custom", path: ["timestamps"], message: "Expected one timestamp per label" });
  }
  if (new Set(series.map((item) => item.label)).size !== series.length) {
    ctx.addIssue({ code: "custom", path: ["series"], message: "Series names must be unique" });
  }
  if (series.length === 1 && series[0].label !== data.y) {
    ctx.addIssue({ code: "custom", path: ["y"], message: "Expected the single series name" });
  }
  const uneven = series.findIndex((item) => item.values.length !== labels.length);
  if (uneven >= 0) {
    ctx.addIssue({ code: "custom", path: ["series", uneven, "values"], message: "Expected one value per label" });
    return;
  }
  if (!series.some(({ values }) => values.some((value) => value !== null))) {
    ctx.addIssue({ code: "custom", path: ["series"], message: "Expected a non-missing value" });
    return;
  }
  validateBounds(data, ctx, outside);
}

function validateBounds(
  data: Extract<ChartProps, { series: unknown }>,
  ctx: z.RefinementCtx,
  outside: (value: number) => boolean,
) {
  const { labels, series } = data;
  if (data.type === "line") {
    for (const [index, item] of series.entries()) {
      const row = item.values.findIndex((value) => value !== null && outside(value));
      if (row >= 0) {
        ctx.addIssue({ code: "custom", path: ["series", index, "values", row], message: "Point outside bounds" });
        return;
      }
    }
    return;
  }
  if (outside(0)) {
    ctx.addIssue({ code: "custom", path: ["series"], message: "Stack bounds must include zero" });
  }
  for (let row = 0; row < labels.length; row++) {
    const total = series.reduce((sum, item) => sum + (item.values[row] ?? 0), 0);
    if (!Number.isFinite(total) || outside(total)) {
      ctx.addIssue({ code: "custom", path: ["labels", row], message: "Stack total must be finite and within bounds" });
      return;
    }
  }
}

export const schemas = { metric, chart, tabs, tab };
export type MetricProps = z.infer<typeof metric>;
export type ChartProps = z.infer<typeof chart>;
export type TabsProps = z.infer<typeof tabs>;
export type TabProps = z.infer<typeof tab>;
