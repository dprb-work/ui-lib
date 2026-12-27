import { CircleAlert, Info, OctagonAlert, TriangleAlert } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "../cn";

// The callout kinds Reporter uses, so a report note and a product message mean the same thing.
export type StatusMessageKind = "note" | "important" | "warning" | "caution";

type Marker = { kind: StatusMessageKind; icon?: ReactNode } | { kind?: never; icon: ReactNode };

export type StatusMessageProps = Omit<ComponentPropsWithRef<"p">, "children"> &
  Marker & {
    children: ReactNode;
  };

const kindIcons: Record<StatusMessageKind, ReactNode> = {
  note: <Info className="size-4 text-ui-info-ink" />,
  important: <CircleAlert className="size-4 text-ui-accent-link" />,
  warning: <TriangleAlert className="size-4 text-ui-warning-ink" />,
  caution: <OctagonAlert className="size-4 text-ui-danger-ink" />,
};

export function StatusMessage({ kind, icon, children, className, ref, ...props }: StatusMessageProps) {
  return (
    <p
      {...props}
      ref={ref}
      data-kind={kind}
      className={cn("m-0 flex min-w-0 items-baseline gap-ui-icon-text", className)}
    >
      {/* The wrapper is a box from the baseline up to the optical middle of the text (between x-height and cap height); its bottom
          is its baseline because the block icon gives it no line box, and the icon is shifted so its center sits on that middle. */}
      <span aria-hidden="true" className="block h-[calc((1cap+1ex)/2)] shrink-0 [&_svg]:block [&_svg]:translate-y-[calc((1cap+1ex)/4-50%)]">
        {icon ?? (kind && kindIcons[kind])}
      </span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}
