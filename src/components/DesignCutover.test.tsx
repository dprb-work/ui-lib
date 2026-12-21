import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";

import { Button, Combobox, RadioGroup, SelectInput, TextareaInput, TextInput } from "../index";

const repositories = [
  { value: "api", label: "API service", detail: "Backend" },
  { value: "app", label: "App shell", detail: "Frontend" },
  { value: "docs", label: "Documentation" },
];

function RepositoryPicker({ onChange, initialValue = "docs" }: { onChange: (value: string) => void; initialValue?: string }) {
  const [value, setValue] = useState(initialValue);
  return (
    <>
      <Combobox label="Repository" options={repositories} value={value} onValueChange={(next) => { setValue(next); onChange(next); }} />
      <button type="button">Continue</button>
    </>
  );
}

function highlightedOption(input: HTMLElement) {
  const id = input.getAttribute("aria-activedescendant");
  expect(id).toBeTruthy();
  const option = screen.getAllByRole("option").find((item) => item.id === id);
  expect(option).toBeDefined();
  return option;
}

function expectValidListboxReference(input: HTMLElement) {
  const controlledId = input.getAttribute("aria-controls");
  if (controlledId === null) return;
  const listbox = document.getElementById(controlledId);
  expect(listbox).toBeInTheDocument();
  expect(listbox).toHaveAttribute("role", "listbox");
}

describe("Combobox consumer selection", () => {
  test("filters labels without committing and moves one highlight per arrow before Enter", async () => {
    // GIVEN a controlled picker with an existing selection
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<RepositoryPicker initialValue="api" onChange={onChange} />);
    const input = screen.getByRole("combobox", { name: "Repository" });
    // WHEN a case-insensitive query matches two labels
    await user.click(input);
    await user.clear(input);
    await user.type(input, "AP");
    // THEN only matching options remain and typing has not committed
    const list = screen.getByRole("listbox");
    expect(input).toHaveAttribute("aria-controls", list.id);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(within(list).getAllByRole("option")).toHaveLength(2);
    expect(screen.queryByRole("option", { name: "Documentation" })).not.toBeInTheDocument();
    expect(within(list).getByText("Backend")).toBeVisible();
    expect(onChange).not.toHaveBeenCalled();
    // WHEN three matches make arrow direction observable, then Enter confirms
    await user.clear(input);
    await user.type(input, "a");
    const choices = screen.getAllByRole("option");
    await user.keyboard("{ArrowDown}");
    const first = highlightedOption(input);
    await user.keyboard("{ArrowDown}");
    const second = highlightedOption(input);
    const firstIndex = choices.findIndex((choice) => choice === first);
    expect(second).toBe(choices[(firstIndex + 1) % choices.length]);
    await user.keyboard("{ArrowUp}");
    expect(highlightedOption(input)).toBe(first);
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(highlightedOption(input)).toBe(first);
    await user.keyboard("{ArrowDown}{Enter}");
    // THEN the highlighted option is selected, the popup closes, and focus stays in the field
    const selected = repositories.find((option) => second?.textContent?.includes(option.label));
    expect(selected).toBeDefined();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(selected?.value);
    expect(input).toHaveValue(selected?.label);
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  test("click commits an option and reflects a subsequent controlled value", async () => {
    // GIVEN a picker whose value is owned by its caller
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Combobox label="Repository" options={repositories} value="docs" onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox", { name: "Repository" });
    // WHEN an option is clicked
    await user.click(input);
    await user.click(screen.getByRole("option", { name: /API service/ }));
    // THEN the callback carries the value, and the caller can change selection independently
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("api");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    rerender(<Combobox label="Repository" options={repositories} value="app" onValueChange={onValueChange} />);
    expect(input).toHaveValue("App shell");
  });

  test.each(["Escape", "blur"])("%s discards an unmatched query without changing the current selection", async (dismissal) => {
    // GIVEN a selected value and a query with no matches
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<RepositoryPicker onChange={onChange} />);
    const input = screen.getByRole("combobox", { name: "Repository" });
    await user.click(input);
    await user.clear(input);
    await user.type(input, "no such repository");
    const emptyState = screen.getByText("No matches.");
    expect(emptyState).toBeVisible();
    expectValidListboxReference(input);
    expect(emptyState.closest('[role="listbox"]')).toBeNull();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(onChange).not.toHaveBeenCalled();
    // WHEN the user dismisses rather than chooses
    if (dismissal === "Escape") await user.keyboard("{Escape}");
    else await user.tab();
    // THEN the existing value survives and no selection callback fires
    expect(input).toHaveValue("Documentation");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).not.toHaveAttribute("aria-activedescendant");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expectValidListboxReference(input);
    expect(onChange).not.toHaveBeenCalled();
    if (dismissal === "blur") expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
  });
});

const reviewOptions = [
  { value: "focused", label: "Focused" },
  { value: "blocked", label: "Unavailable", disabled: true },
  { value: "full", label: "Full" },
];

describe("RadioGroup consumer selection", () => {
  test("labels a single-selection group, skips disabled options with arrows, and submits its name", async () => {
    // GIVEN an uncontrolled named group in a form
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<form aria-label="Review"><RadioGroup label="Review depth" options={reviewOptions} defaultValue="focused" name="depth" onValueChange={onValueChange} /></form>);
    const group = screen.getByRole("radiogroup", { name: "Review depth" });
    const focused = within(group).getByRole("radio", { name: "Focused" });
    const full = within(group).getByRole("radio", { name: "Full" });
    expect(within(group).getByRole("radio", { name: "Unavailable" })).toBeDisabled();
    expect(focused).toBeChecked();
    // WHEN the keyboard advances past an unavailable choice
    await user.tab();
    expect(focused).toHaveFocus();
    // Radix defers roving focus; keep keydown active until that focus selects.
    await user.keyboard("{ArrowRight>}");
    await waitFor(() => expect(full).toBeChecked());
    await user.keyboard("{/ArrowRight}");
    // THEN only the next enabled option is selected and submitted
    expect(full).toHaveFocus();
    expect(full).toBeChecked();
    expect(focused).not.toBeChecked();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("full");
    const form = screen.getByRole("form", { name: "Review" });
    expect(form).toHaveFormValues({ depth: "full" });
  });

  test("controlled selection follows the caller and group disabling prevents selection", async () => {
    // GIVEN a controlled group
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<RadioGroup label="Review depth" options={reviewOptions} value="focused" onValueChange={onValueChange} />);
    // WHEN a user requests another value without a caller update
    await user.click(screen.getByRole("radio", { name: "Full" }));
    // THEN the request does not override controlled state
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("full");
    expect(screen.getByRole("radio", { name: "Focused" })).toBeChecked();
    rerender(<RadioGroup label="Review depth" options={reviewOptions} value="full" onValueChange={onValueChange} disabled />);
    expect(screen.getByRole("radio", { name: "Full" })).toBeChecked();
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Focused" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("full");
  });
});

describe("retained control semantics across the visual cutover", () => {
  test.each(["line", "box"] as const)("%s inputs keep invalid state and error associations", (appearance) => {
    // GIVEN each supported field appearance with a validation explanation
    render(<>
      <label>Repository<TextInput appearance={appearance} error="Repository required." /></label>
      <label>Notes<TextareaInput appearance={appearance} error="Notes required." /></label>
      <SelectInput label="Review depth" appearance={appearance} options={reviewOptions} error="Depth required." />
    </>);
    // WHEN assistive technology inspects the fields
    // THEN all fields remain invalid with their own error description
    for (const [role, name, error] of [
      ["textbox", "Repository", "Repository required."],
      ["textbox", "Notes", "Notes required."],
      ["combobox", "Review depth", "Depth required."],
    ]) {
      const field = screen.getByRole(role, { name });
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(error);
    }
  });

  test.each(["primary", "secondary", "ghost", "danger"] as const)("%s button preserves pressed and disabled semantics", async (variant) => {
    // GIVEN a controlled pressed button
    const onClick = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Button variant={variant} aria-pressed onClick={onClick}>Pin review</Button>);
    const button = screen.getByRole("button", { name: "Pin review", pressed: true });
    // WHEN activated, then disabled by its caller
    await user.click(button);
    rerender(<Button variant={variant} aria-pressed={false} disabled onClick={onClick}>Pin review</Button>);
    await user.click(button);
    // THEN pressed state follows the caller and disabled activation is refused
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toBeDisabled();
    expect(onClick).toHaveBeenCalledOnce();
  });
});
