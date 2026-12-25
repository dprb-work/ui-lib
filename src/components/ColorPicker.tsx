import { Check, Copy } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { cn } from "../cn";
import { type ColorFormat, colorFormats, hexColorFormat, parseHexColor } from "./color-formats";
import { SelectInput, TextInput } from "./Inputs";
import { useClipboard } from "./useClipboard";

export type ColorPickerProps = {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  className?: string;
  // The layout is designed for a popup opening upward: palette above, the value row next to the trigger, its menu opening up. Set when the popup flipped downward; the order and the menu mirror.
  mirrored?: boolean;
};

// Mirrors the ramps in palette.css: one row per hue, one square per step from 50 to 950.
const paletteHues = [
  "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet",
  "purple", "fuchsia", "pink", "rose", "slate", "gray", "zinc", "neutral", "stone", "mauve", "olive", "mist", "taupe",
] as const;
const paletteSteps = Array.from({ length: 19 }, (_, index) => 50 + index * 50);
const paletteColors = paletteHues.flatMap((hue) => paletteSteps.map((step) => ({ hue, step })));
const rowLength = paletteSteps.length;

const arrowMoves: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -rowLength,
  ArrowDown: rowLength,
};

// Ramp steps are color-mix() expressions, so the hex value comes from what the browser painted.
function paintedHex(context: CanvasRenderingContext2D, cssColor: string): string {
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = cssColor;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

// Null without a 2D canvas (jsdom), where the swatches stay unread.
function paintedSwatchHexes(swatches: ArrayLike<Element>): string[] | null {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  return Array.from(swatches, (swatch) => paintedHex(context, getComputedStyle(swatch).backgroundColor));
}

// Every picker paints the same ramps, so the swatch hexes that match a value to its swatch are read once per resolved theme and shared.
const paletteHexesByTheme = new Map<string, readonly string[]>();

function paletteHexes(palette: HTMLElement): readonly string[] {
  const theme = getComputedStyle(palette).colorScheme;
  const known = paletteHexesByTheme.get(theme);
  if (known) return known;
  const hexes = paintedSwatchHexes(palette.querySelectorAll("button"));
  if (!hexes) return [];
  paletteHexesByTheme.set(theme, hexes);
  return hexes;
}

export function ColorPicker({
  value,
  onValueChange,
  label,
  disabled = false,
  className,
  mirrored = false,
}: ColorPickerProps) {
  const [format, setFormat] = useState<ColorFormat>(hexColorFormat);
  const [hexes, setHexes] = useState<readonly string[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const clipboard = useClipboard();
  const copied = clipboard.status === "copied";
  const color = parseHexColor(value);
  const formatted = color ? format.format(color) : value;
  const selectedIndex = hexes.indexOf(value.toLowerCase());
  const tabIndex = activeIndex ?? Math.max(selectedIndex, 0);

  // An open picker keeps its theme's table: the ramps in palette.css are the same in light and dark, and reopening resolves the theme again.
  useEffect(() => {
    if (gridRef.current) setHexes(paletteHexes(gridRef.current));
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = arrowMoves[event.key];
    if (move === undefined) return;
    const next = tabIndex + move;
    if (next < 0 || next >= paletteColors.length) return;
    event.preventDefault();
    setActiveIndex(next);
    gridRef.current?.querySelectorAll("button")[next]?.focus();
  };

  return (
    <fieldset
      aria-label={label}
      disabled={disabled}
      className={cn("m-0 flex min-w-0 border-0 p-0 text-ui-foreground disabled:cursor-not-allowed", mirrored ? "flex-col-reverse" : "flex-col", className)}
    >
      <div
        ref={gridRef}
        role="group"
        aria-label={`${label} palette`}
        onKeyDown={handleKeyDown}
        className="grid w-max gap-px"
        style={{ gridTemplateColumns: `repeat(${rowLength}, 0.75rem)` }}
      >
        {paletteColors.map(({ hue, step }, index) => (
          <button
            key={`${hue}-${step}`}
            type="button"
            aria-label={`${hue} ${step}`}
            aria-pressed={index === selectedIndex}
            tabIndex={index === tabIndex ? 0 : -1}
            onClick={(event) => {
              setActiveIndex(index);
              const [hex] = paintedSwatchHexes([event.currentTarget]) ?? [];
              if (hex) onValueChange(hex);
            }}
            className={cn(
              "relative size-3 rounded-[2px] outline-hidden focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ui-focus disabled:cursor-not-allowed forced-colors:forced-color-adjust-none",
              index === selectedIndex && "z-10 shadow-[0_0_0_1px_var(--color-ui-background),0_0_0_2.5px_var(--color-ui-foreground)]",
            )}
            style={{ backgroundColor: `var(--color-${hue}-${step})` }}
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <SelectInput
          label={`${label} format`}
          density="compact"
          appearance="line"
          value={format.id}
          disabled={disabled}
          onValueChange={(id) => setFormat(colorFormats.find((entry) => entry.id === id) ?? hexColorFormat)}
          options={colorFormats.map((entry) => ({ value: entry.id, label: entry.label }))}
          className="w-auto pl-0"
          fitOptions
          menuSide={mirrored ? "bottom" : "top"}
        />
        <div className="relative min-w-0 flex-1">
          {/* Read-only: clicking the value, or Enter on it, copies it; the icon only marks that. */}
          <TextInput
            readOnly
            aria-label={`${label} ${format.label} value, click to copy`}
            value={formatted}
            disabled={disabled}
            onClick={() => void clipboard.copy(formatted)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void clipboard.copy(formatted);
            }}
            className="w-full cursor-pointer pr-6 font-mono text-xs caret-transparent"
          />
          <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 grid h-7 w-6 place-items-end content-center">
            {copied ? <Check className="size-3.5 text-ui-accent" /> : <Copy className="size-3.5 text-ui-muted-foreground" />}
          </span>
        </div>
        <span role="status" className="sr-only">{copied ? "Copied" : clipboard.status === "failed" ? "Copy failed" : ""}</span>
      </div>
    </fieldset>
  );
}
