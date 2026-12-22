import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import catalogMeta, { Table } from "./ContentBlock.stories";

// The portaled page-size listbox can mount after its trigger click under the gate's parallel browser workers.
const listboxWait = { timeout: 10_000 };

const CatalogTable = composeStory(Table, catalogMeta);
const meta = {
  title: "Components/ContentBlock/Table rework contract",
  tags: ["!autodocs"],
  parameters: { layout: "padded" },
  globals: { theme: "light" },
  render: () => <CatalogTable />,
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function visibleBorder(element: Element, edge: "Top" | "Bottom" | "Left" | "Right") {
  const style = getComputedStyle(element);
  return parseFloat(style[`border${edge}Width`]) > 0
    && !["none", "hidden"].includes(style[`border${edge}Style`])
    && style[`border${edge}Color`] !== "transparent"
    && !style[`border${edge}Color`].endsWith(", 0)");
}

function paints(element: Element): string[] {
  return [element, ...element.querySelectorAll("*")].map((child) => getComputedStyle(child).backgroundColor);
}

export const SortUsesOnlyTheActiveHeaderChevron: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const id = canvas.getByRole("columnheader", { name: /^ID\b/ });
    await expect(id).toHaveAttribute("aria-sort", "ascending");
    await expect(id.querySelectorAll("svg")).toHaveLength(1);
    // The catalog's narrow container exposes page size only in the expanded view.
    await userEvent.click(canvas.getByRole("button", { name: "Expand" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog");
    await document.activeViewTransition?.finished;
    const query = within(dialog);
    const header = query.getByRole("columnheader", { name: /^Seconds\b/ });
    const values = () => query.getAllByRole<HTMLTableRowElement>("row").slice(1).map((row) => Number(row.cells[3].textContent));
    await userEvent.click(query.getByRole("combobox", { name: "Rows per page" }));
    await userEvent.click(await within(document.body).findByRole("option", { name: "50" }, listboxWait));
    const original = values();
    await userEvent.click(within(header).getByRole("button", { name: "Seconds" }));
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    await expect(values(), "sorting is numeric, not lexical").toEqual([...original].sort((left, right) => left - right));
    for (const candidate of query.getAllByRole("columnheader")) {
      await expect(candidate.querySelectorAll("svg").length, "only the sorted header shows a chevron").toBe(candidate === header ? 1 : 0);
    }
    await userEvent.click(within(header).getByRole("button", { name: "Seconds" }));
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await expect(values()).toEqual([...original].sort((left, right) => right - left));
    const status = query.getByRole("columnheader", { name: /^Status\b/ });
    await userEvent.click(within(status).getByRole("button", { name: "Status" }));
    await expect(status).toHaveAttribute("aria-sort", "ascending");
    await expect(status.querySelectorAll("svg")).toHaveLength(1);
    await expect(header.querySelectorAll("svg")).toHaveLength(0);
  },
};

export const ZebraAndColumnRulesReplaceRowRules: Story = {
  play: async ({ canvasElement }) => {
    const query = within(canvasElement);
    // Load the runner-only context here so ordinary Storybook can still load this module.
    const { page } = await import("@vitest/browser/context");
    // Establish resting row paint independently of the pointer left by earlier stories.
    await page.elementLocator(query.getByRole("button", { name: "Expand" })).hover();
    const rows = query.getAllByRole("row").slice(1);
    const first = rows[0];
    const second = rows[1];
    await expect(paints(first), "neighboring rows have distinct zebra backgrounds").not.toEqual(paints(second));
    await expect(paints(first), "the zebra pattern repeats on alternate rows").toEqual(paints(rows[2]));
    for (const row of rows.slice(0, 3)) {
      const cells = within(row).getAllByRole("cell");
      for (const cell of [row, ...cells]) {
        await expect(visibleBorder(cell, "Top") || visibleBorder(cell, "Bottom"), "zebra rows have no horizontal separators").toBe(false);
      }
      for (let index = 1; index < cells.length; index += 1) {
        await expect(visibleBorder(cells[index - 1], "Right") || visibleBorder(cells[index], "Left"), "adjacent columns have a visible separator").toBe(true);
      }
    }
  },
};

export const RowsAndHeadersHaveHoverFeedback: Story = {
  play: async ({ canvasElement }) => {
    const query = within(canvasElement);
    const row = query.getAllByRole("row")[1];
    const header = query.getAllByRole("columnheader")[0];
    // Use the browser runner's real pointer so :hover, not synthetic events, is observed.
    const { page } = await import("@vitest/browser/context");
    await page.elementLocator(query.getByRole("button", { name: "Expand" })).hover();
    const restingRow = paints(row);
    const restingHeader = paints(header);
    await page.elementLocator(row).hover();
    await expect(paints(row), "row hover changes its painted background").not.toEqual(restingRow);
    await page.elementLocator(header).hover();
    await expect(paints(header), "header hover changes its painted background").not.toEqual(restingHeader);
  },
};
