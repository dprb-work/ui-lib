export const katexOptions = {
  trust: false,
  // KaTeX 0.19 reports missing font metrics even when the browser can draw the glyph.
  strict: (code: string): "ignore" | "error" =>
    code === "symbolNotInFont" ? "ignore" : "error",
  maxExpand: 1000,
  maxSize: 20,
};
