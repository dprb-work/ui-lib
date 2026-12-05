import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { cwd } from "node:process";
import { createRef } from "react";
import ts from "typescript";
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
    removedTypes: [
      "CopyableTextProps", "CalendarProps", "MenuItemProps",
      "PopoverAnchorProps", "PopoverArrowProps", "PopoverCloseProps",
    ],
  },
  {
    entry: "chat.ts",
    runtime: chat,
    removedValues: [
      "ReasoningSlider", "useChatPresentation", "CodeLanguageIcon",
      "FileDeletion", "IrcMessages",
    ],
    removedTypes: [
      "ReasoningSliderProps", "FileDeletionProps", "IrcMessage", "IrcMessagesProps",
    ],
  },
  {
    entry: "charts.tsx",
    runtime: charts,
    removedValues: ["SERIES_COLOR_TOKENS"],
    removedTypes: [],
  },
];

// Ask TypeScript about each consumer entry, including erased type exports.
// This does not inspect barrel spelling or require a particular internal owner.
const projectRoot = `${cwd()}/`;
const config = ts.readConfigFile(`${projectRoot}tsconfig.app.json`, ts.sys.readFile);
const parsedConfig = ts.parseJsonConfigFileContent(config.config, ts.sys, projectRoot);
const program = ts.createProgram(
  publicEntries.map(({ entry }) => `${projectRoot}src/${entry}`),
  parsedConfig.options,
);
const checker = program.getTypeChecker();

function consumerExports(entry: string) {
  const source = program.getSourceFile(`${projectRoot}src/${entry}`);
  const module = source && checker.getSymbolAtLocation(source);
  if (!module) throw new Error(`Cannot resolve public entry ${entry}`);
  return new Map(checker.getExportsOfModule(module).map((symbol) => [symbol.name, symbol]));
}

function consumerSize(type: ts.Type) {
  const size = checker.getPropertyOfType(type, "size");
  if (!size) throw new Error("Button size must remain a consumer prop");
  return checker.getTypeOfSymbol(size);
}

describe("accepted public API cut", () => {
  test.each(publicEntries)("$entry omits the removed runtime exports", ({ runtime, removedValues }) => {
    expect(removedValues.filter((name) => Object.hasOwn(runtime, name))).toEqual([]);
  });

  test.each(publicEntries)("$entry omits the removed value and type imports", ({ entry, removedValues, removedTypes }) => {
    const exports = consumerExports(entry);
    expect([...removedValues, ...removedTypes].filter((name) => exports.has(name))).toEqual([]);
  });

  test("Button rejects icon size without removing its supported text sizes", () => {
    const exports = consumerExports("index.ts");
    const sizeSymbol = exports.get("ButtonSize");
    const propsSymbol = exports.get("ButtonProps");
    const buttonSymbol = exports.get("Button");
    if (!sizeSymbol || !propsSymbol || !buttonSymbol) {
      throw new Error("Button, ButtonProps, and ButtonSize must remain public");
    }
    const propsType = checker.getDeclaredTypeOfSymbol(propsSymbol);
    const propsSize = consumerSize(propsType);
    const buttonType = checker.getTypeOfSymbol(buttonSymbol);
    const [signature] = checker.getSignaturesOfType(buttonType, ts.SignatureKind.Call);
    const [parameter] = signature.getParameters();
    const callableSize = consumerSize(checker.getTypeOfSymbol(parameter));
    const sizes = [checker.getDeclaredTypeOfSymbol(sizeSymbol), propsSize, callableSize];

    for (const size of sizes) {
      expect(checker.isTypeAssignableTo(checker.getStringLiteralType("small"), size)).toBe(true);
      expect(checker.isTypeAssignableTo(checker.getStringLiteralType("default"), size)).toBe(true);
      expect(checker.isTypeAssignableTo(checker.getStringLiteralType("icon"), size)).toBe(false);
    }
  });

  test("languageForPath and CodeLanguage remain available to chat consumers", () => {
    const exports = consumerExports("chat.ts");
    const languageSymbol = exports.get("CodeLanguage");
    expect(languageSymbol).toBeDefined();
    if (!languageSymbol) throw new Error("CodeLanguage must remain public");
    const languageType = checker.getDeclaredTypeOfSymbol(languageSymbol);
    expect(checker.isTypeAssignableTo(checker.getStringLiteralType("typescript"), languageType)).toBe(true);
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
