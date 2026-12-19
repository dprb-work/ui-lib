import { ChevronDown } from "lucide-react";
import { type ComponentPropsWithRef, type ReactNode } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";

export type NativeSelectProps = Omit<ComponentPropsWithRef<"select">, "title"> & {
  density?: "compact" | "standard";
  wrapperClassName?: string;
  tooltip?: ReactNode | false;
};

// `appearance` lives in the stylesheet's components layer, where Chromium upgrades it to base-select.
const standardClasses = "ui-field h-7 cursor-pointer pr-6";
const compactClasses = "ui-field h-5 cursor-pointer py-0 pl-1 pr-5 text-xs text-ui-muted-foreground";

export function NativeSelect({
  className,
  density = "standard",
  ref,
  wrapperClassName,
  tooltip,
  ...selectProps
}: NativeSelectProps) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <Tooltip label={tooltip}>
        <select
          {...selectProps}
          ref={ref}
          data-ui-native-select=""
          className={cn(density === "compact" ? compactClasses : standardClasses, className)}
        />
      </Tooltip>
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 text-ui-muted-foreground",
          density === "compact" ? "right-0 size-3" : "size-3.5",
        )}
      />
    </div>
  );
}
