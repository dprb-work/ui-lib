import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";
import { indicatorDotClassName } from "./indicatorDot";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "small" | "default";

export type ButtonProps = Omit<ComponentPropsWithRef<"button">, "title"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  tooltip?: ReactNode | false;
  indicator?: boolean;
};

type ButtonControlProps = Omit<ButtonProps, "size"> & {
  size?: ButtonSize | "icon";
};

// Next: every button is either a dark fill with light text or a light fill with dark text. Primary keeps the green hue at a dark value in both themes.
// Focus is a ring outside every variant, so it never looks like hover or press; press is a deeper fill than hover.
// The ring is a pseudo-element border rather than an outline: an outline at a 2px offset rounds to device pixels on its own
// and can land a pixel off the button under fractional display scaling, while the pseudo-element rounds with the button.
// Primary takes the shared focus color; the others keep a neutral ring, a step darker than secondary text.
const baseClasses =
  "relative inline-flex items-center justify-center gap-ui-icon-text rounded-md border [font-family:inherit] font-semibold outline-hidden [--ui-feedback-tint:var(--color-ui-foreground)] [--ui-press-weight:24%] [--ui-focus-ring:color-mix(in_oklab,var(--color-ui-muted-foreground)_55%,var(--color-ui-foreground))] [--ui-focus-width:2px] [--ui-button-border:1px] transition-colors focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-[calc(-1*(var(--ui-focus-width)+2px+var(--ui-button-border)))] focus-visible:after:rounded-[calc(var(--radius-md)+2px+var(--ui-focus-width))] focus-visible:after:border-solid focus-visible:after:border-[length:var(--ui-focus-width)] focus-visible:after:border-(--ui-focus-ring) disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0";

const sizeClasses: Record<ButtonSize | "icon", string> = {
  // A leading icon sits 2px further out than the text inset, so the icon-to-text gap leaves the text where it was.
  small: "h-7 px-2 has-[>svg:first-child]:pl-1.5 text-xs [&_svg]:size-3.5",
  default: "h-8 px-3 has-[>svg:first-child]:pl-2.5 text-xs [&_svg]:size-4",
  icon: "h-8 w-8 p-0 text-xs [&_svg]:size-4",
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-ui-primary bg-ui-primary text-ui-on-primary hover:border-ui-primary-hover hover:bg-ui-primary-hover active:border-ui-primary-press active:bg-ui-primary-press [--ui-focus-ring:var(--color-ui-focus)] dark:[--ui-focus-width:1px]",
  secondary:
    "border-ui-border bg-ui-surface text-ui-surface-foreground hover:bg-ui-hover-fill active:bg-ui-press-fill",
  ghost:
    "border-transparent bg-transparent text-ui-muted-foreground hover:bg-ui-hover-fill active:bg-ui-press-fill",
  // Outlined at rest with a 2px border; hover and press fill with solid danger and switch to on-danger ink.
  // Dark theme: border and text two steps darker on the danger scale (ink -> danger -> danger-hover).
  danger:
    "border-2 border-ui-danger-ink bg-transparent text-ui-danger hover:border-ui-danger-hover hover:bg-ui-danger-hover hover:text-ui-on-danger active:border-ui-danger-press-fill active:bg-ui-danger-press-fill active:text-ui-on-danger [--ui-focus-ring:var(--color-ui-danger-ink)] [--ui-button-border:2px] dark:border-ui-danger-hover dark:text-ui-danger-hover dark:[--ui-focus-ring:var(--color-ui-danger-hover)] dark:[--ui-focus-width:1px]",
};

// For controls that are buttons but not this component (a select trigger); keeps one owner for button looks.
export function buttonClasses(variant: ButtonVariant, size: ButtonSize | "icon") {
  return cn(baseClasses, sizeClasses[size], variantClasses[variant]);
}

const toggleClasses =
  "border-ui-border bg-ui-muted text-ui-muted-foreground transition-none aria-[pressed=false]:enabled:hover:text-ui-foreground aria-pressed:bg-ui-surface aria-pressed:text-ui-foreground";

export function Button(props: ButtonProps) {
  return <ButtonControl {...props} />;
}

export function ButtonControl({
  className,
  children,
  "aria-busy": ariaBusy,
  size = "default",
  type = "button",
  variant = "primary",
  tooltip,
  indicator = false,
  ref,
  ...buttonProps
}: ButtonControlProps) {
  const busy = ariaBusy === true || ariaBusy === "true";
  const selected = buttonProps["aria-pressed"] === true || buttonProps["aria-pressed"] === "true";
  const iconOnly = size === "icon";
  const toggle = !iconOnly && variant === "secondary" && buttonProps["aria-pressed"] !== undefined;
  const button = (
    <button
      {...buttonProps}
      ref={ref}
      type={type}
      aria-busy={ariaBusy}
      className={cn(
        baseClasses,
        sizeClasses[size],
        toggle ? toggleClasses : variantClasses[variant],
        selected && (variant === "ghost" || (iconOnly && variant !== "primary")) && "text-ui-accent",
        className,
      )}
    >
      {busy && (
        <LoaderCircle
          data-ui-busy-spinner=""
          aria-hidden="true"
          className={cn("size-4 shrink-0 animate-spin motion-reduce:animate-none", iconOnly && "absolute inset-0 m-auto")}
        />
      )}
      {iconOnly ? (
        // Keep the wrapper in both states so busy changes never remount caller content.
        <span data-ui-busy-content="" className={cn("inline-flex items-center justify-center", busy && "opacity-0")}>
          {children}
        </span>
      ) : children}
      {indicator && <span aria-hidden="true" className={cn(
        indicatorDotClassName,
        variant === "primary" && "bg-ui-on-accent",
        variant === "danger" && "bg-current",
      )} />}
    </button>
  );

  return <Tooltip label={tooltip}>{button}</Tooltip>;
}
