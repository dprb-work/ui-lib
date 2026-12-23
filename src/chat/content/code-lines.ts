import { common, createLowlight } from "lowlight";
import type { RootContent } from "hast";

const lowlight = createLowlight(common);
const tokenClasses: Record<string, string> = {
  "hljs-keyword": "text-ui-accent",
  "hljs-string": "text-emerald-800 dark:text-emerald-300",
  "hljs-number": "text-amber-700 dark:text-amber-300",
  "hljs-comment": "text-ui-muted-foreground italic",
  "hljs-title": "text-sky-700 dark:text-sky-300",
  "hljs-literal": "text-ui-danger",
};
export type Token = { text: string; className: string };

export function highlightedLines(code: string, language?: string): Token[][] {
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

export function codeGutterWidth(digits: number, columns = 1) {
  return `calc(${digits * columns + columns - 1}ch + 0.5rem + 1px)`;
}
