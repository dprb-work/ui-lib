import { common, createLowlight } from "lowlight";
import type { RootContent } from "hast";
import { useMemo, type ComponentPropsWithRef } from "react";

import { cn } from "../../cn";

const lowlight = createLowlight(common);
const tokenClasses: Record<string, string> = {
  "hljs-keyword": "text-ui-accent",
  "hljs-string": "text-emerald-800 dark:text-emerald-300",
  "hljs-number": "text-amber-700 dark:text-amber-300",
  "hljs-comment": "text-ui-muted-foreground italic",
  "hljs-title": "text-sky-700 dark:text-sky-300",
  "hljs-literal": "text-ui-danger",
};
type Token = { text: string; className: string };
function highlightedLines(code: string, language?: string): Token[][] {
  if (language === "tsx") language = "typescript";
  let nodes: RootContent[] = [{ type: "text", value: code }];
  if (language && lowlight.registered(language))
    nodes = lowlight.highlight(language, code).children;
  const lines: Token[][] = [[]];
  function collect(node: RootContent, inherited: string) {
    if (node.type === "text")
      node.value.split("\n").forEach((text, index) => {
        if (index > 0) lines.push([]);
        lines.at(-1)?.push({ text, className: inherited });
      });
    else if (node.type === "element") {
      const classes = Array.isArray(node.properties.className)
        ? node.properties.className
            .map((name) => tokenClasses[String(name)] ?? "")
            .join(" ")
        : "";
      for (const child of node.children)
        collect(child, `${inherited} ${classes}`.trim());
    }
  }
  for (const node of nodes) collect(node, "");
  return lines;
}
export type CodeTextProps = Omit<ComponentPropsWithRef<"pre">, "children"> & {
  code: string;
  language?: string;
  startLine?: number;
  streaming?: boolean;
  wrap?: boolean;
};
export function CodeText({
  code,
  language,
  startLine = 1,
  streaming = false,
  wrap = false,
  className,
  ...props
}: CodeTextProps) {
  const lines = useMemo(
    () => highlightedLines(code, language),
    [code, language],
  );
  // The gutter holds the widest line number plus its right padding and divider.
  const digits = Math.max(3, String(startLine).length, String(startLine + lines.length - 1).length);
  const rowStyle = {
    gridTemplateColumns: `calc(${digits}ch + 0.5rem + 1px) minmax(0,1fr)`,
  };
  return (
    <div className="min-w-0">
      <pre
        tabIndex={0}
        {...props}
        className={cn(
          "m-0 max-h-[calc(10lh+0.5rem)] overflow-auto scroll-smooth py-1 font-mono text-xs leading-5 text-ui-foreground [scrollbar-width:thin] motion-reduce:scroll-auto in-data-[content-block-viewport=expanded]:max-h-none",
          wrap ? "whitespace-pre-wrap [overflow-wrap:anywhere]" : "whitespace-pre [overflow-wrap:normal]",
          className,
        )}
      >
        <code className="grid">
          {lines.map((tokens, index) => (
            <span
              className="grid min-w-0 gap-2 before:select-none before:border-r before:border-ui-border before:pr-2 before:text-right before:text-ui-muted-foreground/70 before:content-[attr(data-line-number)_/_'']"
              style={rowStyle}
              data-line-number={startLine + index}
              key={index}
            >
              <span className="min-w-0">
                {tokens.map((token, tokenIndex) => (
                  <span className={token.className} key={tokenIndex}>
                    {token.text}
                  </span>
                ))}
                {streaming && index === lines.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-3 w-1 bg-ui-accent"
                  />
                )}
                {index < lines.length - 1 ? "\n" : ""}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
