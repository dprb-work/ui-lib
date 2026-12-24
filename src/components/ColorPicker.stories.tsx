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

    await userEvent.click(canvas.getByRole("combobox", { name: "Accent color format" }));
    await userEvent.click(await body.findByRole("option", { name: "RGB" }, listboxWait));
    const rgbValue = canvas.getByRole("textbox", { name: "Accent color RGB value, click to copy" });
    await expect((rgbValue as HTMLInputElement).value).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);

    await userEvent.click(canvas.getByRole("button", { name: "Reset externally" }));
    await expect(rgbValue).toHaveValue("15 118 110");

    const locked = within(canvas.getByRole("group", { name: "Locked color palette" }));
    await expect(locked.getByRole("button", { name: "red 500" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Locked color Hex value, click to copy" })).toBeDisabled();
  },
};
