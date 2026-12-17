/// <reference types="node" />
import { readFileSync } from "node:fs";
import Color from "colorjs.io";
import { munkres } from "munkres";

type Contrast = { background: string; minimum: number };
type Mapping = { tokens: Record<string, string>; distances: Record<string, number> };

const theme = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
const palette = new Map<string, Color>();
for (const [, name, paint] of theme.matchAll(/^[ \t]*(--color-ui-palette-[\w-]+):([^;\n]+);/gm)) {
  palette.set(`var(${name})`, new Color(paint.trim()).to("oklab"));
}

export function mapPalette(colors: Record<string, string>, contrast?: Contrast): Mapping {
  const roles = Object.keys(colors);
  const stops = eligibleStops(contrast);
  if (roles.length > stops.length) {
    throw new RangeError(`${roles.length} roles need distinct colors; only ${stops.length} stops qualify`);
  }
  if (!roles.length) return { tokens: {}, distances: {} };

  const costs = roles.map((role) => {
    const target = hexColor(colors[role]).to("oklab");
    return stops.map(([, color]) => target.distance(color, "oklab"));
  });
  const matches = munkres(costs);
  return {
    tokens: Object.fromEntries(matches.map(([row, column]) => [roles[row], stops[column][0]])),
    distances: Object.fromEntries(matches.map(([row, column]) => [roles[row], costs[row][column]])),
  };
}

export function checkMapping(tokens: Record<string, string>): void {
  const seen = new Set<string>();
  for (const [role, token] of Object.entries(tokens)) {
    if (!palette.has(token)) throw new TypeError(`${role}: expected a UI palette reference, got ${token}`);
    if (seen.has(token)) throw new RangeError(`${role}: repeated palette reference ${token}`);
    seen.add(token);
  }
}

function eligibleStops(contrast?: Contrast) {
  const stops = [...palette];
  if (!contrast) return stops;
  const { minimum, background } = contrast;
  if (!Number.isFinite(minimum) || minimum < 1 || minimum > 21) {
    throw new RangeError("Minimum contrast must be between 1 and 21");
  }
  const backdrop = hexColor(background);
  return stops.filter(([, color]) => color.contrastWCAG21(backdrop) >= minimum);
}

function hexColor(value: string) {
  if (!/^#[\da-f]{6}$/i.test(value)) throw new TypeError(`Expected #rrggbb, got ${value}`);
  return new Color(value);
}
