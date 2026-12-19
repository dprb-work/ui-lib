import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";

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

const baseClasses =
  "relative inline-flex items-center justify-center gap-ui-icon-text rounded-md border [font-family:inherit] font-semibold outline-hidden transition-colors disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0";

const sizeClasses: Record<ButtonSize | "icon", string> = {
  small: "h-7 px-2.5 text-xs [&_svg]:size-3.5",
  default: "h-8 px-3 text-xs [&_svg]:size-4",
  icon: "h-8 w-8 p-0 text-xs [&_svg]:size-4",
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-ui-accent bg-ui-accent text-ui-on-accent hover:bg-ui-accent-hover active:bg-ui-accent-press-fill focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-on-accent)]",
  secondary:
    "border-ui-border bg-ui-surface text-ui-surface-foreground hover:bg-ui-hover-fill active:bg-ui-press-fill focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-accent-link)]",
  ghost:
    "border-transparent bg-transparent text-ui-muted-foreground hover:bg-ui-hover-fill active:bg-ui-press-fill focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-accent-link)]",
  // Outlined at rest; hover and press fill with solid danger and switch to on-danger ink.
  danger:
    "border-ui-danger-ink bg-transparent text-ui-danger hover:border-ui-danger-hover hover:bg-ui-danger-hover hover:text-ui-on-danger active:border-ui-danger-press-fill active:bg-ui-danger-press-fill active:text-ui-on-danger focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-danger-ink)] hover:focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-on-danger)] active:focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-on-danger)]",
};

const toggleClasses =
  "border-ui-border bg-ui-muted text-ui-muted-foreground transition-none aria-[pressed=false]:enabled:hover:text-ui-foreground aria-pressed:bg-ui-surface aria-pressed:text-ui-accent focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-accent-link)]";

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
        iconOnly && variant !== "primary" && "focus-visible:border-ui-accent-link focus-visible:bg-ui-press-fill focus-visible:shadow-none",
        // The icon plate must not replace the solid red that carries on-danger ink.
        iconOnly && variant === "danger" && "hover:focus-visible:border-ui-on-danger hover:focus-visible:bg-ui-danger-hover active:focus-visible:border-ui-on-danger active:focus-visible:bg-ui-danger-press-fill",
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
        "pointer-events-none absolute top-1 right-1 size-1 rounded-full bg-ui-accent",
        variant === "primary" && "bg-ui-on-accent",
        variant === "danger" && "bg-current",
      )} />}
    </button>
  );

  return <Tooltip label={tooltip}>{button}</Tooltip>;
}
