import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";

import * as controls from "../index";

// The portaled combobox list can mount after its click under the gate's parallel browser workers.
const listboxWait = { timeout: 10_000 };

const meta = {
  title: "Foundations/Design cutover contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const roles = ["focus", "primary", "primary-deep", "on-primary", "primary-hover", "primary-press"];

function paintedColor(value: string) {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Color measurement is unavailable");
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  return Array.from(context.getImageData(0, 0, 1, 1).data);
}

function luminance(color: number[]) {
  return color.slice(0, 3).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
}

function background(element: Element): number[] {
  const paint = paintedColor(getComputedStyle(element).backgroundColor);
  if (paint[3] === 255 || !element.parentElement) return paint;
  const base = background(element.parentElement);
  const alpha = paint[3] / 255;
  return paint.slice(0, 3).map((channel, index) => channel * alpha + base[index] * (1 - alpha)).concat(255);
}

export const ThemeRoles: Story = {
  render: () => <>{(["light", "dark"] as const).map((theme) => (
    <section key={theme} data-theme={theme} aria-label={`${theme} role contract`} className="bg-ui-background p-4 text-ui-foreground">
      <controls.Button variant="danger">Delete draft</controls.Button>
    </section>
  ))}</>,
  play: async ({ canvasElement }) => {
    // GIVEN consumers reading semantic roles in both themes
    for (const theme of ["light", "dark"]) {
      const scope = within(canvasElement).getByRole("region", { name: `${theme} role contract` });
      // WHEN the browser resolves each public role
      for (const role of roles) {
        const value = getComputedStyle(scope).getPropertyValue(`--color-ui-${role}`).trim();
        // THEN the role is available as a usable CSS color
        await expect(value, `${theme} ${role} role`).not.toBe("");
        await expect(CSS.supports("color", value), `${theme} ${role} resolves to a color`).toBe(true);
      }
    }
  },
};

export const DarkDangerContrast: Story = {
  render: () => <section data-theme="dark" aria-label="Dark danger contrast" className="bg-ui-background p-4 text-ui-foreground">
    <controls.Button variant="danger">Delete draft</controls.Button>
  </section>,
  play: async ({ canvasElement }) => {
    // GIVEN a destructive action in the dark theme
    const scope = within(canvasElement).getByRole("region", { name: "Dark danger contrast" });
    const danger = within(scope).getByRole("button", { name: "Delete draft" });
    // WHEN the browser paints the action at rest
    const ink = luminance(paintedColor(getComputedStyle(danger).color));
    const fill = luminance(background(danger));
    // THEN normal-size button text reaches the accepted contrast threshold
    await expect((Math.max(ink, fill) + 0.05) / (Math.min(ink, fill) + 0.05)).toBeGreaterThanOrEqual(4.5);
  },
};

const longLabel = "Repository with a very long descriptive name that must not widen the picker beyond its parent ".repeat(4);

function LongRepositoryPicker() {
  const [value, setValue] = useState("long");
  return <section aria-label="Repository picker" className="w-64 max-w-full">
    <controls.Combobox label="Repository" value={value} onValueChange={setValue} options={[{ value: "long", label: longLabel, detail: "Shared infrastructure" }, { value: "other", label: "Other repository" }]} />
  </section>;
}

export const LongComboboxLabels: Story = {
  render: () => <LongRepositoryPicker />,
  play: async ({ canvasElement }) => {
    // This platform module exists only inside Vitest's browser runner.
    const { page, userEvent } = await import("@vitest/browser/context");
    // GIVEN a consumer with a narrow parent and a long option label
    for (const width of [390, 1440]) {
      await page.viewport(width, 844);
      const scope = within(canvasElement).getByRole("region", { name: "Repository picker" });
      const input = within(scope).getByRole("combobox", { name: "Repository" });
      // WHEN the list opens
      await userEvent.click(input);
      const option = await within(document.body).findByRole("option", { name: /Repository with a very long descriptive name/ }, listboxWait);
      const label = within(option).getByText(longLabel.trim());
      // THEN the full accessible label survives while its visual text truncates inside the picker
      await expect(input.getBoundingClientRect().width).toBeLessThanOrEqual(scope.getBoundingClientRect().width + 1);
      await expect(option.getBoundingClientRect().right).toBeLessThanOrEqual(width);
      await expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
      await expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
      await expect(within(option).getByText("Shared infrastructure")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect(input).toHaveValue(longLabel);
    }
  },
};
