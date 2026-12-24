import { ChevronDown, CircleX } from "lucide-react";
import { Select } from "radix-ui";
import { type ComponentPropsWithRef, type ReactNode, useId, useRef, useState } from "react";

import { cn } from "../cn";
import { buttonClasses } from "./Button";
import { Tooltip } from "./Interactions";
import { usePortalContainer } from "./portal-context";
import { useEdgeFade } from "./useEdgeFade";

export type InputAppearance = "line" | "box";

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
  /** Full spoken name when the visible label is abbreviated. */
  ariaLabel?: string;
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
   * Use button for an icon-only picker in a toolbar: the trigger is a ghost button and its menu matches the line select.
   */
  appearance?: InputAppearance | "button";
  invalid?: boolean;
  error?: ReactNode;
  disabled?: boolean;
  name?: string;
  required?: boolean;
  className?: string;
  tooltip?: ReactNode | false;
  // Sizes the trigger to its longest option, so picking another option never moves what sits beside it.
  fitOptions?: boolean;
  // Which side the menu opens on; it flips only when that side has no room.
  menuSide?: "top" | "bottom";
  // Where the menu lines up with the trigger; "center" suits a short trigger whose options are wider than it.
  menuAlign?: "start" | "center";
};

// Everything that differs between the two appearances, shared by every field that offers them (text, select, combobox).
export const fieldAppearance = {
  line: {
    field: "ui-field ui-field-line h-7",
    textarea: "ui-field ui-field-line min-h-7 resize-none [field-sizing:content]",
    menu: "ui-flyout ui-flyout-line",
    option: "ui-option ui-option-line",
    menuOffset: 2,
  },
  box: {
    field: "ui-field ui-field-box h-9",
    // One line centers in the 2.25rem minimum like the single-line box field; more lines grow from there.
    textarea: "ui-field ui-field-box min-h-9 resize-none py-[calc((2.25rem-1lh-2px)/2)] [field-sizing:content]",
    menu: "ui-flyout",
    option: "ui-option",
    menuOffset: 4,
  },
} as const satisfies Record<InputAppearance, { field: string; textarea: string; menu: string; option: string; menuOffset: number }>;

function inputClassName(appearance: InputAppearance, className: string | undefined) {
  return cn(fieldAppearance[appearance].field, className);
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
  const field = useRef<HTMLInputElement | null>(null);
  useEdgeFade(field, "x");
  // A line text field has no trailing control, so its text runs to the edge and fades there when it overflows; search
  // keeps its right padding for the clear button.
  const fades = appearance === "line" && type === "text";
  const attach = (node: HTMLInputElement | null) => {
    field.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };
  return (
    <div className="grid gap-1">
      <div className="relative">
        <Tooltip label={tooltip}>
          <input
            {...inputProps}
            ref={attach}
            id={id}
            aria-describedby={description || undefined}
            aria-invalid={error ? true : ariaInvalid}
            className={cn(fieldAppearance[appearance].field, fades && "ui-edge-fade-x pr-0", className)}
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
            fieldAppearance[appearance].textarea,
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
  fitOptions = false,
  menuSide = "bottom",
  menuAlign = "start",
}: SelectInputProps) {
  const portalContainer = usePortalContainer();
  const generatedId = useId();
  const errorId = `${generatedId}-error`;
  const isInvalid = invalid || Boolean(error);
  const compact = density === "compact";
  const line = appearance === "line";
  const button = appearance === "button";
  const menuAppearance = fieldAppearance[button ? "line" : appearance];
  const triggerClasses = cn(
    button ? buttonClasses("ghost", "default") : fieldAppearance[appearance].field,
    compact && !button && "h-7 px-2.5 text-xs",
    "min-w-0 items-center justify-between gap-ui-icon-text whitespace-nowrap text-left",
    // The button's focus ring is drawn outside its box, so only field triggers clip.
    !button && "overflow-hidden",
    line || button ? "inline-flex w-auto" : "flex",
    line && !compact && "h-auto min-h-7 text-[length:inherit] leading-[inherit]",
    className,
  );
  const shownValue = <Select.Value />;
  // Every label sits invisibly in the same grid cell as the selected value; the widest one sets the width.
  const valueElement = fitOptions ? (
    <span className="grid min-w-0">
      {options.map((option) => (
        <span key={option.value} aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap">{option.label}</span>
      ))}
      <span className="col-start-1 row-start-1 whitespace-nowrap">{shownValue}</span>
    </span>
  ) : (
    <span className="truncate">{shownValue}</span>
  );

  // A button trigger carries its own icon and reads as a button, so it shows no field chevron.
  const chevron = button ? null : (
    <Select.Icon className="shrink-0 text-ui-muted-foreground">
      <ChevronDown aria-hidden="true" className={compact ? "size-3" : "size-3.5"} strokeWidth={2} />
    </Select.Icon>
  );

  // A line select can sit inside running text, so it stays inline (a span, valid inside a paragraph) and shares the text's baseline.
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
            {valueElement}
            {chevron}
          </Select.Trigger>
        ) : (
          <Tooltip label={tooltip}>
            <Select.Trigger
              aria-label={label}
              aria-invalid={isInvalid || undefined}
              aria-describedby={error ? errorId : undefined}
              className={triggerClasses}
            >
              {valueElement}
              {chevron}
            </Select.Trigger>
          </Tooltip>
        )}
        <Select.Portal container={portalContainer}>
          <Select.Content
            className={cn(
              menuAppearance.menu,
              "z-50 overflow-hidden",
              line || button ? "min-w-(--radix-select-trigger-width)" : "min-w-[max(8rem,var(--radix-select-trigger-width))]",
            )}
            position="popper"
            side={menuSide}
            align={menuAlign}
            sideOffset={menuAppearance.menuOffset}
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
                  className={cn(menuAppearance.option, "relative", compact && "min-h-7 px-2.5 text-xs")}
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
