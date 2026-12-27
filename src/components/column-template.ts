// A bare fr track never shrinks below its content, so a narrowed column would push its neighbors instead of wrapping.
export function columnTemplate(widths: readonly number[]) {
  return widths.map((width) => `minmax(0, ${width}fr)`).join(" ");
}
