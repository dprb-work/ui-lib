import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { ChartOutput } from "../chat/content/ChartOutput";
import { CodeBlock } from "../chat/content/CodeBlock";
import { inlineTableBlock } from "../test/table-region";
import catalogMeta, { Chart, Code, CodeCommandOutputUntitled, Table } from "./ContentBlock.stories";

// The portaled page-size listbox can mount after its trigger click under the gate's parallel browser workers.
const listboxWait = { timeout: 10_000 };

const CatalogChart = composeStory(Chart, catalogMeta);
const CatalogCode = composeStory(Code, catalogMeta);
const CatalogTable = composeStory(Table, catalogMeta);
const CatalogLog = composeStory(CodeCommandOutputUntitled, catalogMeta);

const meta = {
  title: "Components/ContentBlock/Rework contract",
  tags: ["!autodocs"],
  parameters: { layout: "padded" },
  globals: { theme: "light" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

type AccessibleNode = {
  nodeId: string;
  backendDOMNodeId?: number;
  ignored: boolean;
  childIds?: string[];
  role?: { value?: unknown };
  name?: { value?: unknown };
};

const desktop = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };
const edgeTolerance = 1;
const source = "alpha\nbeta\ngamma";
const manyPoints = Array.from({ length: 40 }, (_, index) => ({ label: `Service ${index + 1}`, value: index + 1 }));

async function viewport(size = desktop) {
  // Vitest browser APIs are unavailable in the ordinary Storybook runtime.
  const { page } = await import("@vitest/browser/context");
  await page.viewport(size.width, size.height);
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([size.width, size.height]));
}

async function settled(element: Element) {
  await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {})));
  // A resize observer can update a fitted drawing after the dialog animation.
  // ES2022 has no Promise.withResolvers; wait for layout without a fixed sleep.
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

async function expand(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" }));
  const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog");
  await settled(dialog);
  return dialog;
}

function rgba(color: string): number[] {
  // Let the browser resolve theme colors, including oklch, rather than parsing token syntax.
  const context = document.createElement("canvas").getContext("2d")!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  return Array.from(context.getImageData(0, 0, 1, 1).data);
}

function luminance(color: string) {
  const channels = rgba(color).slice(0, 3).map((value) => {
    const normalized = value / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(first: string, second: string) {
  const values = [luminance(first), luminance(second)].sort((left, right) => right - left);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function background(element: Element): string {
  for (let current: Element | null = element; current; current = current.parentElement) {
    const color = getComputedStyle(current).backgroundColor;
    if (rgba(color)[3] === 255) return color;
  }
  throw new Error("The code example needs an opaque theme background");
}

async function paintedNumbers(code: HTMLElement) {
  // DOMSnapshot reports the text Chromium actually lays out, including generated
  // counters and pseudo-elements. textContent deliberately cannot see those.
  const { cdp } = await import("@vitest/browser/context");
  const snapshot = await cdp().send("DOMSnapshot.captureSnapshot", { computedStyles: ["color"] });
  const bounds = code.getBoundingClientRect();
  const result: { text: string; color: string; top: number; left: number }[] = [];
  for (const doc of snapshot.documents) {
    if (snapshot.strings[doc.documentURL] !== document.URL) continue;
    for (let index = 0; index < doc.layout.text.length; index += 1) {
      const text = snapshot.strings[doc.layout.text[index]];
      const rect = doc.layout.bounds[index];
      if (!/^\d+$/.test(text) || rect[2] <= 0 || rect[3] <= 0) continue;
      const left = rect[0] - scrollX;
      const top = rect[1] - scrollY;
      if (left < bounds.left - edgeTolerance || left > bounds.right || top < bounds.top - edgeTolerance || top >= bounds.bottom) continue;
      result.push({ text, left, top, color: snapshot.strings[doc.layout.styles[index][0]] });
    }
  }
  return result.sort((first, second) => first.top - second.top || first.left - second.left);
}

async function expectNumberedCode(container: HTMLElement, expected: string, startLine = 1) {
  const code = container.querySelector<HTMLElement>("pre code");
  await expect(code, "the shipped code/log path renders semantic code").not.toBeNull();
  await expect(code!.textContent, "line numbers are not DOM text").toBe(expected);
  const numbers = await paintedNumbers(code!);
  await expect(numbers.map((number) => number.text), "CSS paints every line number without an opt-in").toEqual(
    expected.split("\n").map((_, index) => String(startLine + index)),
  );
  const ink = getComputedStyle(code!).color;
  const paper = background(code!);
  for (const number of numbers) {
    await expect(contrast(number.color, paper), "numbers have lower contrast than ordinary code").toBeLessThan(contrast(ink, paper));
  }
  const selection = container.ownerDocument.getSelection()!;
  const range = container.ownerDocument.createRange();
  range.selectNodeContents(code!);
  selection.removeAllRanges();
  selection.addRange(range);
  await expect(selection.toString(), "selecting source excludes generated numbers").toBe(expected);
  selection.removeAllRanges();
}

async function expectAccessibleSource(container: HTMLElement) {
  // CDP is available only in Vitest's browser runtime.
  const { cdp } = await import("@vitest/browser/context");
  const session = cdp();
  const code = container.querySelector("pre code")!;
  const ordinal = Array.from(document.querySelectorAll("pre code")).indexOf(code);
  const snapshot = await session.send("DOMSnapshot.captureSnapshot", { computedStyles: [] });
  const doc = snapshot.documents.find((entry) => snapshot.strings[entry.documentURL] === document.URL)!;
  const codeIndices = doc.nodes.nodeName!.flatMap((name, index) => snapshot.strings[name] === "CODE" ? [index] : []);
  const backendId = doc.nodes.backendNodeId![codeIndices[ordinal]];
  const { nodes }: { nodes: AccessibleNode[] } = await session.send("Accessibility.getFullAXTree", { frameId: snapshot.strings[doc.frameId] });
  const root = nodes.find((node) => node.backendDOMNodeId === backendId);
  await expect(root, "code is exposed to assistive technology").toBeDefined();
  const descendants = new Set([root!.nodeId]);
  let readable = "";
  for (const node of nodes) {
    if (!descendants.has(node.nodeId)) continue;
    for (const child of node.childIds ?? []) descendants.add(child);
    if (node.ignored || node.role?.value !== "StaticText") continue;
    const name = node.name?.value ?? "";
    if (typeof name !== "string") throw new TypeError("Expected a string name for static text");
    readable += `${name} `;
  }
  return readable.replace(/\s+/g, " ").trim();
}

async function expectCopied(container: HTMLElement, name: string, expected: string) {
  // Vitest browser APIs are unavailable in the ordinary Storybook runtime.
  const { cdp, page } = await import("@vitest/browser/context");
  const session = cdp();
  const { targetInfo } = await session.send("Target.getTargetInfo");
  await session.send("Browser.grantPermissions", {
    origin: location.origin,
    permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
    ...(targetInfo.browserContextId ? { browserContextId: targetInfo.browserContextId } : {}),
  });
  // Parallel headless tabs must each have a focused document for native clipboard access.
  await session.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  try {
    await page.elementLocator(within(container).getByRole("button", { name })).click();
    await expect(container.ownerDocument.hasFocus(), "native clipboard requires a focused document").toBe(true);
    await within(container).findByRole("button", { name: "Copied" });
    await expect(await navigator.clipboard.readText(), "copying source excludes line numbers").toBe(expected);
  } finally {
    await session.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  }
}

export const CodeNumbersDefaultAndOffset: Story = {
  render: () => <div><CodeBlock filename="default.txt" code={source} /><CodeBlock filename="offset.txt" code={source} startLine={41} /></div>,
  play: async ({ canvasElement }) => {
    await viewport();
    const regions = within(canvasElement).getAllByRole("region");
    const accessibility = await Promise.all(regions.map((region) => expectAccessibleSource(region)));
    await expect(accessibility, "default and shifted numbering stay out of the accessibility tree").toEqual(["alpha beta gamma", "alpha beta gamma"]);
    await expectNumberedCode(regions[0], source);
    await expectCopied(regions[0], "Copy code", source);
    await expectNumberedCode(regions[1], source, 41);
    await expectCopied(regions[1], "Copy code", source);
  },
};

export const CodeNumbersDark: Story = { ...CodeNumbersDefaultAndOffset, globals: { theme: "dark" } };

export const CatalogCodeNumbers: Story = {
  render: () => <CatalogCode />,
  play: async ({ canvasElement }) => {
    await viewport();
    const expected = Array.from({ length: 30 }, (_, index) => `Record ${index + 1}: a deliberately long line to exercise horizontal and vertical scrolling inside the content viewport.`).join("\n");
    await expectNumberedCode(canvasElement, expected);
    await expectCopied(canvasElement, "Copy records", expected);
    const dialog = await expand(canvasElement);
    await expectNumberedCode(dialog, expected);
  },
};

export const CatalogLogNumbers: Story = {
  render: () => <CatalogLog />,
  play: async ({ canvasElement }) => {
    await viewport(narrow);
    await expectNumberedCode(canvasElement, "ok");
    await expectCopied(canvasElement, "Copy output", "ok");
  },
};

export const CatalogChartKeepsHeight: Story = {
  render: () => <CatalogChart />,
  play: async ({ canvasElement }) => {
    await viewport();
    const region = within(canvasElement).getByRole("region");
    const original = region.getBoundingClientRect().height;
    await userEvent.click(within(region).getByRole("button", { name: "Show table" }));
    await expect(Math.abs(region.getBoundingClientRect().height - original), "inline data and chart retain the same block height").toBeLessThanOrEqual(edgeTolerance);
    await userEvent.click(within(region).getByRole("button", { name: "Show chart" }));
    await expect(Math.abs(region.getBoundingClientRect().height - original)).toBeLessThanOrEqual(edgeTolerance);
    const dialog = await expand(canvasElement);
    const expanded = dialog.getBoundingClientRect().height;
    await userEvent.click(within(dialog).getByRole("button", { name: "Show table" }));
    await expect(Math.abs(dialog.getBoundingClientRect().height - expanded), "fullscreen height also stays fixed").toBeLessThanOrEqual(edgeTolerance);
    await userEvent.click(within(dialog).getByRole("button", { name: "Show chart" }));
    await expect(Math.abs(dialog.getBoundingClientRect().height - expanded)).toBeLessThanOrEqual(edgeTolerance);
  },
};

export const CallerChartKeepsHeight: Story = {
  render: () => <div style={{ maxWidth: 768 }}><ChartOutput title="Latency by service" unit="ms" points={manyPoints} /></div>,
  play: async ({ canvasElement }) => {
    await viewport(narrow);
    const region = within(canvasElement).getByRole("region");
    const original = region.getBoundingClientRect().height;
    await userEvent.click(within(region).getByRole("button", { name: "Show table" }));
    await expect(Math.abs(region.getBoundingClientRect().height - original), "a long caller table does not enlarge the block").toBeLessThanOrEqual(edgeTolerance);
    await userEvent.click(within(region).getByRole("button", { name: "Show chart" }));
    await expect(Math.abs(region.getBoundingClientRect().height - original)).toBeLessThanOrEqual(edgeTolerance);
  },
};

export const FullscreenFooterGroups: Story = {
  render: () => <CatalogChart />,
  play: async ({ canvasElement }) => {
    await viewport();
    const dialog = await expand(canvasElement);
    const query = within(dialog);
    await expect(query.queryByRole("button", { name: "Click to zoom" })).not.toBeInTheDocument();
    const zoom = ["Zoom in", "Zoom out", "Reset view"].map((name) => query.getByRole("button", { name }));
    const normal = ["Show table", "Copy CSV", "Close"].map((name) => query.getByRole("button", { name }));
    const area = dialog.getBoundingClientRect();
    const midpoint = area.left + area.width / 2;
    for (const button of zoom) await expect(button.getBoundingClientRect().right, "zoom controls belong on the left").toBeLessThan(midpoint);
    for (const button of normal) await expect(button.getBoundingClientRect().left, "normal controls belong on the right").toBeGreaterThan(midpoint);
    for (const group of [zoom, normal]) {
      for (let index = 1; index < group.length; index += 1) {
        await expect(group[index].getBoundingClientRect().left).toBeGreaterThanOrEqual(group[index - 1].getBoundingClientRect().right);
      }
    }
  },
};

export const FullscreenZoomDirection: Story = {
  render: () => <CatalogChart />,
  play: async ({ canvasElement }) => {
    await viewport();
    const dialog = await expand(canvasElement);
    const query = within(dialog);
    const drawing = query.getByRole("img", { name: "Weekly runs chart" });
    const zoomIn = query.getByRole("button", { name: "Zoom in" });
    const zoomOut = query.getByRole("button", { name: "Zoom out" });
    const reset = query.getByRole("button", { name: "Reset view" });
    const fitted = drawing.getBoundingClientRect().width;
    if (zoomIn.getAttribute("aria-pressed") !== "true") await userEvent.click(zoomIn);
    await expect(zoomIn).toHaveAttribute("aria-pressed", "true");
    await expect(zoomOut).toHaveAttribute("aria-pressed", "false");
    await expect(Math.abs(drawing.getBoundingClientRect().width - fitted), "selecting a direction does not itself zoom").toBeLessThanOrEqual(edgeTolerance);
    await userEvent.click(drawing);
    await waitFor(() => expect(drawing.getBoundingClientRect().width).toBeGreaterThan(fitted + edgeTolerance));
    const enlarged = drawing.getBoundingClientRect().width;
    await userEvent.click(zoomOut);
    await expect(zoomOut).toHaveAttribute("aria-pressed", "true");
    await expect(zoomIn).toHaveAttribute("aria-pressed", "false");
    await expect(Math.abs(drawing.getBoundingClientRect().width - enlarged)).toBeLessThanOrEqual(edgeTolerance);
    await userEvent.click(drawing);
    await waitFor(() => expect(drawing.getBoundingClientRect().width).toBeLessThan(enlarged - edgeTolerance));
    // Select and use + again so Reset is exercised from a definitely changed view.
    await userEvent.click(zoomIn);
    await userEvent.click(drawing);
    await expect(reset).toBeEnabled();
    await userEvent.click(reset);
    await waitFor(() => expect(Math.abs(drawing.getBoundingClientRect().width - fitted)).toBeLessThanOrEqual(edgeTolerance));
    await expect(reset).toBeDisabled();
  },
};

export const StrongerTranslucentBackdrop: Story = {
  render: () => <CatalogChart />,
  play: async ({ canvasElement }) => {
    // GIVEN
    await viewport();

    // WHEN
    const dialog = await expand(canvasElement);
    // The document snapshot can still intercept hit testing after the dialog settles.
    await document.activeViewTransition?.finished;

    // THEN
    const overlay = document.elementFromPoint(2, 2)!;
    await expect(dialog.contains(overlay), "sample outside the desktop dialog").toBe(false);
    const style = getComputedStyle(overlay);
    // Read CSS alpha directly: 8-bit canvas sampling rounds 0.5 up to 128/255.
    const color = style.backgroundColor;
    const alphaMatch = color.match(/\/\s*([\d.]+)(%)?\s*\)$/)
      ?? (color.startsWith("rgba(") ? color.match(/,\s*([\d.]+)\s*\)$/) : null);
    const colorAlpha = alphaMatch ? Number(alphaMatch[1]) / (alphaMatch[2] ? 100 : 1) : 1;
    const alpha = colorAlpha * Number(style.opacity);
    // D-20261124-035 supersedes the original opaque-backdrop instruction.
    await expect(alpha, "backdrop is stronger than the original half-opacity").toBeGreaterThan(0.5);
    await expect(alpha, "backdrop remains translucent, not solid").toBeLessThan(1);
  },
};

function textBox(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

async function expectTableScrollLayout(container: HTMLElement) {
  if (container.getAttribute("role") === "dialog") {
    await userEvent.click(within(container).getByRole("combobox", { name: "Rows per page" }));
    await userEvent.click(await within(document.body).findByRole("option", { name: "50" }, listboxWait));
  }
  const headers = within(container).getAllByRole("columnheader");
  for (const header of headers) {
    const cell = header.getBoundingClientRect();
    const style = getComputedStyle(header);
    const text = textBox(header);
    const contentCenter = (cell.left + parseFloat(style.paddingLeft) + cell.right - parseFloat(style.paddingRight)) / 2;
    await expect(Math.abs((text.left + text.right) / 2 - contentCenter), "column headers are centered in their padded content area").toBeLessThanOrEqual(edgeTolerance);
  }
  const scrollers = Array.from(container.querySelectorAll<HTMLElement>("*")).filter((element) => {
    const style = getComputedStyle(element);
    return /auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + edgeTolerance;
  });
  await expect(scrollers.length, "the long table has a vertical scrollbar").toBeGreaterThan(0);
  const headerBottom = Math.max(...headers.map((header) => header.getBoundingClientRect().bottom));
  for (const scroller of scrollers) {
    const rect = scroller.getBoundingClientRect();
    await expect(rect.top, "vertical scrollbar begins below the header").toBeGreaterThanOrEqual(headerBottom - edgeTolerance);
    const originalHeader = headers.map((header) => header.getBoundingClientRect().top);
    // Testing Library events do not invoke native scrolling; use the browser provider.
    const { userEvent: browserUserEvent } = await import("@vitest/browser/context");
    scroller.focus();
    await browserUserEvent.keyboard("{End}");
    await waitFor(() => expect(scroller.scrollTop, "the table body can actually scroll").toBeGreaterThan(0));
    for (const [index, header] of headers.entries()) {
      await expect(Math.abs(header.getBoundingClientRect().top - originalHeader[index])).toBeLessThanOrEqual(edgeTolerance);
    }
    const cells = within(scroller).getAllByRole("cell");
    const rightmostText = Math.max(...cells.map((cell) => textBox(cell).right));
    if (scroller.scrollWidth <= scroller.clientWidth + edgeTolerance) {
      const lastCells = within(scroller).getAllByRole("row").map((row) => within(row).getAllByRole("cell").at(-1)!);
      await expect(lastCells.every((cell) => parseFloat(getComputedStyle(cell).paddingRight) > 0), "the last column, not an empty body strip, reserves text clearance").toBe(true);
      await expect(rightmostText, "cell text stops inside the body scrollport").toBeLessThanOrEqual(rect.left + scroller.clientLeft + scroller.clientWidth + edgeTolerance);
    }
  }
}

export const CatalogTableScrollLayout: Story = {
  render: () => <CatalogTable />,
  play: async ({ canvasElement }) => {
    await viewport(narrow);
    const region = inlineTableBlock(canvasElement, "Test runs");
    await expectTableScrollLayout(region);
    const scroller = Array.from(region.querySelectorAll<HTMLElement>("*")).find((element) => {
      return /auto|scroll/.test(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth + edgeTolerance;
    });
    await expect(scroller, "the narrow table can scroll sideways").toBeDefined();
    const { userEvent: browserUserEvent } = await import("@vitest/browser/context");
    scroller!.focus();
    await browserUserEvent.keyboard("{ArrowRight>8/}");
    await waitFor(() => expect(scroller!.scrollLeft, "native horizontal input scrolls the table").toBeGreaterThan(0));
    const headers = within(region).getAllByRole("columnheader");
    const cells = within(scroller!).getAllByRole("row").find((row) => within(row).queryAllByRole("cell").length > 0)!;
    await waitFor(async () => {
      for (const [index, cell] of within(cells).getAllByRole("cell").entries()) {
        await expect(Math.abs(cell.getBoundingClientRect().left - headers[index].getBoundingClientRect().left), "each header follows its horizontally scrolled column").toBeLessThanOrEqual(edgeTolerance);
      }
    });
    const dialog = await expand(canvasElement);
    await expectTableScrollLayout(dialog);
  },
};

export const CatalogTableScrollLayoutDark: Story = { ...CatalogTableScrollLayout, globals: { theme: "dark" } };

export const CallerTableScrollLayout: Story = {
  render: () => <div style={{ maxWidth: 768 }}><ChartOutput title="Latency by service" unit="ms" points={manyPoints} /></div>,
  play: async ({ canvasElement }) => {
    await viewport();
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Show table" }));
    await expectTableScrollLayout(inlineTableBlock(canvasElement, "Latency by service"));
    const dialog = await expand(canvasElement);
    await expectTableScrollLayout(dialog);
  },
};
