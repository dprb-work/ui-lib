import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import patch from "../../test/fixtures/code-scroll.patch?raw";
import { CodeText } from "./CodeText";
import { DiffViewer } from "./DiffViewer";
import { ToolOperation } from "./ToolOperation";

const source = `const short = 1;\nconst long = "${"source/".repeat(60)}";\nexport { short };`;
const output = Array.from({ length: 30 }, (_, index) => `Built module ${index + 1}`).join("\n");
const tolerance = 1;

function RunningTerminal() {
  const [text, setText] = useState(output);
  return (
    <>
      <button onClick={() => setText((previous) => `${previous}\nBuilt next module`)}>Build next module</button>
      <ToolOperation operation={{ name: "Build", input: "pnpm build", output: text, state: "running" }} />
    </>
  );
}

const meta = {
  title: "Chat/Content/Code scroll contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const EdgesAndPinnedGutter: Story = {
  render: () => <div style={{ width: 300 }}><CodeText code={source} aria-label="Source excerpt" /></div>,
  play: async ({ canvasElement }) => {
    // GIVEN a narrow source viewport with both long and short rows.
    const viewport = within(canvasElement).getByLabelText("Source excerpt");
    const rows = Array.from(viewport.querySelectorAll<HTMLElement>("[data-line-number]"));
    const first = rows[0];
    const content = first.lastElementChild;
    if (!(content instanceof HTMLElement)) throw new TypeError("Source row has no code content");
    const contentStart = content.getBoundingClientRect().left;
    const gutterWidth = parseFloat(getComputedStyle(first, "::before").width);
    const gutterHit = () => document.elementFromPoint(
      viewport.getBoundingClientRect().left + gutterWidth / 2,
      first.getBoundingClientRect().top + first.getBoundingClientRect().height / 2,
    );
    const edges = () => ["start", "end"].map((edge) => Number(getComputedStyle(viewport).getPropertyValue(`--ui-edge-fade-${edge}`)));
    await expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth * 2);
    await waitFor(() => expect(edges()).toEqual([0, 1]));
    await expect(getComputedStyle(viewport).maskImage).not.toBe("none");
    await expect(gutterWidth).toBeGreaterThan(0);
    await expect(gutterHit(), "the line number is painted at the start edge").toBe(first);
    const masks = [getComputedStyle(viewport).maskImage];

    // WHEN the user scrolls into the middle, then to the end and back.
    for (const fraction of [0.5, 1, 0]) {
      viewport.scrollTo({ left: (viewport.scrollWidth - viewport.clientWidth) * fraction, behavior: "instant" });
      // THEN only edges with content out of view fade, and the short row's gutter stays pinned.
      await waitFor(() => expect(edges()).toEqual([fraction > 0 ? 1 : 0, fraction < 1 ? 1 : 0]));
      const mask = getComputedStyle(viewport).maskImage;
      if (fraction === 0) await expect(mask, "returning to the start restores its rendered fade").toBe(masks[0]);
      else {
        await expect(masks, "each scroll boundary changes the rendered mask").not.toContain(mask);
        masks.push(mask);
      }
      await expect(gutterHit(), "the short row keeps its gutter throughout horizontal scrolling").toBe(first);
      await expect(Math.abs(content.getBoundingClientRect().left - (contentStart - viewport.scrollLeft))).toBeLessThanOrEqual(tolerance);
      for (const row of rows) await expect(Math.abs(row.getBoundingClientRect().width - viewport.scrollWidth)).toBeLessThanOrEqual(tolerance);
    }
  },
};

export const DiffNumbersMarksAndSyntax: Story = {
  render: () => <div style={{ width: 650 }}><DiffViewer patch={patch} /></div>,
  play: async ({ canvasElement }) => {
    // GIVEN a TypeScript patch with context, removals and additions.
    const canvas = within(canvasElement);
    const viewport = canvas.getByLabelText("Patch content");
    const rows = () => Array.from(viewport.querySelectorAll<HTMLElement>("[data-line-number]"));
    const numbers = (row: HTMLElement) => row.dataset.lineNumber?.trim().split(/\s+/).filter(Boolean);
    const removed = rows().find((row) => row.textContent === "-  const total = 2;");
    const added = rows().find((row) => row.textContent === "+  const total = 3;");
    if (!removed || !added) throw new TypeError("Patch must show both change marks");
    // WHEN reading the unified diff.
    // THEN old and new numbers advance independently and changes have distinct visible tints.
    await expect(rows().map(numbers)).toEqual([[], ["12", "20"], ["13"], ["21"], ["22"], ["14", "23"], ["15", "24"]]);
    const context = rows()[1];
    for (const change of [removed, added]) {
      await expect(getComputedStyle(change).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
      await expect(getComputedStyle(change).backgroundColor).not.toBe(getComputedStyle(context).backgroundColor);
    }
    await expect(getComputedStyle(removed).backgroundColor).not.toBe(getComputedStyle(added).backgroundColor);
    for (const change of [removed, added]) {
      const keyword = within(change).getByText("const", { exact: true });
      await expect(getComputedStyle(keyword).color).not.toBe(getComputedStyle(change).color);
    }
    const toggle = canvas.getByRole("button", { name: "Show side-by-side diff" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    // WHEN switching to side-by-side and back.
    await userEvent.click(toggle);
    // THEN each side shows its own line number and the toggle announces its state.
    await expect(canvas.getByRole("button", { name: "Show unified diff" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByLabelText("Side-by-side diff")).toBeVisible();
    await expect(rows().map(numbers)).toEqual([["12"], ["20"], ["13"], ["21"], ["22"], ["14"], ["23"], ["15"], ["24"]]);
    for (const original of [removed, added]) {
      const change = rows().find((row) => row.textContent === original.textContent);
      if (!change) throw new TypeError("Each split side must preserve its marked source");
      const keyword = within(change).getByText("const", { exact: true });
      await expect(getComputedStyle(keyword).color).not.toBe(getComputedStyle(change).color);
    }
    await userEvent.click(canvas.getByRole("button", { name: "Show unified diff" }));
    await expect(canvas.getByRole("button", { name: "Show side-by-side diff" })).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.queryByLabelText("Side-by-side diff")).not.toBeInTheDocument();
  },
};

export const TerminalFollowsOutput: Story = {
  render: () => <div style={{ width: 400 }}><RunningTerminal /></div>,
  play: async ({ canvasElement }) => {
    // GIVEN an active build with more output than fits in its viewport.
    const canvas = within(canvasElement);
    const viewport = canvas.getByLabelText("Output");
    const bottomGap = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
    await expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
    await waitFor(() => expect(bottomGap()).toBeLessThanOrEqual(tolerance));
    const previousHeight = viewport.scrollHeight;
    // WHEN another module finishes.
    await userEvent.click(canvas.getByRole("button", { name: "Build next module" }));
    // THEN the caller's auto-follow still reveals the new output.
    await waitFor(() => expect(viewport.scrollHeight).toBeGreaterThan(previousHeight));
    await waitFor(() => expect(bottomGap()).toBeLessThanOrEqual(tolerance));
    await expect(viewport).toHaveAttribute("aria-live", "polite");
  },
};
