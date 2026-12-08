import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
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

  test("public entries accept supported consumer types and reject removed imports and icon sizes", () => {
    const result = spawnSync("tsc", [
      "--project",
      resolve("src/test/fixtures/public-api/tsconfig.json"),
      "--pretty",
      "false",
    ], { encoding: "utf8" });
    expect(result.error).toBeUndefined();
    expect(result.status, result.stdout + result.stderr).toBe(0);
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

  test("ModelControls still exposes reasoning choices and respects disabled state", async () => {
    const onReasoningChange = vi.fn();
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
    const slider = screen.getByRole("slider", { name: "Reasoning level" });
    expect(slider).toHaveAttribute("aria-valuetext", "Low");
    await act(async () => {
      fireEvent.change(slider, { target: { value: "1" } });
    });
    expect(onReasoningChange).toHaveBeenCalledWith("high");

    rerender(<chat.ModelControls {...props} disabled />);
    expect(slider).toBeDisabled();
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
