import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { Bold, Italic, RefreshCw } from "lucide-react";
import { Toolbar } from "radix-ui";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { ChartOutput } from "../chat/content/ChartOutput";
import { inlineTableBlock } from "../test/table-region";
import { Button } from "./Button";
import catalogMeta, { Code, Table } from "./ContentBlock.stories";
import { IconButton } from "./IconButton";
import { Dialog } from "./Interactions";

// The portaled page-size listbox can mount after its trigger click under the gate's parallel browser workers.
const listboxWait = { timeout: 10_000 };

const CatalogCode = composeStory(Code, catalogMeta);
const CatalogTable = composeStory(Table, catalogMeta);
const desktop = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };
const tolerance = 1;
// The shared tooltip delay; a restored-focus tooltip must stay absent for longer than this.
const tooltipDelay = 500;
const quietWindow = tooltipDelay + 300;
const timerJitter = 10;
// "Small" inner vertical padding: visible, at most 0.5rem.
const minimumCodePadding = 2;
const maximumCodePadding = 8;
// Summed RGB channel difference that a person can see as a line against the code background.
const visibleDifference = 24;
const points = Array.from({ length: 40 }, (_, index) => ({ label: `Service ${index + 1}`, value: index + 1 }));

const meta = {
  title: "Components/ContentBlock/Round four contract",
  tags: ["!autodocs"],
  parameters: { layout: "padded" },
  globals: { theme: "light" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function CallerTable() {
  return <div style={{ maxWidth: 768 }}><ChartOutput title="Latency by service" unit="ms" points={points} /></div>;
}

async function browserContext() {
  // Browser context is unavailable when this story is opened outside Vitest, so it cannot be a static import.
  return import("@vitest/browser/context");
}

async function viewport(size = desktop) {
  const { page } = await browserContext();
  await page.viewport(size.width, size.height);
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([size.width, size.height]));
}

async function frames() {
  // The project's ES2022 library does not include Promise.withResolvers.
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

async function settled(element: Element) {
  await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {})));
  // The fullscreen snapshot animates on the document, outside the dialog subtree.
  await document.activeViewTransition?.finished;
  await frames();
}

async function expand(container: HTMLElement) {
  const { page } = await browserContext();
  await page.elementLocator(within(container).getByRole("button", { name: "Expand" })).click();
  const dialog = await within(document.body).findByRole("dialog");
  await settled(dialog);
  return dialog;
}

function clientBox(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const left = rect.left + element.clientLeft;
  const top = rect.top + element.clientTop;
  return { left, top, right: left + element.clientWidth, bottom: top + element.clientHeight };
}

function horizontalScroller(table: HTMLElement, viewportElement: HTMLElement) {
  for (let element = table.parentElement; element; element = element.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(element).overflowX) || element === viewportElement) return element;
  }
  throw new Error("The table is not inside a ContentBlock viewport");
}

// D-20261129-036: content tables reach the right and bottom edges of the ContentBlock viewport with no gap,
// end at the horizontal scrollbar when one shows, and keep header and body columns aligned.
async function expectTableReachesEdges(container: HTMLElement, overflowsSideways: boolean) {
  if (container.getAttribute("role") === "dialog") {
    await userEvent.click(within(container).getByRole("combobox", { name: "Rows per page" }));
    await userEvent.click(await within(document.body).findByRole("option", { name: "50" }, listboxWait));
  }
  const table = within(container).getByRole("table");
  const viewportElement = table.closest<HTMLElement>("[data-content-block-viewport]");
  await expect(viewportElement, "the table renders inside a ContentBlock viewport").not.toBeNull();
  const [head, body] = within(table).getAllByRole("rowgroup") as [HTMLElement, HTMLElement];
  const scroller = horizontalScroller(table, viewportElement!);
  await expect(body.scrollHeight, "the long table body scrolls vertically, so it fills the available height").toBeGreaterThan(body.clientHeight + tolerance);
  await expect(scroller.scrollWidth > scroller.clientWidth + tolerance, "the scenario's sideways overflow").toBe(overflowsSideways);
  if (overflowsSideways) {
    const style = getComputedStyle(scroller);
    await expect(style.overflowX, "an overflowing table keeps a horizontal scrollbar").toMatch(/auto|scroll/);
    await expect(style.scrollbarWidth, "the horizontal scrollbar is not hidden").not.toBe("none");
  }
  // Instant, so a smooth-scroll style cannot leave the measurement mid-animation.
  scroller.scrollTo({ left: scroller.scrollWidth, behavior: "instant" });
  await frames();

  const edges = clientBox(viewportElement!);
  await expect(viewportElement!.scrollHeight, "nothing is pushed below the viewport's bottom edge").toBeLessThanOrEqual(viewportElement!.clientHeight + tolerance);
  for (const [name, group] of [["header", head], ["body", body]] as const) {
    await expect(Math.abs(group.getBoundingClientRect().right - edges.right), `the table ${name} reaches the viewport's right edge`).toBeLessThanOrEqual(tolerance);
  }
  const scrollerRect = scroller.getBoundingClientRect();
  await expect(Math.abs(scrollerRect.bottom - edges.bottom), "the table scroller and its horizontal scrollbar sit on the viewport's bottom edge").toBeLessThanOrEqual(tolerance);
  await expect(Math.abs(body.getBoundingClientRect().bottom - clientBox(scroller).bottom), "the body ends at the horizontal scrollbar, or the bottom edge without one").toBeLessThanOrEqual(tolerance);

  const headers = within(head).getAllByRole("columnheader");
  const cells = within(within(body).getAllByRole("row")[0]).getAllByRole("cell");
  await expect(cells).toHaveLength(headers.length);
  for (const [index, header] of headers.entries()) {
    const column = header.getBoundingClientRect();
    const cell = cells[index].getBoundingClientRect();
    await expect(Math.abs(column.left - cell.left), `column ${index + 1} header and body start together`).toBeLessThanOrEqual(tolerance);
    await expect(Math.abs(column.right - cell.right), `column ${index + 1} header and body end together`).toBeLessThanOrEqual(tolerance);
  }
}

export const CatalogTableReachesEdges: Story = {
  render: () => <CatalogTable />,
  play: async ({ canvasElement }) => {
    await viewport();
    await expectTableReachesEdges(inlineTableBlock(canvasElement, "Test runs"), true);
    await expectTableReachesEdges(await expand(canvasElement), false);
  },
};
export const CatalogTableReachesEdgesNarrow: Story = {
  render: () => <CatalogTable />,
  play: async ({ canvasElement }) => {
    await viewport(narrow);
    await expectTableReachesEdges(inlineTableBlock(canvasElement, "Test runs"), true);
    await expectTableReachesEdges(await expand(canvasElement), true);
  },
};
export const CallerTableReachesEdges: Story = {
  render: () => <CallerTable />,
  play: async ({ canvasElement }) => {
    await viewport();
    const { page } = await browserContext();
    await page.elementLocator(within(canvasElement).getByRole("button", { name: "Show table" })).click();
    await expectTableReachesEdges(inlineTableBlock(canvasElement, "Latency by service"), false);
    await expectTableReachesEdges(await expand(canvasElement), false);
  },
};

async function screenshotPixels(element: HTMLElement) {
  const { page } = await browserContext();
  const encoded = await page.screenshot({ element, save: false });
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${encoded}`)).blob());
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, image.width, image.height).data;
  const origin = element.getBoundingClientRect();
  const scale = image.width / origin.width;
  return {
    scale,
    color(x: number, y: number) {
      const index = (Math.floor((y - origin.top) * scale) * image.width + Math.floor((x - origin.left) * scale)) * 4;
      return [data[index], data[index + 1], data[index + 2]] as const;
    },
  };
}

async function codeRows(pre: HTMLElement) {
  const code = pre.querySelector("code");
  await expect(code, "the code viewport renders semantic code").not.toBeNull();
  return Array.from(code!.children) as HTMLElement[];
}

// D-20261129-037: a visible vertical line separates the line-number gutter from the code.
async function expectGutterDivider(container: HTMLElement) {
  const pre = container.querySelector<HTMLElement>("pre");
  await expect(pre, "the catalog code renders in a code viewport").not.toBeNull();
  const area = clientBox(pre!);
  const rows = (await codeRows(pre!)).filter((row) => {
    const rect = row.getBoundingClientRect();
    return rect.top >= area.top - tolerance && rect.bottom <= area.bottom + tolerance;
  });
  await expect(rows.length, "several numbered lines are visible").toBeGreaterThan(2);
  const pixels = await screenshotPixels(pre!);
  const step = 1 / pixels.scale;
  const left = Math.max(...rows.map((row) => row.getBoundingClientRect().left)) + step;
  const right = Math.min(...rows.map((row) => {
    const code = document.createRange();
    code.selectNodeContents(row.lastElementChild!);
    return code.getBoundingClientRect().left;
  })) - step;
  const top = rows[0].getBoundingClientRect().top + step;
  const bottom = rows.at(-1)!.getBoundingClientRect().bottom - step;
  await expect(right, "the gutter and the code have room between them").toBeGreaterThan(left);
  const counts = new Map<string, number>();
  for (let x = left; x <= right; x += step) {
    for (let y = top; y <= bottom; y += step) {
      const key = pixels.color(x, y).join(",");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const paper = [...counts.entries()].sort((first, second) => second[1] - first[1])[0][0].split(",").map(Number);
  const differs = (x: number, y: number) => pixels.color(x, y).reduce((sum, channel, index) => sum + Math.abs(channel - paper[index]), 0) >= visibleDifference;
  let divider = false;
  for (let x = left; x <= right && !divider; x += step) {
    let continuous = true;
    for (let y = top; y <= bottom && continuous; y += step) continuous = differs(x, y);
    divider = continuous;
  }
  await expect(divider, "an unbroken visible vertical line runs between the line numbers and the code").toBe(true);
}

export const CodeGutterHasDivider: Story = {
  render: () => <CatalogCode />,
  play: async ({ canvasElement }) => {
    await viewport();
    await document.fonts.ready;
    await frames();
    await expectGutterDivider(within(canvasElement).getByRole("region"));
    await expectGutterDivider(await expand(canvasElement));
  },
};
export const CodeGutterHasDividerDark: Story = { ...CodeGutterHasDivider, globals: { theme: "dark" } };

// D-20261129-037: the code area has a little inner padding above the first line and below the last line.
async function expectInnerVerticalPadding(container: HTMLElement) {
  const pre = container.querySelector<HTMLElement>("pre");
  await expect(pre, "the catalog code renders in a code viewport").not.toBeNull();
  const rows = await codeRows(pre!);
  // CodeText scrolls smoothly; measure the settled positions.
  pre!.scrollTo({ top: 0, behavior: "instant" });
  await frames();
  const top = rows[0].getBoundingClientRect().top - clientBox(pre!).top;
  await expect(top, "space above the first line inside the code area").toBeGreaterThanOrEqual(minimumCodePadding);
  await expect(top, "the space above the first line stays small").toBeLessThanOrEqual(maximumCodePadding);
  pre!.scrollTo({ top: pre!.scrollHeight, behavior: "instant" });
  await frames();
  const bottom = clientBox(pre!).bottom - rows.at(-1)!.getBoundingClientRect().bottom;
  await expect(bottom, "space below the last line inside the code area").toBeGreaterThanOrEqual(minimumCodePadding);
  await expect(bottom, "the space below the last line stays small").toBeLessThanOrEqual(maximumCodePadding);
}

export const CodeTextHasInnerVerticalPadding: Story = {
  render: () => <CatalogCode />,
  play: async ({ canvasElement }) => {
    await viewport();
    await expectInnerVerticalPadding(within(canvasElement).getByRole("region"));
    await expectInnerVerticalPadding(await expand(canvasElement));
  },
};

async function expectNoTooltip(reason: string) {
  await new Promise<void>((resolve) => setTimeout(resolve, quietWindow));
  await expect(within(document.body).queryByRole("tooltip"), reason).not.toBeInTheDocument();
}

// D-20261129-035/-038: focus restored after leaving the expanded view does not reopen the Expand tooltip;
// a fresh pointer hover still shows it after the shared delay.
export const CloseRestoresExpandFocusWithoutTooltip: Story = {
  render: () => <CatalogTable />,
  play: async ({ canvasElement }) => {
    await viewport();
    const { page } = await browserContext();
    const expandButton = within(canvasElement).getByRole("button", { name: "Expand" });
    const dialog = await expand(canvasElement);
    await page.elementLocator(within(dialog).getByRole("button", { name: "Close" })).click();
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(expandButton, "Close returns focus to Expand").toHaveFocus());
    await expectNoTooltip("restored focus does not reopen the Expand tooltip");
    await expect(expandButton).toHaveFocus();

    const started = performance.now();
    await page.elementLocator(expandButton).hover();
    await within(document.body).findByRole("tooltip", { name: "Expand" }, { timeout: 4 * tooltipDelay });
    await expect(performance.now() - started, "a fresh hover waits for the shared tooltip delay").toBeGreaterThanOrEqual(tooltipDelay - timerJitter);
  },
};

// D-20261129-035: leaving the expanded view with the browser's Back also restores focus to Expand. A Tab pressed
// earlier inside the expanded view is not keyboard intent for that restored focus, so the tooltip stays quiet.
export const BackRestoresExpandFocusWithoutTooltip: Story = {
  render: () => <CatalogTable />,
  play: async ({ canvasElement }) => {
    await viewport();
    const { userEvent: browserUserEvent } = await browserContext();
    const expandButton = within(canvasElement).getByRole("button", { name: "Expand" });
    const dialog = await expand(canvasElement);
    await browserUserEvent.keyboard("{Tab}");
    await expect(dialog.contains(document.activeElement), "Tab moves focus within the expanded view").toBe(true);
    window.history.back();
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(expandButton, "Back returns focus to Expand").toHaveFocus());
    await expectNoTooltip("focus restored after Back does not reopen the Expand tooltip");
    await expect(expandButton).toHaveFocus();
  },
};

function RunDetails() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <Button>Refresh</Button>
      <Dialog open={open} onOpenChange={setOpen} title="Run details" trigger={<Button tooltip="Open the run details">Details</Button>}>
        {(close) => <Button onClick={close}>Done</Button>}
      </Dialog>
    </div>
  );
}

// D-20261129-035: the rule belongs to Tooltip, so any dialog that restores focus to a tooltip trigger stays quiet,
// whether it was closed with the pointer or with Escape; moving focus by keyboard still shows the tooltip.
export const TooltipStaysQuietWhenAnyDialogRestoresFocus: Story = {
  render: () => <RunDetails />,
  play: async ({ canvasElement }) => {
    await viewport();
    const { page, userEvent: browserUserEvent } = await browserContext();
    const body = within(document.body);
    const details = within(canvasElement).getByRole("button", { name: "Details" });

    await page.elementLocator(details).click();
    const pointerDialog = await body.findByRole("dialog", { name: "Run details" });
    await page.elementLocator(within(pointerDialog).getByRole("button", { name: "Done" })).click();
    await waitFor(() => expect(body.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(details, "closing returns focus to the trigger").toHaveFocus());
    await expectNoTooltip("focus restored after a pointer close does not show the tooltip");

    await browserUserEvent.keyboard("{Enter}");
    await body.findByRole("dialog", { name: "Run details" });
    await browserUserEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(details, "Escape returns focus to the trigger").toHaveFocus());
    await expectNoTooltip("focus restored after Escape does not show the tooltip");

    await browserUserEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect(within(canvasElement).getByRole("button", { name: "Refresh" })).toHaveFocus();
    await browserUserEvent.keyboard("{Tab}");
    await expect(details).toHaveFocus();
    await body.findByRole("tooltip", { name: "Open the run details" }, { timeout: 4 * tooltipDelay });
  },
};

function FormattingToolbar() {
  return (
    <Toolbar.Root aria-label="Formatting" className="flex items-center gap-1">
      <Toolbar.Button asChild><IconButton label="Bold"><Bold aria-hidden="true" /></IconButton></Toolbar.Button>
      <Toolbar.Button asChild><IconButton label="Italic"><Italic aria-hidden="true" /></IconButton></Toolbar.Button>
    </Toolbar.Root>
  );
}

// D-20261129-035: moving focus by keyboard shows help. Arrow keys in a roving-focus group move focus as Tab does.
export const ArrowKeyFocusShowsTooltip: Story = {
  render: () => <FormattingToolbar />,
  play: async ({ canvasElement }) => {
    await viewport();
    const { userEvent: browserUserEvent } = await browserContext();
    const query = within(canvasElement);
    // Only the arrow-key move to Italic is under test; how Bold got focus does not matter.
    query.getByRole("button", { name: "Bold" }).focus();
    await browserUserEvent.keyboard("{ArrowRight}");
    await expect(query.getByRole("button", { name: "Italic" }), "the arrow key moves focus along the toolbar").toHaveFocus();
    await within(document.body).findByRole("tooltip", { name: "Italic" }, { timeout: 4 * tooltipDelay });
  },
};

// Main's scope decision on review R1 (971fad0): D-20261129-035 keeps quiet only focus that a component restores.
// A consumer that moves focus to a tooltip trigger while nothing is focused still shows the tooltip, as before this PR.
export const ConsumerFocusShowsTooltip: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-3">
      <p>Runs refresh every five minutes.</p>
      <IconButton label="Refresh runs"><RefreshCw aria-hidden="true" /></IconButton>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await viewport();
    const { page } = await browserContext();
    const query = within(canvasElement);
    // Park the real pointer off the trigger so only focus can open the tooltip.
    await page.elementLocator(query.getByText("Runs refresh every five minutes.")).hover();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await expect(document.activeElement, "nothing is focused before the consumer moves focus").toBe(document.body);
    const refresh = query.getByRole("button", { name: "Refresh runs" });
    refresh.focus();
    await expect(refresh).toHaveFocus();
    await within(document.body).findByRole("tooltip", { name: "Refresh runs" }, { timeout: 4 * tooltipDelay });
  },
};
