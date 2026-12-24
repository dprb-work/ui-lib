import { Check } from "lucide-react";
import { Checkbox as RadixCheckbox, Switch as RadixSwitch } from "radix-ui";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";

export type SwitchProps = Omit<
  ComponentPropsWithRef<typeof RadixSwitch.Root>,
  "aria-label" | "children" | "title"
> & {
  label: string;
  tooltip?: ReactNode | false;
};

export type CheckboxProps = Omit<
  ComponentPropsWithRef<typeof RadixCheckbox.Root>,
  "aria-label" | "children" | "title"
> & {
  label: string;
  tooltip?: ReactNode | false;
};

export function Switch({ label, className, tooltip, ref, ...switchProps }: SwitchProps) {
  const control = (
    <RadixSwitch.Root
      {...switchProps}
      ref={ref}
      aria-label={label}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded-full bg-ui-border outline-hidden [--ui-control-fill:var(--color-ui-border)] [--ui-feedback-tint:var(--color-ui-foreground)] transition-colors enabled:hover:bg-ui-hover-fill enabled:active:bg-ui-press-fill focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:-inset-1 focus-visible:after:rounded-full focus-visible:after:border-2 focus-visible:after:border-ui-focus focus-visible:after:content-[''] data-[state=checked]:bg-ui-accent data-[state=checked]:hover:bg-ui-accent-hover data-[state=checked]:active:bg-ui-accent-press-fill dark:data-[state=checked]:bg-ui-primary dark:data-[state=checked]:hover:bg-ui-primary-hover dark:data-[state=checked]:active:bg-ui-primary-press disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      {/* Chrome applies display scaling as layout zoom, so a 2px inset becomes 2.5 device px and a
          separately snapped knob box sits a pixel off center. The SVG maps onto the track's own
          snapped box and anti-aliases the circle there, keeping both gaps equal at any scale. */}
      <svg aria-hidden="true" viewBox="0 0 36 20" className="pointer-events-none absolute inset-0 size-full">
        <RadixSwitch.Thumb asChild>
          <circle cx="10" cy="10" r="8" className="fill-ui-surface transition-transform data-[state=checked]:translate-x-4 forced-colors:forced-color-adjust-none forced-colors:fill-[ButtonText]" />
        </RadixSwitch.Thumb>
      </svg>
    </RadixSwitch.Root>
  );

  return <Tooltip label={tooltip}>{control}</Tooltip>;
}

export function Checkbox({ label, className, tooltip, ref, ...checkboxProps }: CheckboxProps) {
  const control = (
    <RadixCheckbox.Root
      {...checkboxProps}
      ref={ref}
      aria-label={label}
      className={cn(
        "relative grid size-4 shrink-0 place-items-center rounded-sm border border-ui-muted-foreground bg-ui-surface text-ui-on-accent outline-hidden [--ui-feedback-tint:var(--color-ui-foreground)] transition-colors enabled:hover:border-ui-accent enabled:hover:bg-ui-hover-fill enabled:active:border-ui-accent enabled:active:bg-ui-press-fill focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:-inset-1 focus-visible:after:rounded-[7px] focus-visible:after:border-2 focus-visible:after:border-ui-focus data-[state=checked]:border-ui-accent data-[state=checked]:bg-ui-accent data-[state=checked]:hover:bg-ui-accent-hover data-[state=checked]:active:bg-ui-accent-press-fill disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      <RadixCheckbox.Indicator>
        <Check aria-hidden="true" className="size-[0.6875rem]" strokeWidth={3} />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );

  return <Tooltip label={tooltip}>{control}</Tooltip>;
}
