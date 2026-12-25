import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import { cn } from "../../cn";
import { IconButton } from "../../components/IconButton";

export type ReasoningStepperProps = {
  value: string;
  // Ordered from least to most reasoning; each model brings its own list.
  values: readonly string[];
  onChange: (value: string) => void | Promise<void>;
  disabled?: boolean;
  className?: string;
};

function levelLabel(level: string) {
  return level === "xhigh" ? "Extra high" : level.charAt(0).toUpperCase() + level.slice(1);
}

export function ReasoningStepper({ value, values, onChange, disabled, className }: ReasoningStepperProps) {
  // Shows the requested level while an asynchronous change is still being applied.
  const [pending, setPending] = useState<string | null>(null);
  const shown = pending ?? value;
  const index = values.indexOf(shown);
  const label = index >= 0 ? levelLabel(shown) : "Default";
  const atLowest = index <= 0;
  const atHighest = index < 0 || index >= values.length - 1;

  async function step(by: -1 | 1) {
    if (by < 0 ? atLowest : atHighest) return;
    const next = values[index + by];
    setPending(next);
    try {
      await onChange(next);
    } finally {
      // A later step may already be pending; only the step that set it clears it.
      setPending((current) => current === next ? null : current);
    }
  }

  // At either end the button only looks and reads disabled: a disabled attribute would drop keyboard focus to the page.
  const endClassName = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

  return (
    <div role="group" aria-label={`Reasoning: ${label}`} className={cn("flex shrink-0 items-center", className)}>
      <IconButton
        label="Less reasoning"
        size="small"
        disabled={disabled}
        aria-disabled={atLowest || undefined}
        className={endClassName}
        onClick={() => void step(-1)}
      >
        <Minus aria-hidden="true" />
      </IconButton>
      {/* A rising meter with one bar per step above the lowest level, so the lowest level (such as off) lights none. */}
      <span aria-hidden="true" className={cn("flex h-4 items-end gap-0.5 px-1", disabled && "opacity-50")}>
        {values.slice(1).map((level, step) => (
          <span
            key={level}
            className={cn("w-1.5 rounded-[1px]", step < index ? "bg-ui-foreground" : "bg-ui-muted-foreground/30")}
            style={{ height: `${30 + (values.length > 2 ? (step / (values.length - 2)) * 70 : 70)}%` }}
          />
        ))}
      </span>
      <span role="status" className="sr-only">{label}</span>
      <IconButton
        label="More reasoning"
        size="small"
        disabled={disabled}
        aria-disabled={atHighest || undefined}
        className={endClassName}
        onClick={() => void step(1)}
      >
        <Plus aria-hidden="true" />
      </IconButton>
    </div>
  );
}
