import { Children, isValidElement, useMemo, useState, type ReactNode } from "react";
import type { Element, RootContent } from "hast";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkMath from "remark-math";
import { Tabs } from "../../components/Interactions";
import { TableBlock } from "../../components/TableBlock";
import { linkClassName, NewTabHint } from "../../components/Link";
import { linkTarget } from "../../components/link-target";
import { AttachmentViewer } from "./AttachmentViewer";
import { ArtifactCard } from "./ArtifactCard";
import { ChartOutput, type ChartPoint } from "./ChartOutput";
import { Citation } from "./Citation";
import { CodeBlock } from "./CodeBlock";
import { DiffViewer } from "./DiffViewer";
import { MathOutput } from "./MathOutput";
import { safeHref } from "./chat-links";
import { nodeText } from "./hast";
import { katexOptions } from "./katex-options";
import { useMath } from "./lazy-math";
import { normalizeMdc } from "./normalize-mdc";
import { remarkMdc } from "./remark-mdc";
import { TraceRow } from "./TraceRow";

function isChartPoint(point: unknown): point is ChartPoint {
  return point !== null && typeof point === "object" &&
    "label" in point && typeof point.label === "string" &&
    "value" in point && typeof point.value === "number";
}

function chartPoints(value: string | undefined): ChartPoint[] | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every(isChartPoint) ? parsed : null;
  } catch {
    return null;
  }
}

function containsCitation(node: RootContent): boolean {
  return (
    node.type === "element" &&
    (node.properties["data-mdc"] === "citation" ||
      node.children.some(containsCitation))
  );
}

function attributes(node: Element | undefined): Record<string, string> {
  const encoded = node?.properties["data-mdc-attributes"];
  if (typeof encoded !== "string") return {};
  const parsed: unknown = JSON.parse(encoded);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  return Object.fromEntries(
    Object.entries(parsed).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

function MdcTabs({ children, label }: { children: ReactNode; label: string }) {
  const panels = Children.toArray(children).filter(
    (child) =>
      isValidElement<ExtraProps>(child) &&
      child.props.node?.properties["data-mdc"] === "tab",
  );
  const [selected, setSelected] = useState("0");
  if (!panels.length)
    return (
      <div>
        <p className="text-sm text-ui-danger" role="alert">
          Tabs need labeled panels.
        </p>
        {children}
      </div>
    );
  const tabs = panels.map((panel, index) => ({
    value: String(index),
    label: isValidElement<ExtraProps>(panel)
      ? (attributes(panel.props.node).label ?? `View ${index + 1}`)
      : `View ${index + 1}`,
  }));
  return (
    <Tabs
      ariaLabel={label}
      tabs={tabs}
      value={tabs.some((tab) => tab.value === selected) ? selected : "0"}
      onValueChange={setSelected}
      className="min-w-0"
      panelClassName="min-w-0 space-y-3 p-3"
    >
      {(tab) => panels[Number(tab.value)]}
    </Tabs>
  );
}

// A disclosure with both a title and a summary shows both: the title names the content, the summary says what opens.
function disclosureSummary({ title, summary }: Record<string, string>): ReactNode {
  if (title && summary)
    return (
      <span>
        <span className="font-medium">{title}</span> {summary}
      </span>
    );
  return summary ?? title ?? "Show details";
}

function MdcBlock({
  node,
  children,
}: {
  node?: Element;
  children?: ReactNode;
}) {
  const kind = node?.properties["data-mdc"];
  const a = attributes(node);
  const content = node ? nodeText(node).trim() : "";
  switch (kind) {
    case "notice":
    case "callout":
      return (
        <div>
          {a.title && <p className="font-semibold">{a.title}</p>}
          {children}
        </div>
      );
    case "disclosure":
      return (
        <TraceRow summary={disclosureSummary(a)}>
          <div className="space-y-3">{children}</div>
        </TraceRow>
      );
    case "tabs":
      return <MdcTabs label={a.title ?? "Content views"}>{children}</MdcTabs>;
    case "tab":
      return <div className="min-w-0 space-y-3">{children}</div>;
    case "evidence":
    case "recommendation":
    case "decision":
      return <>{children}</>;
    case "code":
      return (
        <CodeBlock
          code={content}
          {...(a.language ? { language: a.language } : {})}
          {...(a.path || a.filename
            ? { filename: a.path ?? a.filename ?? "" }
            : {})}
        />
      );
    case "diff":
      return (
        <DiffViewer patch={content} {...(a.path ? { path: a.path } : {})} />
      );
    case "artifact":
      return (
        <ArtifactCard
          name={a.label ?? a.filename ?? "Artifact"}
          {...(safeHref(a.href ?? a.src)
            ? { href: safeHref(a.href ?? a.src) }
            : { unavailableReason: "No safe artifact URL supplied" })}
        />
      );
    case "figure":
      return (
        <AttachmentViewer
          attachment={{
            name: a.caption ?? a.alt ?? "Figure",
            mediaType: "image/png",
            ...(safeHref(a.src) ? { href: safeHref(a.src) } : {}),
          }}
        />
      );
    case "metric":
      return (
        <section
          aria-label={a.label ?? "Metric"}
          className="rounded border border-ui-border bg-ui-muted/30 px-3 py-2"
        >
          <p className="text-xs text-ui-muted-foreground">
            {a.label ?? "Metric"}
          </p>
          <p className="font-mono text-lg font-semibold">
            {a.value ?? content}
            {a.unit ? ` ${a.unit}` : ""}
          </p>
          {a.source && (
            <p className="text-xs text-ui-muted-foreground">{a.source}</p>
          )}
        </section>
      );
    case "chart": {
      const points = chartPoints(a.points);
      return points &&
        a.title &&
        a.unit &&
        (a.type === undefined || a.type === "bar" || a.type === "line") ? (
        <ChartOutput
          title={a.title}
          unit={a.unit}
          points={points}
          {...(a.type ? { type: a.type } : {})}
          markers={a.markers === "" || a.markers === "true"}
        />
      ) : (
        <div>{children}</div>
      );
    }
    case "math":
      return <MathOutput tex={content} />;
    case "citation":
      return (
        <Citation
          label={a.label ?? (content || "Source")}
          {...(safeHref(a.href ?? a.url)
            ? { href: safeHref(a.href ?? a.url) }
            : {})}
        />
      );
    default:
      return <div>{children}</div>;
  }
}

function elements(children: ReactNode) {
  return Children.toArray(children).filter((child) =>
    isValidElement<{ children?: ReactNode; node?: Element }>(child),
  );
}

function cellText(node: RootContent): string {
  if (node.type !== "element") return nodeText(node);
  if (node.tagName === "img") return String(node.properties.alt ?? "");
  return node.children.map(cellText).join("");
}

function hasClass(node: Element | undefined, name: string) {
  const classes = node?.properties.className;
  return Array.isArray(classes) && classes.includes(name);
}

function MarkdownTable({ children }: { children?: ReactNode }) {
  const [headers, ...rows] = elements(children).flatMap((group) =>
    elements(group.props.children).map((row) =>
      elements(row.props.children).map(({ props }) => ({
        text: props.node ? cellText(props.node) : "",
        content: props.children,
      })),
    ),
  );
  return <TableBlock caption="Table" headers={headers} rows={rows} />;
}

const components: Components = {
  div: ({ node, children, ...props }) =>
    node?.properties["data-mdc"] ? (
      <MdcBlock node={node}>{children}</MdcBlock>
    ) : (
      <div {...props}>{children}</div>
    ),
  span: ({ node, children, ...props }) =>
    node?.properties["data-mdc"] ? (
      <MdcBlock node={node}>{children}</MdcBlock>
    ) : (
      <span {...props}>{children}</span>
    ),
  a: ({ href, node, children }) => {
    const destination = node?.children.some(containsCitation)
      ? undefined
      : safeHref(href);
    if (!destination) return <span>{children}</span>;
    const target = linkTarget(destination);
    return (
      <a href={destination} {...target} className={linkClassName}>
        {children}
        {target && <NewTabHint />}
      </a>
    );
  },
  img: ({ alt }) => (
    <span className="text-xs text-ui-muted-foreground">
      [Image not loaded{alt ? `: ${alt}` : ""}]
    </span>
  ),
  pre: ({ node, children }) => {
    const code = node?.children.find(
      (child): child is Element =>
        child.type === "element" && child.tagName === "code",
    );
    if (!code)
      return (
        <pre className="max-w-full overflow-auto whitespace-pre-wrap rounded-lg border border-ui-border p-3 text-xs">
          {children}
        </pre>
      );
    // Only reached before KaTeX loads: rehype-katex otherwise replaces `$$` and ```math blocks.
    if (hasClass(code, "language-math"))
      return <div className="overflow-x-auto">{nodeText(code).replace(/\n$/, "")}</div>;
    const languageClass = Array.isArray(code.properties.className)
      ? code.properties.className.find(
          (value) => typeof value === "string" && value.startsWith("language-"),
        )
      : undefined;
    const language =
      typeof languageClass === "string" ? languageClass.slice(9) : undefined;
    const filename = code.properties["data-filename"];
    const text = nodeText(code).replace(/\n$/, "");
    return language === "diff" ? (
      <DiffViewer
        patch={text}
        {...(typeof filename === "string" && filename
          ? { path: filename }
          : {})}
      />
    ) : (
      <CodeBlock
        code={text}
        {...(language ? { language } : {})}
        {...(typeof filename === "string" && filename ? { filename } : {})}
      />
    );
  },
  code: ({ node, children }) =>
    hasClass(node, "math-inline") ? (
      <span>{children}</span>
    ) : (
      <code className="rounded bg-ui-muted px-1 py-0.5 font-mono text-[.875em]">
        {children}
      </code>
    ),
  h1: ({ children }) => (
    <h1 className="text-xl font-semibold tracking-tight">{children}</h1>
  ),
  h2: ({ children }) => <h2 className="text-lg font-semibold">{children}</h2>,
  h3: ({ children }) => <h3 className="text-base font-semibold">{children}</h3>,
  h4: ({ children }) => <h4 className="text-sm font-semibold">{children}</h4>,
  ul: ({ children }) => (
    <ul className="list-disc space-y-1 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-1 pl-5">{children}</ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-ui-border pl-4 text-ui-muted-foreground">
      {children}
    </blockquote>
  ),
  table: MarkdownTable,
  th: ({ children }) => <>{children}</>,
  td: ({ children }) => <>{children}</>,
  hr: () => <hr className="border-ui-border" />,
};

// While a reply streams, a table arrives a character at a time. Its header stays hidden until the first row starts,
// and its last row until it has every column or a closing pipe after some text. No end-of-stream signal is needed:
// a finished row always passes, so only a table that ends with no rows at all stays hidden.
function withoutPartialTableRow(content: string) {
  const lines = content.split("\n");
  const typing = lines.at(-1)?.trim() ?? "";
  const tableEnd = typing === "" ? lines.length - 1 : lines.length;
  let start = tableEnd;
  while (start > 0 && lines[start - 1].trim().startsWith("|")) start -= 1;
  if (start === tableEnd) return content;
  const partial = typing !== "" && !isCompleteRow(typing, cellCount(lines[start]));
  const rowsEnd = partial ? tableEnd - 1 : tableEnd;
  if (rowsEnd - start <= 2) return lines.slice(0, start).join("\n");
  return partial ? lines.slice(0, -1).join("\n") : content;
}

function isCompleteRow(row: string, columns: number) {
  return cellCount(row) >= columns || (row.endsWith("|") && /[^|\s]/.test(row));
}

function cellCount(row: string) {
  return row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").length;
}
// rehype-katex renders remark-math's `$` syntax and fenced ```math blocks; content with neither never fetches KaTeX.
const mathSyntax = /\$|^\s*(?:`{3,}|~{3,})\s*math\b/m;

export function AssistantMarkdown({ content }: { content: string }) {
  const math = useMath(mathSyntax.test(content));
  // Re-parsing identical content replaces table rows and resets their sort and filter.
  const body = useMemo(() => (
      <Markdown
        remarkPlugins={[remarkGfm, remarkDirective, remarkMdc, remarkMath]}
        rehypePlugins={math ? [[math.rehypeKatex, katexOptions]] : []}
        components={components}
        skipHtml
        urlTransform={(value) => safeHref(value) ?? ""}
      >
        {normalizeMdc(withoutPartialTableRow(content))}
      </Markdown>
  ), [content, math]);
  return (
    <div className="min-w-0 space-y-3 break-words text-[.9375rem] leading-7 text-ui-foreground [&_.katex-display]:max-w-full [&_.katex-display]:overflow-x-auto">
      {body}
    </div>
  );
}
