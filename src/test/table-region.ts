import { expect, within } from "storybook/test";

export function inlineTableBlock(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  const expand = canvas.getByRole("button", { name: "Expand" });
  // The table's horizontal scroll region can share the outer block's name.
  const block = canvas.getAllByRole("region", { name }).find((region) => region.contains(expand));
  if (!block) throw new Error(`No ${name} region contains the Expand control`);
  return block;
}

// Opens the table filter and checks that it covers the leading controls in the caption bar, up to the search toggle.
export async function openTableFilter(container: HTMLElement, firstControl?: HTMLElement) {
  // The trusted pointer exists in browser tests, not in ordinary Storybook.
  const { userEvent } = await import("@vitest/browser/context");
  const canvas = within(container);
  const search = canvas.getByRole("button", { name: /search|filter/i });
  const caption = search.closest<HTMLElement>("[data-content-block-caption]");
  if (!caption) throw new Error("The search toggle is not in a caption bar");
  const left = firstControl?.getBoundingClientRect().left;
  const edge = search.getBoundingClientRect().left;
  const tolerance = 1;
  await userEvent.click(search);
  const input = canvas.getByLabelText("Filter rows", { selector: "input" });
  await expect(input).toHaveFocus();
  const field = input.getBoundingClientRect();
  const bar = caption.getBoundingClientRect();
  await expect(field.left, "search stays in the caption bar").toBeGreaterThanOrEqual(bar.left - tolerance);
  if (left !== undefined) {
    await expect(field.left, "search covers the first leading control").toBeLessThanOrEqual(left + tolerance);
  }
  await expect(field.top, "search stays in the caption bar").toBeGreaterThanOrEqual(bar.top - tolerance);
  await expect(field.bottom, "search stays in the caption bar").toBeLessThanOrEqual(bar.bottom + tolerance);
  await expect(field.right, "search reaches the toggle").toBeGreaterThanOrEqual(edge - tolerance);
  await expect(field.right, "the toggle stays uncovered").toBeLessThanOrEqual(edge + tolerance);
  await expect(Math.abs(search.getBoundingClientRect().left - edge), "the toggle stays in place").toBeLessThanOrEqual(tolerance);
  await expect(canvas.queryByRole("combobox"), "covered controls leave the accessibility tree").not.toBeInTheDocument();
  return input;
}
