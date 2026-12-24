import { useEffect, useRef } from "react";

import { cn } from "../cn";
import { TextInput } from "./Inputs";

const keyboardStep = 12;
const minimumWidth = 64;

function columnWidths(handle: HTMLElement) {
  const row = handle.closest("tr");
  if (!row) throw new Error("Column boundary outside a header row");
  return Array.from(row.cells, (cell) => cell.getBoundingClientRect().width);
}

function transfer(widths: number[], index: number, movement: number) {
  const delta = Math.min(widths[index + 1] - minimumWidth, Math.max(minimumWidth - widths[index], movement));
  const next = widths.slice();
  next[index] += delta;
  next[index + 1] -= delta;
  return next;
}

export function Boundary({ index, label, tracks, resize }: {
  index: number; label: string; tracks: number[]; resize: (widths: number[]) => void;
}) {
  const drag = useRef<{ start: number; widths: number[] } | null>(null);
  return (
    <span // NOSONAR(S6847,S6819): this is a keyboard-operated window splitter, not a thematic break
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-valuenow={Math.round(100 * tracks[index] / (tracks[index] + tracks[index + 1]))}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0} // NOSONAR(S6845): keyboard users resize adjacent columns with the arrow keys
      className="absolute inset-y-0 right-0 z-10 w-3 cursor-col-resize touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui-focus"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { start: event.clientX, widths: columnWidths(event.currentTarget) };
      }}
      onPointerMove={(event) => {
        if (drag.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
          resize(transfer(drag.current.widths, index, event.clientX - drag.current.start));
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        resize(transfer(columnWidths(event.currentTarget), index, event.key === "ArrowLeft" ? -keyboardStep : keyboardStep));
      }}
    />
  );
}

export function SearchField({ label, placeholder, value, change, close, className }: {
  label: string; placeholder: string; value: string; change: (value: string) => void; close: () => void; className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Handle Escape before the fullscreen dialog's document capture listener.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.target !== input.current || event.isComposing) return;
      event.stopPropagation();
      event.preventDefault();
      input.current?.closest(".ui-table-controls")?.querySelector<HTMLButtonElement>(":scope > button")?.focus();
      close();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [close]);
  return (
    <TextInput ref={input} autoFocus aria-label={label} placeholder={placeholder}
      value={value} onChange={(event) => change(event.currentTarget.value)}
      className={cn("h-8 text-[.8125rem] text-ui-foreground pointer-coarse:h-11", className)} />
  );
}
