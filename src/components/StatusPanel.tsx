import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "../cn";

export type StatusPanelProps = Omit<ComponentPropsWithRef<"section">, "title"> & {
  title: ReactNode;
  icon?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  tone?: "neutral" | "danger";
};

export function StatusPanel({
  title,
  icon,
  description,
  actions,
  tone = "neutral",
  className,
  ref,
  ...sectionProps
}: StatusPanelProps) {
  return (
    <section
      ref={ref}
      className={cn(
        "mx-auto grid w-full max-w-2xl gap-3 rounded-lg border border-ui-border bg-ui-surface p-6 text-ui-surface-foreground",
        tone === "danger" && "border-ui-danger",
        className,
      )}
      {...sectionProps}
    >
      <h1 className="m-0 text-2xl font-semibold tracking-tight">
        {icon ? <span className="flex min-w-0 items-baseline gap-ui-icon-text"><span aria-hidden="true" className="block h-[calc((1cap+1ex)/2)] shrink-0 [&_svg]:block [&_svg]:translate-y-[calc((1cap+1ex)/4-50%)]">{icon}</span><span className="min-w-0">{title}</span></span> : title}
      </h1>
      {description ? <div className="text-sm leading-6 text-ui-muted-foreground">{description}</div> : null}
      {actions ? <div className="flex flex-wrap justify-end gap-2 pt-1">{actions}</div> : null}
    </section>
  );
}
