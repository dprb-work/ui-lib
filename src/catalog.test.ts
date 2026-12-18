// @vitest-environment node
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { expect, expectTypeOf, test } from "vitest";

import {
  CatalogError, normalizeMdc, propsFromDirective, schemas,
  type ChartProps, type MetricProps, type TabProps, type TabsProps,
} from "./catalog";
import examples from "./test/fixtures/catalog.md?raw";

const parser = unified().use(remarkParse).use(remarkDirective).use(remarkGfm);
const sections = examples.split(/^# /m);

function example(name: string) {
  const section = sections.find((part) => part.startsWith(`${name}\n`));
  if (!section) throw new Error(`Missing catalog example: ${name}`);
  return section.slice(name.length).trim();
}

function decode(name: string) {
  const source = normalizeMdc(example(name));
  const [node] = parser.parse(source).children;
  if (node?.type !== "leafDirective" && node?.type !== "containerDirective") {
    throw new Error(`Expected a block directive in ${name}`);
  }
  return propsFromDirective(node, source);
}

const metric = {
  label: "Latency", value: 2.4, asOf: "2026-01-01", prior: 3.1, target: 2, delta: -0.7, source: "src:a,src:b",
} satisfies MetricProps;

test("only Markdown decodes metric numbers and kebab-case keys; source IDs stay unresolved", () => {
  expect(decode("metric")).toEqual(metric);
  expectTypeOf<MetricProps["value"]>().toEqualTypeOf<number>();
  expect(schemas.metric.parse(metric)).toEqual(metric);
  for (const change of [{ value: "2.4" }, { value: Infinity }, { delta: NaN }, { asOff: "today" }]) {
    expect(schemas.metric.safeParse({ ...metric, ...change }).success).toBe(false);
  }
});

const common = { id: "chart:load", title: "Daily load", x: "Day", y: "Load", source: "src:run" };
const records = [{ label: "Mon", value: 10 }, { label: "Tue", value: 0 }];
const bar = { ...common, type: "bar", records, min: 0, max: 10 } satisfies ChartProps;
const distribution = {
  ...common, type: "distribution", records, views: ["violin", "histogram", "box"], view: "box",
} satisfies ChartProps;
const stacked = {
  ...common, type: "stacked-bar", labels: ["Mon", "Tue"], max: 10,
  series: [{ label: "West", values: [4, null] }, { label: "East", values: [6, 0] }],
} satisfies ChartProps;

test.each([
  ["bar", bar], ["distribution", distribution], ["stacked", stacked],
] as const)("decodes the %s table by header into live chart props", (name, expected) => {
  expect(decode(name)).toMatchObject(expected);
  expect(schemas.chart.parse(expected)).toMatchObject(expected);
});

test("line series keep column order, gaps and zero; only the time column becomes epoch milliseconds", () => {
  expect(decode("line")).toMatchObject({
    ...common, type: "line", markers: true, labels: ["Mon", "Tue", "Wed"],
    series: [{ label: "West", values: [0, null, 3] }, { label: "East", values: [null, 2, null] }],
    timestamps: [Date.UTC(2026, 10, 23), Date.UTC(2026, 10, 24), Date.UTC(2026, 10, 25, 2)],
  } satisfies ChartProps);
});

test.each(["id", "title", "x", "y", "source", "records"])("requires chart %s", (field) => {
  expect(schemas.chart.safeParse({ ...bar, [field]: undefined }).success).toBe(false);
});

test.each([
  ["empty data", { ...bar, records: [] }],
  ["numeric strings", { ...bar, records: [{ label: "Mon", value: "4" }] }],
  ["nonfinite bound", { ...bar, max: Infinity }],
  ["point below min", { ...bar, min: 1 }],
  ["missing views", { ...distribution, views: undefined }],
  ["unlisted view", { ...distribution, view: "density" }],
  ["mixed data shapes", { ...stacked, records }],
  ["unequal series", { ...stacked, series: [stacked.series[0], { label: "East", values: [6] }] }],
  ["unequal timestamps", { ...stacked, timestamps: [0] }],
  ["negative stack", { ...stacked, series: [stacked.series[0], { label: "East", values: [-1, 0] }] }],
  ["stack total above max", { ...stacked, max: 9 }],
] as const)("rejects live charts with %s", (_, props) => {
  expect(schemas.chart.safeParse(props).success).toBe(false);
});

test("nested tabs preserve labels, order and the original Markdown body", () => {
  const tabs: TabProps[] = [
    { label: "Summary", body: "**Fast** and [stable](/runs).\n\n- No drops\n- No retries" },
    { label: "Details", body: "`1 ms`" },
  ];
  expect(decode("tabs")).toEqual({ tabs } satisfies TabsProps);
  expect(schemas.tabs.parse({ tabs })).toEqual({ tabs });
  expect(schemas.tabs.safeParse({ tabs: [] }).success).toBe(false);
  expect(schemas.tab.safeParse({ ...tabs[0], lable: "Summary" }).success).toBe(false);
});

test("normalization leaves fenced directive examples untouched", () => {
  const markdown = example("examples");
  expect(normalizeMdc(markdown)).toBe(markdown);
});

test.each([
  ["bad number", "invalid-props"], ["local time", "invalid-props"], ["wrong series", "invalid-props"],
  ["legacy points", "invalid-props"], ["missing label", "invalid-props"], ["orphan", "misplaced"],
  ["unknown", "unknown-component"], ["unclosed", "unclosed"],
])("reports a structured %s failure", (name, reason) => {
  try {
    decode(name);
  } catch (error) {
    expect(error).toBeInstanceOf(CatalogError);
    expect(error).toMatchObject({ reason, path: expect.any(Array) });
    if (name === "bad number") expect(error).toMatchObject({ path: expect.arrayContaining(["value"]) });
    return;
  }
  expect.fail(`Accepted ${name}`);
});
