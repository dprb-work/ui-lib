import type { PhrasingContent, Table } from "mdast";
import type { ContainerDirective, Directives } from "mdast-util-directive";
import { z } from "zod";
import { schemas } from "./catalog/schemas.js";

export { schemas, type ChartProps, type MetricProps, type TabProps, type TabsProps } from "./catalog/schemas.js";

type Reason = "unknown-component" | "invalid-props" | "misplaced" | "unclosed";
type Path = (string | number)[];

export class CatalogError extends Error {
  readonly reason: Reason;
  readonly path: Path;

  constructor(reason: Reason, path: Path, detail: string) {
    super(`${path.join(".")}: ${detail}`);
    this.name = "CatalogError";
    this.reason = reason;
    this.path = path;
  }
}

function known(name: string): name is keyof typeof schemas {
  return Object.hasOwn(schemas, name);
}

function* outsideCode(lines: string[]) {
  let fence: string | undefined;
  for (const [index, line] of lines.entries()) {
    const token = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (fence) {
      if (token?.startsWith(fence) && line.trim() === token) fence = undefined;
      continue;
    }
    if (token) {
      fence = token;
      continue;
    }
    yield { index, line };
  }
}

export function normalizeMdc(markdown: string): string {
  const lines = markdown.split("\n");
  const stack: { name: string; width: number; index: number; required: number }[] = [];
  for (const { index, line } of outsideCode(lines)) {
    const match = /^ {0,3}(:{2,})([\w-]*)/u.exec(line);
    if (!match) continue;
    const [, marker, name] = match;
    const suffix = line.slice(match[0].length).trimEnd();
    const width = marker.length;
    if (name) {
      if (!known(name) || name === "metric") continue;
      if (suffix && !suffix.startsWith("[") && !suffix.startsWith("{")) continue;
      stack.push({ name, width, index, required: Math.max(3, width) });
      continue;
    }
    const open = stack.at(-1);
    if (!open || suffix || (open.width === 2 ? width !== 2 : width < open.width)) continue;
    stack.pop();
    // A closing fence also closes any ancestor of equal or smaller width.
    const normalized = Math.max(open.required, width);
    const parent = stack.at(-1);
    if (parent) parent.required = Math.max(parent.required, normalized + 1);
    const fence = ":".repeat(normalized);
    lines[open.index] = lines[open.index].replace(/:+/u, fence);
    lines[index] = line.replace(/:+/u, fence);
  }
  const open = stack.at(-1);
  if (open) throw new CatalogError("unclosed", [open.name, open.index + 1], "Missing closing directive fence");
  return lines.join("\n");
}

const numeric = { value: true, prior: true, target: true, delta: true, min: true, max: true };
const fromBody = { records: true, labels: true, series: true, timestamps: true, tabs: true, body: true };

function decodeAttribute(name: string, value: string) {
  if (Object.hasOwn(numeric, name) && value.trim()) return Number(value);
  if (name === "markers" && ["", "true", "false"].includes(value)) return value !== "false";
  if (name === "views") return value.split(",").map((item) => item.trim());
  return value;
}

function inlineText(children: PhrasingContent[], source: string): string {
  let value = "";
  for (const child of children) {
    // remark-directive tokenizes even the :00 in an ISO timestamp as a directive.
    if (child.type === "textDirective") {
      const start = child.position?.start.offset;
      const end = child.position?.end.offset;
      if (start === undefined || end === undefined) {
        throw new CatalogError("invalid-props", [child.name], "Missing inline source offsets");
      }
      value += source.slice(start, end);
    } else if ("value" in child) value += child.value;
    else if ("children" in child) value += inlineText(child.children, source);
    else if ("alt" in child) value += child.alt ?? "";
  }
  return value;
}

function attributes(node: Directives, path: Path, source: string) {
  const props: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(node.attributes ?? {})) {
    const name = key.replace(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase());
    if (!/^[a-z][a-z\d-]*$/u.test(key) || Object.hasOwn(props, name) || Object.hasOwn(fromBody, name)) {
      throw new CatalogError("invalid-props", [...path, key], "Unexpected or duplicate attribute");
    }
    props[name] = decodeAttribute(name, raw ?? "");
  }
  const first = node.children[0];
  let label;
  if (node.type !== "containerDirective" && first) label = node;
  if (first?.type === "paragraph" && first.data?.directiveLabel) label = first;
  if (label) {
    const key = node.name === "chart" ? "title" : "label";
    if (Object.hasOwn(props, key)) throw new CatalogError("invalid-props", [...path, key], "Duplicate label");
    props[key] = inlineText(label.children, source);
  }
  return { props, start: label ? 1 : 0 };
}

const missing = { "": true, "-": true, "—": true };
const date = z.union([
  z.iso.date(),
  z.iso.datetime({ offset: true }),
  z.iso.datetime({ offset: true, precision: -1 }),
]);

function chartData(table: Table, props: Record<string, unknown>, source: string) {
  const [header, ...body] = table.children;
  const names = header.children.map((cell) => inlineText(cell.children, source).trim());
  if (new Set(names).size !== names.length || names.includes("")) {
    throw new CatalogError("invalid-props", ["chart", "table"], "Expected unique nonblank column names");
  }
  const column = (key: unknown) => typeof key === "string" ? names.indexOf(key) : -1;
  const x = column(props.x);
  if (x < 0) throw new CatalogError("invalid-props", ["chart", "x"], "Expected a table column");
  const rows = body.map((row, index) => {
    if (row.children.length !== names.length) {
      throw new CatalogError("invalid-props", ["chart", "table", index], "Row width differs from header");
    }
    return row.children.map((cell) => inlineText(cell.children, source).trim());
  });
  if (props.type !== "line" && props.type !== "stacked-bar") {
    const y = column(props.y);
    if (names.length !== 2 || y < 0 || y === x) {
      throw new CatalogError("invalid-props", ["chart", "y"], "Expected exactly the x and y columns");
    }
    const records = rows.map((row) => ({ label: row[x], value: row[y] ? Number(row[y]) : Number.NaN }));
    return { type: "bar", ...props, records };
  }
  const { time, ...attributes } = props;
  const timeIndex = column(time);
  if (time !== undefined && (timeIndex < 0 || timeIndex === x)) {
    throw new CatalogError("invalid-props", ["chart", "time"], "Expected a time column distinct from x");
  }
  const series = names.flatMap((label, column) => column === x || column === timeIndex ? [] : [{
    label,
    values: rows.map((row) => Object.hasOwn(missing, row[column]) ? null : Number(row[column])),
  }]);
  const data = { ...attributes, labels: rows.map((row) => row[x]), series };
  if (timeIndex < 0) return data;
  const timestamps = rows.map((row, index) => {
    const cell = row[timeIndex];
    if (!date.safeParse(cell).success) {
      throw new CatalogError("invalid-props", ["chart", "time", index], "Expected an ISO date or zoned date-time");
    }
    return Date.parse(cell);
  });
  return { ...data, timestamps };
}

function tabData(node: ContainerDirective, index: number, source: string) {
  const path = ["tabs", index];
  const { props, start } = attributes(node, path, source);
  if (node.children.some((child) => child.type === "containerDirective" && child.name === "tab")) {
    throw new CatalogError("misplaced", path, "A tab must be a direct child of tabs");
  }
  const first = node.children[start];
  const begin = first?.position?.start.offset;
  const end = node.children.at(-1)?.position?.end.offset;
  if (first && (begin === undefined || end === undefined)) {
    throw new CatalogError("invalid-props", [...path, "body"], "Missing Markdown source offsets");
  }
  return { ...props, body: first ? source.slice(begin, end) : "" };
}

function directiveData(node: Directives, source: string) {
  if (node.name === "tab" || node.type === "textDirective") {
    throw new CatalogError("misplaced", [node.name], "Expected a top-level block or a tab inside tabs");
  }
  const { props, start } = attributes(node, [node.name], source);
  if (node.name === "metric" && node.type === "leafDirective") return props;
  if (node.type !== "containerDirective" || node.name === "metric") {
    throw new CatalogError("misplaced", [node.name], "Use a leaf for metric and containers for chart and tabs");
  }
  if (node.name === "chart") {
    const table = node.children[start];
    if (table?.type !== "table" || node.children.length !== start + 1) {
      throw new CatalogError("invalid-props", ["chart", "table"], "Expected one Markdown table");
    }
    return chartData(table, props, source);
  }
  const tabs = node.children.map((child, index) => {
    if (child.type !== "containerDirective" || child.name !== "tab") {
      throw new CatalogError("misplaced", ["tabs", index], "Expected a tab container");
    }
    return tabData(child, index, source);
  });
  return { ...props, tabs };
}

export function propsFromDirective(node: Directives, source: string) {
  const { name } = node;
  if (!known(name)) throw new CatalogError("unknown-component", [name], "Unknown directive");
  const result = schemas[name].safeParse(directiveData(node, source));
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const path = issue.path.map((part) => typeof part === "number" ? part : String(part));
  if (issue.code === "unrecognized_keys") path.push(issue.keys[0]);
  throw new CatalogError("invalid-props", [name, ...path], issue.message);
}
