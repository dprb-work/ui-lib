import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "./Button";
import { ColorPicker } from "./ColorPicker";

const listboxWait = { timeout: 10_000 };

const meta = {
  title: "Components/ColorPicker",
  component: ColorPicker,
  args: { label: "Accent color", value: "#4f46e5", onValueChange: () => {} },
  parameters: { layout: "centered" },
} satisfies Meta<typeof ColorPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

function ColorPickerExample() {
  const [value, setValue] = useState("#4f46e5");

  return (
    <div className="grid w-80 gap-6 p-6">
      <ColorPicker label="Accent color" value={value} onValueChange={setValue} />
      <Button variant="secondary" onClick={() => setValue("#0f766e")}>
        Reset externally
      </Button>
      <ColorPicker label="Locked color" value="#6b7280" onValueChange={() => {}} disabled />
    </div>
  );
}

export const Interactive: Story = {
  render: () => <ColorPickerExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const hexValue = canvas.getByRole("textbox", { name: "Accent color Hex value, click to copy" });
    await expect(hexValue).toHaveValue("#4f46e5");
    await expect(hexValue).toHaveAttribute("readonly");

    const palette = within(canvas.getByRole("group", { name: "Accent color palette" }));
    const teal = palette.getByRole("button", { name: "teal 600" });
    await userEvent.click(teal);
    await waitFor(() => expect(teal).toHaveAttribute("aria-pressed", "true"));
    await expect((hexValue as HTMLInputElement).value).toMatch(/^#[0-9a-f]{6}$/);
    await expect(hexValue).not.toHaveValue("#4f46e5");

    await userEvent.keyboard("{ArrowRight}");
    const nextStep = palette.getByRole("button", { name: "teal 650" });
    await expect(nextStep).toHaveFocus();
    const tealHex = (hexValue as HTMLInputElement).value;
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(nextStep).toHaveAttribute("aria-pressed", "true"));
    await expect(teal).toHaveAttribute("aria-pressed", "false");
    await expect(hexValue).not.toHaveValue(tealHex);
    await expect(getComputedStyle(nextStep).outlineStyle, "A keyboard-focused swatch draws its focus ring").toBe("solid");

    const chosenHex = (hexValue as HTMLInputElement).value;
    await userEvent.keyboard("{ArrowDown}");
    const below = palette.getByRole("button", { name: "cyan 650" });
    await expect(below, "ArrowDown moves to the same step of the next hue").toHaveFocus();
    await expect(below, "Moving focus does not choose a color").toHaveAttribute("aria-pressed", "false");
    await expect(hexValue, "Moving focus keeps the value").toHaveValue(chosenHex);
    await userEvent.keyboard("{ArrowUp}");
    await expect(nextStep, "ArrowUp moves back").toHaveFocus();
    const first = palette.getByRole("button", { name: "red 50" });
    await userEvent.click(first);
    await userEvent.keyboard("{ArrowUp}{ArrowLeft}");
    await expect(first, "The first swatch keeps focus at the top-left edge").toHaveFocus();
    await expect(first, "The first swatch stays the palette's tab stop").toHaveAttribute("tabindex", "0");
    const last = palette.getByRole("button", { name: "taupe 950" });
    await userEvent.click(last);
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    await expect(last, "The last swatch keeps focus at the bottom-right edge").toHaveFocus();
    await expect(last, "The last swatch stays the palette's tab stop").toHaveAttribute("tabindex", "0");

    const chooser = canvas.getByRole("combobox", { name: "Accent color format" });
    const chooserWidth = chooser.getBoundingClientRect().width;
    await userEvent.click(chooser);
    await userEvent.click(await body.findByRole("option", { name: "RGB" }, listboxWait));
    const rgbValue = canvas.getByRole("textbox", { name: "Accent color RGB value, click to copy" });
    await expect((rgbValue as HTMLInputElement).value).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
    await expect(Math.abs(chooser.getBoundingClientRect().width - chooserWidth), "The format chooser keeps its width across formats").toBeLessThanOrEqual(0.5);

    await userEvent.click(canvas.getByRole("button", { name: "Reset externally" }));
    await expect(rgbValue).toHaveValue("15 118 110");

    const locked = within(canvas.getByRole("group", { name: "Locked color palette" }));
    await expect(locked.getByRole("button", { name: "red 500" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Locked color Hex value, click to copy" })).toBeDisabled();
  },
};
