import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { SelectInput } from "../index";

// The portaled select menu can mount after its click under the gate's parallel browser workers.
const listboxWait = { timeout: 10_000 };

const meta = { title: "Foundations/Inline select contract", tags: ["!dev", "!autodocs"], parameters: { layout: "padded" } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function InlineSelectProbe() {
  return <>{(["light", "dark"] as const).map((theme) => <section key={theme} data-theme={theme} aria-label={theme} className="bg-ui-background p-4 text-ui-foreground">
    <p data-testid="sentence"><span>W</span> <SelectInput appearance="line" label="Time range" defaultValue="week" options={[{ value: "week", label: "W", ariaLabel: "Last week" }, { value: "month", label: "M", ariaLabel: "Last month" }]} /> remaining.</p>
  </section>)}</>;
}

function glyphBoxes(element: HTMLElement) {
  const boxes: DOMRect[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent !== "W") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    boxes.push(range.getBoundingClientRect());
  }
  return boxes;
}

export const InlineBaseline: Story = {
  render: () => <InlineSelectProbe />,
  play: async ({ canvasElement }) => {
    // The browser-only platform is unavailable in ordinary Storybook modules.
    const { page } = await import("@vitest/browser/context");
    // GIVEN a line select inside an ordinary sentence in both themes and widths
    for (const width of [390, 1440]) {
      await page.viewport(width, 844);
      for (const theme of ["light", "dark"]) {
        const sentence = within(within(canvasElement).getByRole("region", { name: theme })).getByTestId("sentence");
        // WHEN the browser lays out the native text and the selected value
        const boxes = glyphBoxes(sentence);
        // THEN the value remains in the sentence on the same text baseline
        await expect(within(sentence).getByRole("combobox", { name: "Time range" })).toBeVisible();
        await expect(boxes).toHaveLength(2);
        await expect(Math.abs(boxes[0].top - boxes[1].top)).toBeLessThanOrEqual(0.5);
        await expect(Math.abs(boxes[0].bottom - boxes[1].bottom)).toBeLessThanOrEqual(0.5);
      }
    }
  },
};

export const LightweightLineMenu: Story = {
  render: () => <InlineSelectProbe />,
  play: async ({ canvasElement }) => {
    // The browser-only platform is unavailable in ordinary Storybook modules.
    const { userEvent } = await import("@vitest/browser/context");
    for (const theme of ["light", "dark"]) {
      // GIVEN a short inline value whose menu needs no box-field minimum
      const scope = within(canvasElement).getByRole("region", { name: theme });
      const trigger = within(scope).getByRole("combobox", { name: "Time range" });
      // WHEN its menu opens
      await userEvent.click(trigger);
      const menu = await within(document.body).findByRole("listbox", undefined, listboxWait);
      // THEN it covers the trigger without inheriting the box field's 8rem minimum
      await expect(menu.getBoundingClientRect().width).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().width);
      await expect(menu.getBoundingClientRect().width).toBeLessThan(8 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
      await userEvent.keyboard("{Escape}");
    }
  },
};
