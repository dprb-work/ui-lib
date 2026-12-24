import { RadioGroup as RadixRadioGroup } from "radix-ui";

import { cn } from "../cn";

export type RadioOption = Readonly<{ value: string; label: string; disabled?: boolean }>;

export type RadioGroupProps = {
  label: string;
  options: readonly RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  name?: string;
  className?: string;
};

// Next (live design session): a plain radio list, just the options. A card-like choice is a separate component.
export function RadioGroup({ label, options, className, ...groupProps }: RadioGroupProps) {
  return (
    <RadixRadioGroup.Root {...groupProps} aria-label={label} className={cn("grid gap-2", className)}>
      {options.map((option) => (
        <label key={option.value} className={cn("flex items-center gap-2 text-sm", option.disabled || groupProps.disabled ? "cursor-not-allowed text-ui-muted-foreground" : "cursor-pointer")}>
          <RadixRadioGroup.Item
            value={option.value}
            disabled={option.disabled}
            className="grid size-4 shrink-0 place-items-center rounded-full border border-ui-border bg-ui-surface outline-hidden [--ui-feedback-tint:var(--color-ui-foreground)] transition-colors enabled:hover:bg-ui-hover-fill enabled:active:bg-ui-press-fill focus-visible:border-2 data-[state=checked]:border-ui-accent data-[state=checked]:focus-visible:border-ui-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RadixRadioGroup.Indicator className="size-2 rounded-full bg-ui-accent forced-colors:bg-[ButtonText]" />
          </RadixRadioGroup.Item>
          {option.label}
        </label>
      ))}
    </RadixRadioGroup.Root>
  );
}
