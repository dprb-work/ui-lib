import { ChevronDown, CircleX } from "lucide-react";
import { Select } from "radix-ui";
import { type ComponentPropsWithRef, type ReactNode, useId } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";
import { usePortalContainer } from "./portal-context";

type InputAppearance = "line" | "box";

export type TextInputProps = Omit<ComponentPropsWithRef<"input">, "type" | "title"> & {
  /**
   * Use line for light-touch fields inside content or dense rows (rename, toolbar filter, settings row).
   * Use box in forms and for standalone list fields; its solid border separates the field from its surroundings.
   */
  appearance?: InputAppearance;
  error?: ReactNode;
  type?: "text" | "search";
  tooltip?: ReactNode | false;
};

export type NumberInputProps = Omit<ComponentPropsWithRef<"input">, "type" | "title"> & {
  /**
   * Use line for light-touch fields inside content or dense rows (rename, toolbar filter, settings row).
   * Use box in forms and for standalone list fields; its solid border separates the field from its surroundings.
   */
  appearance?: InputAppearance;
  error?: ReactNode;
  tooltip?: ReactNode | false;
};

export type TextareaInputProps = Omit<ComponentPropsWithRef<"textarea">, "title"> & {
  /**
   * Use line for light-touch fields inside content or dense rows (rename, toolbar filter, settings row).
   * Use box in forms and for standalone list fields; its solid border separates the field from its surroundings.
   */
  appearance?: InputAppearance;
  error?: ReactNode;
  tooltip?: ReactNode | false;
};

export type SelectOption = Readonly<{
  label: string;
  /** Full spoken name when the visible label is abbreviated. */
  ariaLabel?: string;
  value: string;
  disabled?: boolean;
}>;

export type SelectInputProps = {
  label: string;
  options: ReadonlyArray<SelectOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Compact uses text-xs in either appearance; standard line inherits surrounding typography. */
  density?: "compact" | "standard";
  /**
   * Use line inside content, dense rows, or running text.
   * Standard line inherits surrounding typography; compact explicitly keeps text-xs.
   * Use box in forms and for standalone list fields; its solid border separates the field from its surroundings.
   */
  appearance?: InputAppearance;
  invalid?: boolean;
  error?: ReactNode;
  disabled?: boolean;
  name?: string;
  required?: boolean;
  className?: string;
  tooltip?: ReactNode | false;
};

const fieldClasses: Record<InputAppearance, string> = {
  line: "ui-field ui-field-line h-7",
  box: "ui-field ui-field-box h-9",
};
const textareaClasses: Record<InputAppearance, string> = {
  line: "ui-field ui-field-line min-h-16 resize-none [field-sizing:content]",
  box: "ui-field ui-field-box min-h-18 resize-none py-2 [field-sizing:content]",
};

function inputClassName(appearance: InputAppearance, className: string | undefined) {
  return cn(fieldClasses[appearance], className);
}


export function InputError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span id={id} aria-hidden="true" className="m-0 flex min-w-0 items-start gap-ui-icon-text text-xs leading-4 text-ui-danger">
      <CircleX aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

export function TextInput({
  appearance = "line",
  error,
  id,
  className,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  type = "text",
  tooltip,
  ...inputProps
}: TextInputProps) {
  const generatedId = useId();
  const errorId = `${id ?? generatedId}-error`;
  const description = [ariaDescribedBy, error ? errorId : undefined].filter(Boolean).join(" ");
  return (
    <div className="grid gap-1">
      <Tooltip label={tooltip}>
        <input
          {...inputProps}
          ref={ref}
          id={id}
          aria-describedby={description || undefined}
          aria-invalid={error ? true : ariaInvalid}
          className={inputClassName(appearance, className)}
          type={type}
        />
      </Tooltip>
      {error && <InputError id={errorId}>{error}</InputError>}
    </div>
  );
}

export function TextareaInput({
  appearance = "line",
  error,
  id,
  className,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  tooltip,
  ...textareaProps
}: TextareaInputProps) {
  const generatedId = useId();
  const errorId = `${id ?? generatedId}-error`;
  const description = [ariaDescribedBy, error ? errorId : undefined].filter(Boolean).join(" ");
  return (
    <div className="grid gap-1">
      <Tooltip label={tooltip}>
        <textarea
          {...textareaProps}
          ref={ref}
          id={id}
          aria-describedby={description || undefined}
          aria-invalid={error ? true : ariaInvalid}
          className={cn(
            textareaClasses[appearance],
            className,
          )}
        />
      </Tooltip>
      {error && <InputError id={errorId}>{error}</InputError>}
    </div>
  );
}

export function NumberInput({
  appearance = "line",
  error,
  id,
  className,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ref,
  tooltip,
  ...inputProps
}: NumberInputProps) {
  const generatedId = useId();
  const errorId = `${id ?? generatedId}-error`;
  const description = [ariaDescribedBy, error ? errorId : undefined].filter(Boolean).join(" ");
  return (
    <div className="grid gap-1">
      <Tooltip label={tooltip}>
        <input
          {...inputProps}
          ref={ref}
          id={id}
          aria-describedby={description || undefined}
          aria-invalid={error ? true : ariaInvalid}
          className={inputClassName(appearance, className)}
          data-ui-number-input
          type="number"
        />
      </Tooltip>
      {error && <InputError id={errorId}>{error}</InputError>}
    </div>
  );
}

export function SelectInput({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  density = "standard",
  appearance = "box",
  invalid = false,
  error,
  disabled = false,
  name,
  required,
  className,
  tooltip,
}: SelectInputProps) {
  const portalContainer = usePortalContainer();
  const generatedId = useId();
  const errorId = `${generatedId}-error`;
  const isInvalid = invalid || Boolean(error);
  const compact = density === "compact";
  const line = appearance === "line";
  const triggerClasses = cn(
    fieldClasses[appearance],
    "min-w-0 items-center justify-between gap-ui-icon-text overflow-hidden whitespace-nowrap text-left",
    line ? "inline-flex w-auto" : "flex",
    line && !compact && "h-auto min-h-7 text-[length:inherit] leading-[inherit]",
    compact && "h-7 px-2.5 text-xs",
    className,
  );

  const Wrapper = line ? "span" : "div";
  return (
    <Wrapper className={line ? "inline-grid max-w-full gap-1 align-baseline" : "grid gap-1"}>
      <Select.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        disabled={disabled}
        name={name}
        required={required}
      >
        {tooltip === false || tooltip == null ? (
          <Select.Trigger
            aria-label={label}
            aria-invalid={isInvalid || undefined}
            aria-describedby={error ? errorId : undefined}
            className={triggerClasses}
          >
            <Select.Value className="truncate" />
            <Select.Icon className="shrink-0 text-ui-muted-foreground">
              <ChevronDown
                aria-hidden="true"
                className={compact ? "size-3" : "size-3.5"}
                strokeWidth={2}
              />
            </Select.Icon>
          </Select.Trigger>
        ) : (
          <Tooltip label={tooltip}>
            <Select.Trigger
              aria-label={label}
              aria-invalid={isInvalid || undefined}
              aria-describedby={error ? errorId : undefined}
              className={triggerClasses}
            >
              <Select.Value className="truncate" />
              <Select.Icon className="shrink-0 text-ui-muted-foreground">
                <ChevronDown
                  aria-hidden="true"
                  className={compact ? "size-3" : "size-3.5"}
                  strokeWidth={2}
                />
              </Select.Icon>
            </Select.Trigger>
          </Tooltip>
        )}
        <Select.Portal container={portalContainer}>
          <Select.Content
            className={cn("ui-flyout z-50 overflow-hidden", line ? "min-w-(--radix-select-trigger-width) p-0.5 shadow-[0_2px_8px_rgb(0_0_0/8%)]" : "min-w-[max(8rem,var(--radix-select-trigger-width))]")}
            position="popper"
            sideOffset={line ? 2 : 4}
          >
            <Select.Viewport className="min-w-0">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  aria-label={option.ariaLabel}
                  {...(option.ariaLabel ? { "aria-labelledby": undefined } : {})}
                  textValue={option.ariaLabel ?? option.label}
                  className={cn("ui-option relative", compact && "min-h-7 px-2.5 text-xs", line && "min-h-7 pl-2 pr-3")}
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {error && <InputError id={errorId}>{error}</InputError>}
    </Wrapper>
  );
}
