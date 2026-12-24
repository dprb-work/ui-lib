import { ExternalLink } from "lucide-react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { cn } from "../cn";
import { linkTarget, NewTabHint } from "./Link";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

type BadgeBaseProps = {
  tone?: BadgeTone;
  children?: ReactNode;
  className?: string;
};

// With `href` the badge is a link chip (a citation or source): link-colored, outlined, with hover, focus and an external-link icon.
export type BadgeProps =
  | (BadgeBaseProps & Omit<ComponentPropsWithoutRef<"span">, keyof BadgeBaseProps> & { href?: undefined })
  | (BadgeBaseProps & Omit<ComponentPropsWithoutRef<"a">, keyof BadgeBaseProps> & { href: string });

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-ui-muted text-ui-muted-foreground",
  info: "bg-ui-info-fill text-ui-info-ink",
  success: "bg-ui-success-fill text-ui-success-ink",
  warning: "bg-ui-warning-fill text-ui-warning-ink",
  danger: "bg-ui-danger-fill text-ui-danger-ink",
};

// A leading icon sits 2px further out than the text inset, so the icon-to-text gap leaves the text where it was.
const shapeClassName =
  "inline-flex items-center gap-ui-icon-text rounded-full px-2 py-0.5 has-[>svg:first-child]:pl-1.5 [font-family:inherit] text-xs font-semibold [&_svg]:size-3 [&_svg]:shrink-0";

const linkClassName =
  "align-baseline bg-ui-muted text-ui-accent-link outline-hidden ring-1 ring-ui-border ring-inset [--ui-control-fill:var(--color-ui-muted)] [--ui-feedback-tint:var(--color-ui-foreground)] hover:bg-ui-hover-fill hover:text-ui-foreground active:bg-ui-press-fill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ui-focus";

export function Badge(props: BadgeProps) {
  if (props.href === undefined) {
    const { className, tone = "neutral", ...spanProps } = props;
    return <span {...spanProps} className={cn(shapeClassName, toneClasses[tone], className)} />;
  }
  const { className, tone: _tone, children, href, ...linkProps } = props;
  const target = linkTarget(href, linkProps.download !== undefined);
  return (
    <a {...target} {...linkProps} href={href} className={cn(shapeClassName, linkClassName, className)}>
      {target && <ExternalLink aria-hidden="true" />}
      {children}
      {target && <NewTabHint />}
    </a>
  );
}
