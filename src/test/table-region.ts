import { expect, within } from "storybook/test";

export function inlineTableBlock(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  const expand = canvas.getByRole("button", { name: "Expand" });
  // The table's horizontal scroll region can share the outer block's name.
  const block = canvas.getAllByRole("region", { name }).find((region) => region.contains(expand));
  if (!block) throw new Error(`No ${name} region contains the Expand control`);
  return block;
}

export async function openTableFilter(container: HTMLElement, firstControl: HTMLElement) {
  // The trusted pointer exists in browser tests, not in ordinary Storybook.
  const { userEvent } = await import("@vitest/browser/context");
  const canvas = within(container);
  const search = canvas.getByRole("button", { name: /search|filter/i });
  const left = firstControl.getBoundingClientRect().left;
  const pagerEnd = canvas.getByRole("button", { name: "Next" }).getBoundingClientRect().right;
  const edge = search.getBoundingClientRect().left;
  const tolerance = 1;
  await userEvent.click(search);
  const input = canvas.getByLabelText("Filter rows", { selector: "input" });
  await expect(input).toHaveFocus();
  const field = input.getBoundingClientRect();
  await expect(Math.abs(field.left - left), "search starts at the first dropdown").toBeLessThanOrEqual(tolerance);
  await expect(field.right, "search spans the pager").toBeGreaterThanOrEqual(pagerEnd - tolerance);
  await expect(field.right, "the toggle stays uncovered").toBeLessThanOrEqual(edge + tolerance);
  await expect(Math.abs(search.getBoundingClientRect().left - edge), "the toggle stays in place").toBeLessThanOrEqual(tolerance);
  await expect(canvas.queryByRole("combobox")).not.toBeInTheDocument();
  await expect(canvas.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
  return input;
}
