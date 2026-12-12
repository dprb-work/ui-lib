import { within } from "storybook/test";

export function inlineTableBlock(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  const expand = canvas.getByRole("button", { name: "Expand" });
  // The table's horizontal scroll region can share the outer block's name.
  const block = canvas.getAllByRole("region", { name }).find((region) => region.contains(expand));
  if (!block) throw new Error(`No ${name} region contains the Expand control`);
  return block;
}
