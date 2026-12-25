import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, test, vi } from "vitest";

import * as chat from "./chat";
import * as charts from "./charts";
import * as core from "./index";

const publicEntries = [
  {
    entry: "index.ts",
    runtime: core,
    removedValues: [
      "CopyableText", "Calendar", "MenuItem",
      "PopoverAnchor", "PopoverArrow", "PopoverClose",
    ],
  },
  {
    entry: "chat.ts",
    runtime: chat,
    removedValues: [
      "ReasoningSlider", "useChatPresentation", "CodeLanguageIcon",
      "FileDeletion", "IrcMessages",
    ],
  },
  {
    entry: "charts.tsx",
    runtime: charts,
    removedValues: ["SERIES_COLOR_TOKENS"],
  },
];

describe("accepted public API cut", () => {
  test.each(publicEntries)("$entry omits the removed runtime exports", ({ runtime, removedValues }) => {
    expect(removedValues.filter((name) => Object.hasOwn(runtime, name))).toEqual([]);
  });

  test("languageForPath remains available to chat consumers", () => {
    expect(chat.languageForPath("src/task.ts")).toBe("typescript");
    expect(chat.languageForPath("notes.unknown")).toBeUndefined();
  });
});

describe("retained consumer behavior", () => {
  test("Popover still discloses content through its trigger and closes with Escape", async () => {
    render(
      <core.Popover>
        <core.PopoverTrigger asChild>
          <button type="button">Open filters</button>
        </core.PopoverTrigger>
        <core.PopoverContent aria-label="Filter options">
          Filter results
        </core.PopoverContent>
      </core.Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Open filters" });
    await userEvent.click(trigger);
    expect(await screen.findByRole("dialog", { name: "Filter options" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Filter options" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test("IconButton keeps its accessible native button behavior", async () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(
      <core.IconButton ref={ref} label="Expand result" size="large" onClick={onClick} tooltip={false}>
        <svg aria-hidden="true" />
      </core.IconButton>,
    );
    const button = screen.getByRole("button", { name: "Expand result" });
    expect(ref.current).toBe(button);
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();

    rerender(
      <core.IconButton label="Expand result" disabled onClick={onClick} tooltip={false}>
        <svg aria-hidden="true" />
      </core.IconButton>,
    );
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("ModelControls offers a tooltip only when the caller provides one", async () => {
    const user = userEvent.setup();
    const props = {
      value: "terra",
      options: [{ value: "terra", label: "Terra" }],
      onValueChange: vi.fn(),
    };
    const { rerender } = render(<chat.ModelControls {...props} />);
    await user.tab();
    const trigger = screen.getByRole("combobox", { name: "Model" });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute("title");

    await user.tab();
    rerender(<chat.ModelControls {...props} tooltip="Switch model" />);
    await user.tab();
    expect(await screen.findByRole("tooltip", { name: "Switch model" })).toBeVisible();
  });

  test("ModelControls skips unavailable models by keyboard and reflects the caller's selection", async ({ onTestFinished }) => {
    // jsdom lacks the scroll API used when a listbox option receives focus.
    if (!Object.hasOwn(Element.prototype, "scrollIntoView")) {
      Element.prototype.scrollIntoView = vi.fn();
      onTestFinished(() => { Reflect.deleteProperty(Element.prototype, "scrollIntoView"); });
    }
    const user = userEvent.setup();
    const options = [
      { value: "", label: "Model", disabled: true },
      { value: "luna", label: "Luna" },
      { value: "astra", label: "Astra", disabled: true },
      { value: "terra", label: "Terra" },
    ];
    const onValueChange = vi.fn();
    const { rerender } = render(<chat.ModelControls value="" options={options} onValueChange={onValueChange} />);
    const trigger = screen.getByRole("combobox", { name: "Model" });
    await user.tab();
    await user.keyboard("{Enter}");
    const choices = within(screen.getByRole("listbox"));
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(choices.queryByRole("option", { name: "Model" })).not.toBeInTheDocument();
    expect(choices.queryByRole("option", { selected: true })).not.toBeInTheDocument();
    expect(choices.getByRole("option", { name: "Astra" })).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(choices.getByRole("option", { name: "Luna" })).toHaveFocus());
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("terra");

    await waitFor(() => expect(trigger).toHaveFocus());
    rerender(<chat.ModelControls value="luna" options={options} onValueChange={onValueChange} />);
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("option", { name: "Luna", selected: true })).toBeVisible();
  });

  test("ModelControls matches letters only in the open list and waits for Enter to select", async ({ onTestFinished }) => {
    // GIVEN a closed Model control focused on Terra
    // jsdom lacks the scroll API used when a listbox option receives focus.
    if (!Object.hasOwn(Element.prototype, "scrollIntoView")) {
      Element.prototype.scrollIntoView = vi.fn();
      onTestFinished(() => { Reflect.deleteProperty(Element.prototype, "scrollIntoView"); });
    }
    const user = userEvent.setup();
    const options = [{ value: "terra", label: "Terra" }, { value: "luna", label: "Luna" }];
    const onValueChange = vi.fn();
    const reasoning = { value: "low", values: ["low", "high"], onValueChange: vi.fn() };
    render(<chat.ModelControls value="terra" options={options} onValueChange={onValueChange} reasoning={reasoning} />);
    await user.tab();
    const trigger = screen.getByRole("combobox", { name: "Model", expanded: false });
    expect(trigger).toHaveFocus();

    // WHEN a matching letter is typed before opening
    await user.keyboard("l");
    // THEN the model and disclosure stay unchanged
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // WHEN Space opens the list and the same letter is typed
    await user.keyboard(" ");
    await waitFor(() => expect(screen.getByRole("option", { name: "Terra" })).toHaveFocus());
    await user.keyboard("l");
    // THEN only focus moves until Enter confirms the choice
    await waitFor(() => expect(screen.getByRole("option", { name: "Luna" })).toHaveFocus());
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("luna");
    await waitFor(() => expect(trigger).toHaveFocus());
    await user.tab();
    // Lowering stays in the tab order at the lowest level, so the next stop is the stepper's first button.
    expect(screen.getByRole("button", { name: "Less reasoning" })).toHaveFocus();
  });

  test("ModelControls still exposes reasoning choices and respects disabled state", async () => {
    const user = userEvent.setup();
    const onReasoningChange = vi.fn(() => Promise.resolve());
    const props = {
      value: "review",
      options: [{ value: "review", label: "Review model" }],
      onValueChange: vi.fn(),
      reasoning: {
        value: "low",
        values: ["low", "high"],
        onValueChange: onReasoningChange,
      },
    };
    const { rerender } = render(<chat.ModelControls {...props} />);
    const reasoning = screen.getByRole("group", { name: "Reasoning: Low" });
    const less = within(reasoning).getByRole("button", { name: "Less reasoning" });
    const more = within(reasoning).getByRole("button", { name: "More reasoning" });
    expect(less).toHaveAttribute("aria-disabled", "true");
    await user.click(more);
    expect(onReasoningChange).toHaveBeenCalledExactlyOnceWith("high");

    rerender(<chat.ModelControls {...props} disabled />);
    expect(less).toBeDisabled();
    expect(more).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Model" })).toBeDisabled();
  });

  test("CodeBlock still renders inside the presentation provider with its language label", () => {
    render(
      <chat.ChatPresentationProvider wrapText density="compact">
        <chat.CodeBlock code="const ready = true;" language="typescript" filename="task.ts" />
      </chat.ChatPresentationProvider>,
    );
    expect(screen.getByText("task.ts")).toBeVisible();
    expect(screen.getByRole("img", { name: "TypeScript" })).toBeInTheDocument();
    expect(screen.getByLabelText("Source code")).toHaveTextContent("const ready = true;");
    expect(screen.getByRole("button", { name: "Copy code" })).toBeEnabled();
  });
});
