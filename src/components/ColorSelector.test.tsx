import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";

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

describe("ColorSelector", () => {
  test("opens a named slot and preserves its controlled color update after reopening", async () => {
    const user = userEvent.setup({ delay: null });
    render(<ControlledSelector />);
    const firstSlot = screen.getByRole("button", { name: "Series color 1" });
    expect(firstSlot).toHaveAttribute("aria-expanded", "false");
    await user.click(firstSlot);
    expect(firstSlot).toHaveAttribute("aria-expanded", "true");
    expect(firstSlot).not.toHaveAttribute("aria-pressed");

    const picker = within(screen.getByRole("dialog", { name: "Series color 1 picker" }));
    const input = picker.getByRole("textbox", { name: "Series color 1 hex value" });
    await user.clear(input);
    await user.type(input, "#654321");
    expect(input).toHaveValue("#654321");

    await user.keyboard("{Escape}");
    await user.click(firstSlot);
    expect(screen.getByRole("textbox", { name: "Series color 1 hex value" })).toHaveValue("#654321");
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
    expect(screen.getByRole("textbox", { name: "Series color 2 hex value" })).toHaveValue("#abcdef");
  });

  test("disabled slots cannot open their color picker", async () => {
    render(<ColorSelector colors={["#123456"]} onValueChange={() => {}} disabled />);
    const slot = screen.getByRole("button", { name: "Color 1" });
    expect(slot).toBeDisabled();
    await userEvent.click(slot);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
