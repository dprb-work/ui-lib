export type PaintedBox = { left: number; top: number; width: number; height: number };

// Read the box Chromium renders for a View Transition pseudo-element from its computed style, not generated
// pseudo-element markup. A group may be placed by its offset, its transform or both: apply the offset, size and
// transform about its origin, as the browser paints it.
export function paintedBox(style: CSSStyleDeclaration): PaintedBox {
  const width = parseFloat(style.width);
  const height = parseFloat(style.height);
  const [originX, originY] = style.transformOrigin.split(" ").map(parseFloat);
  const placement = new DOMMatrixReadOnly()
    .translate(parseFloat(style.left) + originX, parseFloat(style.top) + originY)
    .multiply(new DOMMatrixReadOnly(style.transform))
    .translate(-originX, -originY);
  const corners = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => placement.transformPoint({ x, y }));
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}
