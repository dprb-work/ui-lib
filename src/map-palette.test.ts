// @vitest-environment node
import { describe, expect, test } from "vitest";

import { checkMapping, mapPalette } from "../scripts/map-palette";
import { syntaxPalettes } from "../scripts/syntax-palettes";

function token(stop: string) {
  return `var(--color-ui-palette-${stop})`;
}

// Independent WCAG 4.5:1 cutoffs for the authored stops on #f8fafc and #000310.
const readable = {
  light: [
    "blue-750", "amber-750", "green-750", "violet-700", "magenta-700", "copper-700",
    "blue-950", "amber-950", "green-950",
  ].map(token),
  dark: [
    "blue-50", "amber-50", "green-50", "blue-600", "amber-600", "green-600",
    "blue-650", "amber-650", "green-650", "violet-650", "rose-650", "magenta-650",
    "olive-650", "pearl-650", "copper-650", "cyan-650", "blue-700", "pearl-700",
  ].map(token),
};

describe("mapPalette", () => {
  test("minimizes total OKLab distance rather than taking the first or closest pair", () => {
    // Both greens prefer Green 750, both blues Blue 750. Greedy shortest-first
    // misassigns the greens; minimizing squared distances misassigns the blues.
    const result = mapPalette({ sea: "#447777", pine: "#006633", iris: "#4433bb", lake: "#336699" });

    expect(result.tokens).toEqual({
      sea: token("pearl-700"),
      pine: token("green-750"),
      iris: token("violet-700"),
      lake: token("blue-750"),
    });
    expect(result.distances.sea).toBeCloseTo(0.06034734, 6);
    expect(result.distances.pine).toBeCloseTo(0.06914496, 6);
    expect(result.distances.iris).toBeCloseTo(0.16500524, 6);
    expect(result.distances.lake).toBeCloseTo(0.01423268, 6);
  });

  test("uses the authored OKLCH stop without rounding it to 8-bit RGB", () => {
    const result = mapPalette({ frost: "#f4f9ff" });
    expect(result.tokens.frost).toBe(token("blue-50"));
    expect(result.distances.frost).toBeCloseTo(0.00140178, 6);
  });

  test("assigns all 29 curated stops once, even to identical colors, but cannot reuse a stop", () => {
    const curated = [...readable.light, ...readable.dark, token("amber-700"), token("rose-700")];
    const colors = Object.fromEntries(curated.map((_, index) => [String(index), "#50956f"]));
    const { tokens } = mapPalette(colors);

    expect(Object.values(tokens).sort()).toEqual(curated.sort());
    checkMapping(tokens);
    expect(() => mapPalette({ ...colors, extra: "#50956f" })).toThrow(Error);
  });

  test.each([
    { contrast: undefined, stop: "amber-700" },
    { contrast: { background: "#ffffff", minimum: 4.6 }, stop: "amber-700" },
    { contrast: { background: "#ffffff", minimum: 4.7 }, stop: "amber-750" },
    { contrast: { background: "#222222", minimum: 4.7 }, stop: "amber-600" },
  ])("matches a raw ramp color to $stop after filtering by $contrast", ({ contrast, stop }) => {
    const result = mapPalette({ label: "#8f6732" }, contrast);
    expect(result.tokens.label).toBe(token(stop));
  });

  test("fails when the contrast filter leaves too few distinct stops", () => {
    const contrast = { background: "#ffffff", minimum: 10 };
    const colors = { a: "#15212e", b: "#271e12", c: "#10251b" };
    expect(mapPalette(colors, contrast).tokens).toEqual({
      a: token("blue-950"), b: token("amber-950"), c: token("green-950"),
    });
    expect(() => mapPalette({ ...colors, d: "#000000" }, contrast)).toThrow(Error);
  });

  test("refuses malformed input instead of reporting a plausible match", () => {
    expect(mapPalette({ label: "#50956f" }).distances.label).toBeCloseTo(0, 6);
    expect(() => mapPalette({ label: "#50956z" })).toThrow(Error);
  });
});

test.each([
  "#9b6b29",
  "var(--color-amber-700)",
  "var(--color-ui-danger)",
  "var(--color-ui-palette-green-700)",
  "var(--color-ui-palette-amber-700, #9b6b29)",
  token("blue-650"),
])("checkMapping rejects a non-palette value or repeated token: %s", (second) => {
  const valid = { first: token("blue-650"), second: token("amber-700") };
  checkMapping(valid);
  expect(() => checkMapping({ ...valid, second })).toThrow(Error);
});

test.each(["light", "dark"] as const)("syntax palettes offer three readable, distinct %s mappings", (mode) => {
  const roles = ["comment", "keyword", "literal", "number", "string", "title"];
  const variants = [syntaxPalettes.default, syntaxPalettes.cool, syntaxPalettes.warm];
  const mappings = variants.map((variant) => {
    const { tokens, distances } = variant[mode];
    expect(Object.keys(tokens).sort()).toEqual(roles);
    expect(Object.keys(distances).sort()).toEqual(roles);
    expect(new Set(Object.values(tokens)).size).toBe(roles.length);
    for (const role of roles) {
      expect(readable[mode]).toContain(tokens[role]);
      expect(Number.isFinite(distances[role])).toBe(true);
      expect(distances[role]).toBeGreaterThanOrEqual(0);
    }
    return roles.map((role) => tokens[role]).join(" ");
  });
  expect(new Set(mappings).size).toBe(variants.length);
});
