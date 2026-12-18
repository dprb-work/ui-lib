import { Bot } from "lucide-react";
import type { KeyboardEvent } from "react";

import { cn } from "../../cn";
import { SelectInput } from "../../components/Inputs";
import { ReasoningSlider } from "./ReasoningSlider";

export type ModelControlOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type ModelControlsProps = {
  value: string;
  options: readonly ModelControlOption[];
  onValueChange: (value: string) => void;
  disabled?: boolean;
  tooltip?: string;
  reasoning?: {
    value: string;
    values: readonly string[];
    onValueChange: (value: string) => void | Promise<void>;
  };
  className?: string;
};

// Radix commits a match on the closed trigger, where the model name is hidden.
// The open list also sends its key events through this wrapper via the portal.
function preventClosedTypeahead(event: KeyboardEvent<HTMLDivElement>) {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key.length !== 1 || event.key === " ") return;
  if (event.target instanceof HTMLButtonElement && event.target.getAttribute("aria-expanded") === "false") {
    event.preventDefault();
  }
}

export function ModelControls({
  value,
  options,
  onValueChange,
  disabled,
  tooltip,
  reasoning,
  className,
}: ModelControlsProps) {
  // An empty value means no model. Radix reserves it for the unselected state.
  const models = options.filter((option) => option.value !== "");
  const modelDisabled = disabled || models.length === 0;

  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <div className="relative shrink-0" onKeyDownCapture={preventClosedTypeahead}>
        <SelectInput
          label="Model"
          value={value}
          options={models}
          onValueChange={onValueChange}
          disabled={modelDisabled}
          tooltip={tooltip}
          density="compact"
          appearance="subtle"
          className="h-8 w-12 cursor-pointer justify-end px-1.5 [&>span:first-child]:sr-only"
        />
        <Bot
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute start-1.5 top-1/2 size-4 -translate-y-1/2 text-ui-muted-foreground",
            modelDisabled && "opacity-50",
          )}
        />
      </div>
      {reasoning && reasoning.values.length > 0 && (
        <ReasoningSlider
          value={reasoning.value}
          values={reasoning.values}
          disabled={disabled}
          onChange={reasoning.onValueChange}
        />
      )}
    </div>
  );
}
