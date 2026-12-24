import { Fragment, useMemo, useRef, useState, type CSSProperties } from "react";
import { Columns2, Rows2 } from "lucide-react";
import { cn } from "../../cn";
import { useEdgeFade } from "../../components/useEdgeFade";
import { ChatBlock } from "./ChatBlock";
import { useChatPresentation } from "./chat-presentation-context";
import { languageForPath } from "./code-language";
import { CodeLine, CodeLinePair } from "./CodeText";
import { codeGutterWidth, highlightedLines, type Token } from "./code-lines";
export type DiffViewerProps = {
  patch: string;
  path?: string;
  href?: string;
  onNavigate?: (target: { path: string }) => void;
};
type DiffLine = {
  kind: "add" | "remove" | "context" | "hunk" | "meta";
  text: string;
  oldLine?: number;
  newLine?: number;
};
const lineMarks: Record<DiffLine["kind"], string> = {
  add: "+", remove: "-", context: " ", hunk: "", meta: "",
};
const lineClasses: Record<DiffLine["kind"], string> = {
  add: "bg-emerald-500/10", remove: "bg-ui-danger/10", context: "",
  hunk: "text-ui-muted-foreground", meta: "",
};

function highlightSide(lines: DiffLine[], side: "oldLine" | "newLine", language?: string) {
  const hunks: DiffLine[][] = [[]];
  for (const line of lines) {
    if (line.kind === "hunk") hunks.push([]);
    else if (line[side] !== undefined) hunks.at(-1)?.push(line);
  }
  const tokens = new Map<DiffLine, Token[]>();
  for (const hunk of hunks) {
    if (hunk.length === 0) continue;
    const highlighted = highlightedLines(hunk.map((line) => line.text).join("\n"), language);
    hunk.forEach((line, index) => tokens.set(line, highlighted[index]));
  }
  return tokens;
}
function parsePatch(patch: string): DiffLine[] {
  const sourceLines = patch.split(/\r?\n/);
  if (sourceLines.at(-1) === "") sourceLines.pop();
  let oldLine = 0;
  let newLine = 0;
  let inHunk = false;
  return sourceLines.map((text) => {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
      inHunk = true;
      return { kind: "hunk", text: text.slice(hunk[0].length).trim() };
    }
    if (text.startsWith("diff --git ")) {
      inHunk = false;
      return { kind: "meta", text };
    }
    if (!inHunk && (text.startsWith("--- ") || text.startsWith("+++ ")))
      return { kind: "meta", text };
    if (!inHunk) return { kind: "meta", text };
    if (text.startsWith("+"))
      return { kind: "add", text: text.slice(1), newLine: newLine++ };
    if (text.startsWith("-"))
      return { kind: "remove", text: text.slice(1), oldLine: oldLine++ };
    if (text.startsWith(" "))
      return {
        kind: "context",
        text: text.slice(1),
        oldLine: oldLine++,
        newLine: newLine++,
      };
    return { kind: "meta", text };
  });
}
type SplitRow = {
  index: number;
  left?: DiffLine;
  right?: DiffLine;
  heading?: DiffLine;
};
function splitPatchLines(lines: DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (line.kind === "context") {
      rows.push({ index, left: line, right: line });
      index++;
    } else if (line.kind === "add" || line.kind === "remove") {
      const start = index;
      const removed: DiffLine[] = [];
      const added: DiffLine[] = [];
      while (index < lines.length) {
        const change = lines[index];
        if (change.kind === "remove") removed.push(change);
        else if (change.kind === "add") added.push(change);
        else break;
        index++;
      }
      for (
        let offset = 0;
        offset < Math.max(removed.length, added.length);
        offset++
      )
        rows.push({
          index: start + offset,
          ...(removed[offset] ? { left: removed[offset] } : {}),
          ...(added[offset] ? { right: added[offset] } : {}),
        });
    } else {
      rows.push({ index, heading: line });
      index++;
    }
  }
  return rows;
}
function deletionPath(patch: string): string | undefined {
  const target = /^\+\+\+ \/dev\/null(?:\t.*)?$/m.test(patch);
  const source = /^--- (?:a\/)?(.+?)(?:\t.*)?$/m.exec(patch)?.[1];
  return target && source && source !== "/dev/null" ? source : undefined;
}
export function DiffViewer({ patch, path, href, onNavigate }: DiffViewerProps) {
  const [split, setSplit] = useState(false);
  const { wrapText } = useChatPresentation();
  const lines = useMemo(() => parsePatch(patch), [patch]);
  const additions = lines.filter((line) => line.kind === "add").length;
  const removals = lines.filter((line) => line.kind === "remove").length;
  const deletedPath = deletionPath(patch);
  const filename = path ?? deletedPath ?? /^\+\+\+ b\/(.+)$/m.exec(patch)?.[1];
  const title = deletedPath
    ? `Deletion in patch: ${deletedPath}`
    : (filename ?? "Patch");
  const language = languageForPath(filename ?? "");
  const oldTokens = useMemo(() => highlightSide(lines, "oldLine", language), [lines, language]);
  const newTokens = useMemo(() => highlightSide(lines, "newLine", language), [lines, language]);
  const digits = lines.reduce((width, line) => Math.max(width, String(line.oldLine ?? "").length, String(line.newLine ?? "").length), 3);
  const viewport = useRef<HTMLDivElement>(null);
  // The parsed lines change identity only with the patch, so this re-measures without comparing the patch text.
  const layout = useMemo(() => ({ split, wrapText, lines }), [split, wrapText, lines]);
  useEdgeFade(viewport, "x", layout);
  const renderLine = (line: DiffLine | undefined, side?: "oldLine" | "newLine") => {
    // A hunk heading keeps an empty gutter, so its text lines up with the code below it.
    if (line?.kind === "hunk")
      return <CodeLine tokens={[{ text: line.text, className: "" }]} numbers={[undefined, undefined]} digits={digits} className={lineClasses.hunk} />;
    const tokenMap = side === "newLine" || line?.kind === "add" ? newTokens : oldTokens;
    return (
      <CodeLine
        tokens={line ? tokenMap.get(line) ?? [] : [{ text: " ", className: "" }]}
        numbers={side ? [line?.[side]] : [line?.oldLine, line?.newLine]}
        digits={digits}
        mark={line && lineMarks[line.kind]}
        className={line && lineClasses[line.kind]}
      />
    );
  };
  return (
    <ChatBlock
      title={title}
      language={language ?? "code"}
      href={href}
      onTitleClick={
        filename && onNavigate
          ? () => onNavigate({ path: filename })
          : undefined
      }
      metadata={[
        <span
          key="stats"
          aria-label={`${additions} additions and ${removals} removals`}
          className="font-mono text-xs"
        >
          <span className="text-emerald-800 dark:text-emerald-300">
            +{additions}
          </span>{" "}
          <span className="text-ui-danger">-{removals}</span>
        </span>,
      ]}
      actions={[
        { kind: "copy", text: patch, label: "Copy patch" },
        {
          kind: "button",
          label: split ? "Show unified diff" : "Show side-by-side diff",
          icon: split ? <Rows2 aria-hidden="true" /> : <Columns2 aria-hidden="true" />,
          pressed: split,
          onSelect: () => setSplit((value) => !value),
        },
      ]}
      expansion="scroll"
    >
      <div
        ref={viewport}
        tabIndex={0} // NOSONAR(S6845): a scrollable region must be keyboard-focusable to scroll
        aria-label="Patch content"
        style={{ "--ui-edge-fade-inset": codeGutterWidth(digits, split ? 1 : 2) } as CSSProperties}
        className={cn(
          "ui-edge-fade-x max-h-128 overflow-auto font-mono text-xs leading-5 in-data-[content-block-viewport=expanded]:max-h-none",
          wrapText ? "whitespace-pre-wrap [overflow-wrap:anywhere]" : "whitespace-pre [overflow-wrap:normal]",
        )}
      >
        {split ? (
          <div role="group" className={cn("grid", wrapText ? "min-w-0" : "w-max min-w-[max(40rem,100%)]")} aria-label="Side-by-side diff">
            {splitPatchLines(lines).map((row) => {
              if (row.heading?.kind === "meta") return null;
              // A bare @@ heading has no text; the space keeps its row one line tall, as in the unified view.
              if (row.heading) return <CodeLine tokens={[{ text: row.heading.text || " ", className: "" }]} numbers={[undefined]} digits={digits} className={lineClasses.hunk} key={row.index} />;
              return <CodeLinePair key={row.index} left={renderLine(row.left, "oldLine")} right={renderLine(row.right, "newLine")} />;
            })}
          </div>
        ) : (
          <code className={cn("grid", !wrapText && "w-max min-w-full")}>
            {lines.map((line, index) => line.kind !== "meta" && (
              <Fragment key={index}>{renderLine(line)}</Fragment>
            ))}
          </code>
        )}
        </div>
    </ChatBlock>
  );
}
