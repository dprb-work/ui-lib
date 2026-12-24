import { useState } from "react";

import { cn } from "../cn";
import { ColorPicker } from "./ColorPicker";
import { Tooltip } from "./Interactions";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";

export type ColorSelectorProps = {
  colors: readonly string[];
  onValueChange: (index: number, value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
};
// Popups prefer opening downward (the Radix default). This picker's layout was designed opening upward: palette on top, the value row next to the swatch; it mirrors on any other side.
const designedSide = "top";

export function ColorSelector({
  colors,
  onValueChange,
  label = "Color",
  disabled = false,
  className,
}: ColorSelectorProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [mirrored, setMirrored] = useState(false);
  // Radix sets data-side on the content after placing it, and again when it flips; the picker mirrors whenever it lands off its designed side.
  const watchSide = (content: HTMLDivElement | null) => {
    if (!content) return;
    const read = () => setMirrored(content.dataset.side !== designedSide);
    read();
    const observer = new MutationObserver(read);
    observer.observe(content, { attributes: true, attributeFilter: ["data-side"] });
    return () => observer.disconnect();
  };

  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-center gap-1", className)}>
      {colors.map((color, index) => {
        const slotLabel = `${label} ${index + 1}`;
        const isOpen = openIndex === index;
        return (
          <Popover
            key={index}
            open={isOpen}
            onOpenChange={(open) => setOpenIndex(open ? index : null)}
          >
            <Tooltip label={slotLabel}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={slotLabel}
                  disabled={disabled}
                  className={cn(
                    "relative size-6 shrink-0 rounded-sm border border-ui-border outline-hidden transition-colors enabled:hover:border-ui-foreground focus-visible:z-10 focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:-inset-1 focus-visible:after:rounded-[7px] focus-visible:after:border-2 focus-visible:after:border-ui-focus disabled:cursor-not-allowed disabled:opacity-40 forced-colors:forced-color-adjust-none",
                    isOpen && "border-2 border-ui-foreground",
                  )}
                  style={{ backgroundColor: `var(--ui-color-selector-${index + 1}, ${color})` }}
                />
              </PopoverTrigger>
            </Tooltip>
            <PopoverContent ref={watchSide} aria-label={`${slotLabel} picker`} className="w-auto p-1">
              <ColorPicker
                label={slotLabel}
                value={color}
                onValueChange={(value) => onValueChange(index, value)}
                disabled={disabled}
                mirrored={mirrored}
              />
            </PopoverContent>
          </Popover>
        );
      })}
    </div>
  );
}
