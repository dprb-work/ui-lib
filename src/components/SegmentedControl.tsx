import type { ReactNode } from "react";

import { cn } from "../cn";

export type SegmentedControlOption<Value extends string = string> = {
  value: Value;
  label: string;
  disabled?: boolean;
};

export type SegmentedControlProps<Value extends string = string> = {
  ariaLabel: string;
  options: readonly SegmentedControlOption<Value>[];
  value: Value | null;
  onValueChange: (value: Value) => void;
  children?: (option: SegmentedControlOption<Value>) => ReactNode;
  className?: string;
  buttonClassName?: string;
};

export const selectionTrack =
  "relative isolate inline-grid h-8 min-h-min min-w-0 grid-flow-col auto-cols-fr rounded-md border border-ui-border bg-ui-muted";

export const selectionTrigger =
  "relative z-10 inline-flex min-w-0 items-center justify-center gap-ui-icon-text rounded-[calc(var(--radius-md)-1px)] px-2.5 text-xs leading-tight font-semibold wrap-anywhere text-ui-muted-foreground outline-hidden [--ui-control-fill:var(--color-ui-muted)] [--ui-feedback-tint:var(--color-ui-foreground)] focus-visible:shadow-[inset_0_0_0_1px_var(--color-ui-muted-foreground)] disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:text-ui-accent aria-selected:text-ui-accent aria-[pressed=false]:enabled:hover:bg-ui-hover-fill aria-[pressed=false]:enabled:hover:text-ui-foreground aria-[selected=false]:enabled:hover:bg-ui-hover-fill aria-[selected=false]:enabled:hover:text-ui-foreground [&_svg]:size-3.5 [&_svg]:shrink-0";

type SelectionIndicatorProps = {
  options: readonly { value: string }[];
  value: string | null;
};

export function SelectionIndicator({ options, value, ...attributes }: SelectionIndicatorProps) {
  const index = options.findIndex((option) => option.value === value);
  if (index < 0) return null;

  // Percentages follow the grid on resize without animating a stale pixel measurement.
  return (
    <span
      {...attributes}
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 start-0 rounded-[calc(var(--radius-md)-1px)] bg-ui-surface transition-transform duration-200 ease-out motion-reduce:transition-none forced-colors:border-2 forced-colors:border-[Highlight] rtl:[--slide-direction:-1]"
      style={{
        width: `${100 / options.length}%`,
        transform: `translateX(calc(${index * 100}% * var(--slide-direction, 1)))`,
      }}
    />
  );
}

export function SegmentedControl<Value extends string>({
  ariaLabel,
  options,
  value,
  onValueChange,
  children,
  className,
  buttonClassName,
}: SegmentedControlProps<Value>) {
  return (
    <div
      className={cn(selectionTrack, className)}
      role="group"
      aria-label={ariaLabel}
      data-ui-segmented-control=""
    >
      <SelectionIndicator options={options} value={value} data-ui-segment-indicator="" />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          disabled={option.disabled}
          className={cn(selectionTrigger, buttonClassName)}
          onClick={() => onValueChange(option.value)}
        >
          {children ? children(option) : <span>{option.label}</span>}
        </button>
      ))}
    </div>
  );
}
