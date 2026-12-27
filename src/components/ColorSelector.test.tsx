import { queryByAttribute } from "@testing-library/dom";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { ColorSelector } from "./ColorSelector";

function ControlledSelector() {
  const [colors, setColors] = useState(["#123456", "#abcdef"]);
  return (
    <ColorSelector
      label="Series color"
      colors={colors}
      onValueChange={(index, color) => setColors((current) => current.map((value, slot) => slot === index ? color : value))}
    />
  );
}

const hadScrollIntoView = Object.hasOwn(Element.prototype, "scrollIntoView");
beforeEach(() => {
  // jsdom lacks the scrolling API used by Radix's focused options, and has no canvas to read painted swatches from.
  if (!hadScrollIntoView) Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (!hadScrollIntoView) Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

describe("ColorSelector", () => {
  test("opens a named slot on the palette with a read-only value that survives reopening", async () => {
    // GIVEN two controlled color slots
    const user = userEvent.setup({ delay: null });
    render(<ControlledSelector />);
    const firstSlot = screen.getByRole("button", { name: "Series color 1" });
    expect(firstSlot).toHaveAttribute("aria-expanded", "false");

    // WHEN the first slot opens
    await user.click(firstSlot);

    // THEN its picker offers the palette swatches and shows the color as a value that cannot be typed over
    expect(firstSlot).toHaveAttribute("aria-expanded", "true");
    expect(firstSlot).not.toHaveAttribute("aria-pressed");
    const picker = within(screen.getByRole("dialog", { name: "Series color 1 picker" }));
    const palette = picker.getByRole("group", { name: "Series color 1 palette" });
    // Role and label queries compute names or <label> lists for every palette square; the attribute query finds the one square, whose role and name are then proven.
    const blue = queryByAttribute("aria-label", palette, "blue 500");
    expect(blue).toHaveRole("button");
    expect(blue).toHaveAccessibleName("blue 500");
    expect(blue).toBeVisible();
    const value = picker.getByRole("textbox", { name: "Series color 1 Hex value, click to copy" });
    expect(value).toHaveValue("#123456");
    expect(value).toHaveAttribute("readonly");
    // Focus without a click: clicking the value copies it, which the copy test covers.
    value.focus();
    await user.keyboard("#654321");
    expect(value).toHaveValue("#123456");

    await user.keyboard("{Escape}");
    await user.click(firstSlot);
    expect(screen.getByRole("textbox", { name: "Series color 1 Hex value, click to copy" })).toHaveValue("#123456");
  });

  test("Escape closes a slot picker and returns focus to its trigger", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ControlledSelector />);
    const firstSlot = screen.getByRole("button", { name: "Series color 1" });
    await user.click(firstSlot);
    await user.keyboard("{Escape}");
    expect(firstSlot).toHaveFocus();
    expect(firstSlot).toHaveAttribute("aria-expanded", "false");
  });

  test("opens the second named slot with its own color", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ControlledSelector />);
    const secondSlot = screen.getByRole("button", { name: "Series color 2" });
    expect(secondSlot).toBeVisible();
    await user.click(secondSlot);
    expect(screen.getByRole("textbox", { name: "Series color 2 Hex value, click to copy" })).toHaveValue("#abcdef");
  });

  test("clicking or pressing Enter on the value copies it in the chosen format", async () => {
    // GIVEN an open picker for #123456 and a clipboard
    const user = userEvent.setup({ delay: null });
    render(<ControlledSelector />);
    await user.click(screen.getByRole("button", { name: "Series color 1" }));
    const picker = within(screen.getByRole("dialog", { name: "Series color 1 picker" }));
    const status = picker.getByRole("status");
    expect(status).toHaveTextContent("");

    // WHEN the hex value is clicked
    await user.click(picker.getByRole("textbox", { name: "Series color 1 Hex value, click to copy" }));

    // THEN the hex value is on the clipboard and the copy is announced
    await expect(navigator.clipboard.readText()).resolves.toBe("#123456");
    expect(status).toHaveTextContent("Copied");

    // WHEN the format changes to RGB and Enter is pressed on the value
    picker.getByRole("combobox", { name: "Series color 1 format" }).focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("option", { name: "RGB" }));
    const rgbValue = picker.getByRole("textbox", { name: "Series color 1 RGB value, click to copy" });
    expect(rgbValue).toHaveValue("18 52 86");
    rgbValue.focus();
    await user.keyboard("{Enter}");

    // THEN the copied text is the RGB spelling of the same color
    await expect(navigator.clipboard.readText()).resolves.toBe("18 52 86");
  });

  test("a failed copy is announced, and the announcement clears after a moment", async () => {
    // GIVEN an open picker where neither the async clipboard nor the legacy copy command works
    const user = userEvent.setup({ delay: null });
    render(<ControlledSelector />);
    await user.click(screen.getByRole("button", { name: "Series color 1" }));
    const picker = within(screen.getByRole("dialog", { name: "Series color 1 picker" }));
    const status = picker.getByRole("status");
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Clipboard permission denied"));
    Object.defineProperty(document, "execCommand", { configurable: true, value: vi.fn(() => false) });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    try {
      // WHEN the value is clicked
      fireEvent.click(picker.getByRole("textbox", { name: "Series color 1 Hex value, click to copy" }));
      await act(async () => {});

      // THEN the failure is announced, then cleared
      expect(status).toHaveTextContent("Copy failed");
      act(() => {
        vi.advanceTimersByTime(1600);
      });
      expect(status).toHaveTextContent("");
    } finally {
      Reflect.deleteProperty(document, "execCommand");
    }
  });

  test("without a 2D canvas a swatch click reports nothing and keeps the color", async () => {
    // GIVEN a picker that could not read its painted swatches (jsdom has no 2D canvas)
    const user = userEvent.setup({ delay: null });
    const onValueChange = vi.fn();
    render(<ColorSelector label="Series color" colors={["#123456"]} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Series color 1" }));
    const picker = within(screen.getByRole("dialog", { name: "Series color 1 picker" }));

    // WHEN a swatch is clicked
    await user.click(picker.getByLabelText("blue 500", { selector: "button" }));

    // THEN no undefined color is reported and the value stays
    expect(onValueChange).not.toHaveBeenCalled();
    expect(picker.getByRole("textbox", { name: "Series color 1 Hex value, click to copy" })).toHaveValue("#123456");
  });

  test("disabled slots cannot open their color picker", async () => {
    render(<ColorSelector colors={["#123456"]} onValueChange={() => {}} disabled />);
    const slot = screen.getByRole("button", { name: "Color 1" });
    expect(slot).toBeDisabled();
    await userEvent.click(slot);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
