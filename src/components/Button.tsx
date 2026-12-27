import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";
import { baseClasses, sizeClasses, variantClasses } from "./button-classes";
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
        variant === "primary" && "bg-ui-on-primary",
        variant === "danger" && "bg-current",
      )} />}
    </button>
  );

  return <Tooltip label={tooltip}>{button}</Tooltip>;
}
