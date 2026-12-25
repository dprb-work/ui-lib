import { type ComponentPropsWithoutRef, type ReactNode, useEffect, useState } from "react";

import { cn } from "../cn";

// Long enough that a fast load never paints a skeleton, short enough that a slow one shows it before the wait feels empty.
const skeletonDelayMs = 200;

// True once `loading` has lasted `delayMs`; false again the moment it ends, so ready content never waits on a hold.
export function useSkeletonDelay(loading: boolean, delayMs = skeletonDelayMs) {
  const [elapsed, setElapsed] = useState(false);
  // A finished load forgets the elapsed delay during render, so the next load waits again from zero.
  if (!loading && elapsed) setElapsed(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setElapsed(true), delayMs);
    return () => clearTimeout(timer);
  }, [loading, delayMs]);
  return loading && elapsed;
}

export type SkeletonProps = Omit<ComponentPropsWithoutRef<"span">, "children">;

// A placeholder block. The parent gives it its shape through className (`h-4 w-32`, `size-8 rounded-full`). Muted alone
// nearly matches the light page background, so the light fill leans 60% toward the border; in dark that mix reads as a
// filled panel, and plain muted already stands apart.
export function Skeleton({ className, ...skeletonProps }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      data-ui-skeleton=""
      className={cn("ui-skeleton block rounded-sm bg-[color-mix(in_oklab,var(--color-ui-muted),var(--color-ui-border)_60%)] dark:bg-ui-muted", className)}
      {...skeletonProps}
    />
  );
}

export type SkeletonTextProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  lines?: number;
};

// Each line is one line box tall (1lh) with the bar centered in it, so the placeholder takes the height of the text it
// stands for at whatever font size and line height it inherits. The last line is shorter, like the end of a paragraph.
export function SkeletonText({ lines = 3, className, ...textProps }: SkeletonTextProps) {
  return (
    <span aria-hidden="true" className={cn("block", className)} {...textProps}>
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="flex h-[1lh] items-center">
          <Skeleton className={cn("h-[0.75em] w-full", lines > 1 && index === lines - 1 && "w-3/5")} />
        </span>
      ))}
    </span>
  );
}

export type SkeletonRegionProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "aria-busy"> & {
  loading: boolean;
  // What screen readers hear while the skeleton shows, such as "Loading messages".
  label: string;
  skeleton: ReactNode;
  delayMs?: number;
  children: ReactNode;
};

// The region that loads: busy while loading, then the skeleton after the delay, then the content. The status text stays
// mounted so the announcement is reliable; it carries the label only while the skeleton shows.
export function SkeletonRegion({ loading, label, skeleton, delayMs, children, ...regionProps }: SkeletonRegionProps) {
  const showSkeleton = useSkeletonDelay(loading, delayMs);
  return (
    <div aria-busy={loading} {...regionProps}>
      <span role="status" className="sr-only">
        {showSkeleton ? label : ""}
      </span>
      {loading ? showSkeleton && skeleton : children}
    </div>
  );
}
