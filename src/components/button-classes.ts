import { cn } from "../cn";
import type { ButtonSize, ButtonVariant } from "./Button";

// Filled buttons pair a dark fill with light text or a light fill with dark text; primary keeps the green hue at a dark value in both themes.
// The ring is a pseudo-element border rather than an outline: an outline at a 2px offset rounds to device pixels on its own
// and can land a pixel off the button under fractional display scaling, while the pseudo-element rounds with the button.
// It sits outside the button by default. A frame whose edge a button sits flush against sets the inherited
// --ui-focus-offset (the ring's outer edge from the button's inner border edge) to 0px and --ui-focus-color, so the ring
// is drawn inside the button's border in that color instead of being cut by the frame or touching its border. Primary
// and danger buttons keep their own ring color, which an inside ring can match their fill with, so such frames hold
// ghost or secondary buttons.
export const baseClasses =
  "relative inline-flex items-center justify-center gap-ui-icon-text rounded-md border [font-family:inherit] font-semibold outline-hidden [--ui-feedback-tint:var(--color-ui-foreground)] [--ui-press-weight:24%] [--ui-focus-ring:var(--ui-focus-color,color-mix(in_oklab,var(--color-ui-muted-foreground)_55%,var(--color-ui-foreground)))] [--ui-focus-width:2px] [--ui-button-border:1px] transition-colors focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-[calc(-1*var(--ui-focus-offset,calc(var(--ui-focus-width)+2px+var(--ui-button-border))))] focus-visible:after:rounded-[calc(var(--radius-md)-var(--ui-button-border)+var(--ui-focus-offset,calc(var(--ui-focus-width)+2px+var(--ui-button-border))))] focus-visible:after:border-solid focus-visible:after:border-[length:var(--ui-focus-width)] focus-visible:after:border-(--ui-focus-ring) disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0";

export const sizeClasses: Record<ButtonSize | "icon", string> = {
  // A leading icon sits 2px further out than the text inset, so the icon-to-text gap leaves the text where it was.
  small: "h-7 px-2 has-[>svg:first-child]:pl-1.5 text-xs [&_svg]:size-3.5",
  default: "h-8 px-3 has-[>svg:first-child]:pl-2.5 text-xs [&_svg]:size-4",
  icon: "h-8 w-8 p-0 text-xs [&_svg]:size-4",
};

export const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-ui-primary bg-ui-primary text-ui-on-primary hover:border-ui-primary-hover hover:bg-ui-primary-hover active:border-ui-primary-press active:bg-ui-primary-press [--ui-focus-ring:var(--color-ui-focus)] dark:[--ui-focus-width:1px]",
  secondary:
    "border-ui-border bg-ui-surface text-ui-surface-foreground hover:bg-ui-hover-fill active:bg-ui-press-fill",
  ghost:
    "border-transparent bg-transparent text-ui-muted-foreground hover:bg-ui-hover-fill active:bg-ui-press-fill",
  // Outlined at rest with a 2px border; hover and press fill with solid danger and switch to on-danger ink.
  danger:
    "border-2 border-ui-danger-ink bg-transparent text-ui-danger hover:border-ui-danger-hover hover:bg-ui-danger-hover hover:text-ui-on-danger active:border-ui-danger-press-fill active:bg-ui-danger-press-fill active:text-ui-on-danger [--ui-focus-ring:var(--color-ui-focus)] [--ui-button-border:2px] dark:border-ui-danger-hover dark:[--ui-focus-width:1px]",
};

// A select trigger is a button without being this component; this keeps one owner for button looks.
export function buttonClasses(variant: ButtonVariant, size: ButtonSize) {
  return cn(baseClasses, sizeClasses[size], variantClasses[variant]);
}
