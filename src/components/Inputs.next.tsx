import { ChevronDown, CircleX } from "lucide-react";
import { Select } from "radix-ui";
import { type ComponentPropsWithRef, type ReactNode, useId } from "react";

import { cn } from "../cn";
import { Tooltip } from "./Interactions";
import { usePortalContainer } from "./portal-context";

type InputAppearance = "line" | "box";

export type TextInputProps = Omit<ComponentPropsWithRef<"input">, "type" | "title"> & {
  appearance?: InputAppearance;
  error?: ReactNode;
  type?: "text" | "search";
  tooltip?: ReactNode | false;
};

export type NumberInputProps = Omit<ComponentPropsWithRef<"input">, "type" | "title"> & {
  appearance?: InputAppearance;
  error?: ReactNode;
  tooltip?: ReactNode | false;
};

export type TextareaInputProps = Omit<ComponentPropsWithRef<"textarea">, "title"> & {
  appearance?: InputAppearance;
  error?: ReactNode;
  tooltip?: ReactNode | false;
};

export type SelectOption = Readonly<{
  label: string;
  value: string;
  disabled?: boolean;
}>;

export type SelectInputProps = {
  label: string;
  options: ReadonlyArray<SelectOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  density?: "compact" | "standard";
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
  line: "ui-field-next ui-field-line h-7",
  box: "ui-field-next ui-field-box h-9",
};
const textareaClasses: Record<InputAppearance, string> = {
  line: "ui-field-next ui-field-line min-h-16 resize-none [field-sizing:content]",
  box: "ui-field-next ui-field-box min-h-18 resize-none py-2 [field-sizing:content]",
};

function inputClassName(appearance: InputAppearance, className: string | undefined) {
  return cn(fieldClasses[appearance], className);
}


export function InputError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} aria-hidden="true" className="m-0 flex min-w-0 items-start gap-ui-icon-text text-xs leading-4 text-ui-danger">
      <CircleX aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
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
      <div className="relative">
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
      </div>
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
  const triggerClasses = cn(
    fieldClasses[appearance],
    compact && "h-7 px-2.5 text-xs",
    "flex min-w-0 items-center justify-between gap-ui-icon-text overflow-hidden whitespace-nowrap text-left",
    className,
  );

  return (
    <div className="grid gap-1">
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
            className="ui-flyout-next z-50 min-w-[max(8rem,var(--radix-select-trigger-width))] overflow-hidden"
            position="popper"
            sideOffset={4}
          >
            <Select.Viewport className="min-w-0">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn("ui-option-next relative", compact && "min-h-7 px-2.5 text-xs")}
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {error && <InputError id={errorId}>{error}</InputError>}
    </div>
  );
}
