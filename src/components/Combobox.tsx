import { ChevronDown } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";

import { cn } from "../cn";

export type ComboboxOption = Readonly<{ value: string; label: string; detail?: string }>;

export type ComboboxProps = {
  label: string;
  options: readonly ComboboxOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  className?: string;
};

export function Combobox({ label, options, value, onValueChange, placeholder, emptyText = "No matches.", className }: ComboboxProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const current = options.find((option) => option.value === value);
  const needle = query.trim().toLowerCase();
  const matches = options.filter((option) => option.label.toLowerCase().includes(needle));
  const active = matches[highlighted];
  const expanded = open && matches.length > 0;
  const close = () => {
    setOpen(false);
    setQuery("");
    setHighlighted(0);
  };
  const choose = (nextValue: string) => {
    onValueChange(nextValue);
    close();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((index) => (index + step + matches.length) % Math.max(matches.length, 1));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (active) choose(active.value);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  };
  return (
    <div className={cn("relative w-64 min-w-0 max-w-full", className)}>
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active ? `${listId}-${highlighted}` : undefined}
        placeholder={placeholder ?? current?.label}
        value={open ? query : (current?.label ?? "")}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={close}
        onChange={(event) => { setQuery(event.target.value); setHighlighted(0); setOpen(true); }}
        onKeyDown={onKeyDown}
        className="ui-field ui-field-box h-9 pr-8"
      />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ui-muted-foreground" />
      {open && (
        <div className="ui-flyout absolute top-full left-0 z-50 mt-1 grid w-72 max-w-[calc(100vw-2rem)] min-w-full grid-cols-1">
          {matches.length === 0 ? (
            <output className="m-0 px-3 py-2 text-ui-muted-foreground">{emptyText}</output>
          ) : (
            <div id={listId} role="listbox" aria-label={label} className="grid grid-cols-1">
              {matches.map((option, index) => (
                <div
                  key={option.value}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={option.value === value}
                  data-highlighted={index === highlighted ? "" : undefined}
                  data-state={option.value === value ? "checked" : "unchecked"}
                  onPointerMove={() => setHighlighted(index)}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(option.value)}
                  className="ui-option justify-between gap-3"
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  {option.detail && <span className="shrink-0 text-xs font-normal text-ui-muted-foreground">{option.detail}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
