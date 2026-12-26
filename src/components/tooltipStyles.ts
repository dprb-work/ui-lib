export type TooltipSize = "label" | "data";

const tooltipSurface = "z-50 rounded-sm bg-ui-tooltip px-2 py-1 text-xs text-ui-tooltip-foreground shadow-md";

// One surface for every tooltip. The size describes the content, never what opened it.
export const tooltipSurfaceClassName = {
  label: `${tooltipSurface} max-w-64 text-balance`,
  data: `${tooltipSurface} grid min-w-36 max-w-80 gap-1 text-left tabular-nums`,
} as const satisfies Record<TooltipSize, string>;
