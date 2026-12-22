import { useImperativeHandle, useMemo, useRef, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from "react";

import { cn } from "../../cn";
import { useEdgeFade } from "../../components/useEdgeFade";
import { codeGutterWidth, highlightedLines, type Token } from "./code-lines";


export function CodeLine({
  tokens,
  numbers,
  digits,
  mark,
  className,
  streaming = false,
  newline = false,
}: {
  tokens: Token[];
  numbers?: (number | undefined)[];
  digits: number;
  mark?: string;
  className?: string;
  streaming?: boolean;
  newline?: boolean;
}) {
  const number = numbers?.length === 1
    ? numbers[0]
    : numbers?.map((value) => String(value ?? "").padStart(digits)).join(" ");
  return (
    <span
      className={cn(
        "grid min-w-0",
        numbers && "gap-2 before:sticky before:left-0 before:select-none before:border-r before:border-ui-border before:bg-ui-background before:pr-2 before:text-right before:text-ui-muted-foreground/70 before:content-[attr(data-line-number)_/_'']",
        className,
      )}
      style={numbers ? { gridTemplateColumns: `${codeGutterWidth(digits, numbers.length)} minmax(0,1fr)` } : undefined}
      data-line-number={number}
    >
      <span className="min-w-0">
        {mark}
        {tokens.map((token, tokenIndex) => (
          <span className={token.className} key={tokenIndex}>{token.text}</span>
        ))}
        {streaming && (
          <span aria-hidden="true" className="ml-0.5 inline-block h-3 w-1 bg-ui-accent" />
        )}
        {newline ? "\n" : ""}
      </span>
    </span>
  );
}

export function CodeLinePair({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <span className="grid grid-cols-2 [&>span:first-child]:border-r [&>span:first-child]:border-ui-border">
      {left}
      {right}
    </span>
  );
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
  ref,
  ...props
}: CodeTextProps) {
  const lines = useMemo(
    () => highlightedLines(code, language),
    [code, language],
  );
  const pre = useRef<HTMLPreElement>(null);
  // The edge fade needs the element too, so the caller's ref is served from this one.
  useImperativeHandle<HTMLPreElement | null, HTMLPreElement | null>(ref, () => pre.current, []);
  useEdgeFade(pre, "x");
  // The gutter holds the widest line number plus its right padding and divider.
  const digits = Math.max(3, String(startLine).length, String(startLine + lines.length - 1).length);
  const gutter = codeGutterWidth(digits);
  return (
    <div className="min-w-0">
      <pre
        ref={pre}
        tabIndex={0}
        {...props}
        style={{ "--ui-edge-fade-inset": gutter, ...props.style } as CSSProperties}
        className={cn(
          "ui-edge-fade-x m-0 max-h-[calc(10lh+0.5rem)] overflow-auto scroll-smooth py-1 font-mono text-xs leading-5 text-ui-foreground [scrollbar-width:thin] motion-reduce:scroll-auto in-data-[content-block-viewport=expanded]:max-h-none",
          wrap ? "whitespace-pre-wrap [overflow-wrap:anywhere]" : "whitespace-pre [overflow-wrap:normal]",
          className,
        )}
      >
        {/* Rows span the longest line, so the pinned gutter stays put across the whole horizontal scroll. */}
        <code className={cn("grid", !wrap && "w-max min-w-full")}>
          {lines.map((tokens, index) => (
            <CodeLine
              tokens={tokens}
              numbers={[startLine + index]}
              digits={digits}
              streaming={streaming && index === lines.length - 1}
              newline={index < lines.length - 1}
              key={index}
            />
          ))}
        </code>
      </pre>
    </div>
  );
}
