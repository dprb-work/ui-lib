export type RgbColor = Readonly<{
  red: number;
  green: number;
  blue: number;
}>;

type ColorFormatId = "hex" | "rgb" | "hsl" | "oklch";

export type ColorFormat = Readonly<{
  id: ColorFormatId;
  label: string;
  format: (color: RgbColor) => string;
}>;

const channelMax = 255;
const fullTurn = 360;
const percentMax = 100;
const hexPattern = /^#([0-9a-f]{6})$/i;

// sRGB transfer function (IEC 61966-2-1).
const srgbLinearLimit = 0.04045;
const srgbLinearSlope = 12.92;
const srgbOffset = 0.055;
const srgbGamma = 2.4;

type Vector = readonly [number, number, number];
type Matrix = readonly [Vector, Vector, Vector];

// OKLab matrices from Björn Ottosson's reference implementation.
const linearSrgbToLms: Matrix = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const lmsToOklab: Matrix = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];

function multiply([[a, b, c], [d, e, f], [g, h, i]]: Matrix, [x, y, z]: Vector): Vector {
  return [a * x + b * y + c * z, d * x + e * y + f * z, g * x + h * y + i * z];
}

function toLinear(channel: number): number {
  const value = channel / channelMax;
  return value <= srgbLinearLimit ? value / srgbLinearSlope : ((value + srgbOffset) / (1 + srgbOffset)) ** srgbGamma;
}

function toHexColor({ red, green, blue }: RgbColor): string {
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function parseHexColor(text: string): RgbColor | undefined {
  const hex = hexPattern.exec(text.trim())?.[1];
  if (!hex) return undefined;
  return {
    red: Number.parseInt(hex.slice(0, 2), 16),
    green: Number.parseInt(hex.slice(2, 4), 16),
    blue: Number.parseInt(hex.slice(4, 6), 16),
  };
}

function formatHsl({ red, green, blue }: RgbColor): string {
  const r = red / channelMax;
  const g = green / channelMax;
  const b = blue / channelMax;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let saturation = 0;
  if (delta > 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    // Hue sector of the largest channel, in sixths of a turn.
    let sector = (r - g) / delta + 4;
    if (max === r) sector = (g - b) / delta;
    else if (max === g) sector = (b - r) / delta + 2;
    hue = ((sector * fullTurn) / 6 + fullTurn) % fullTurn;
  }
  return `${Math.round(hue) % fullTurn} ${Math.round(saturation * percentMax)}% ${Math.round(lightness * percentMax)}%`;
}

function formatOklch({ red, green, blue }: RgbColor): string {
  const [l, m, s] = multiply(linearSrgbToLms, [toLinear(red), toLinear(green), toLinear(blue)]);
  const [lightness, a, b] = multiply(lmsToOklab, [Math.cbrt(l), Math.cbrt(m), Math.cbrt(s)]);
  const chroma = Math.hypot(a, b).toFixed(3);
  const hue = ((Math.atan2(b, a) * fullTurn) / (2 * Math.PI) + fullTurn) % fullTurn;
  // An achromatic color has no meaningful hue; show 0 rather than rounding noise.
  const shownHue = Number(chroma) === 0 ? "0" : (Number(hue.toFixed(1)) % fullTurn).toFixed(1);
  return `${lightness.toFixed(3)} ${chroma} ${shownHue}`;
}

export const hexColorFormat: ColorFormat = { id: "hex", label: "Hex", format: toHexColor };

export const colorFormats: readonly ColorFormat[] = [
  hexColorFormat,
  { id: "rgb", label: "RGB", format: ({ red, green, blue }) => `${red} ${green} ${blue}` },
  { id: "hsl", label: "HSL", format: formatHsl },
  { id: "oklch", label: "OKLCH", format: formatOklch },
];
