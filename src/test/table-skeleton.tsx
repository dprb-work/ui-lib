import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, waitFor, within } from "storybook/test";

import { DataTable } from "../data-table";

// The loaded table the pipeline-runs placeholder stands in for; DataTable adds the ID column itself.
const loadedCaption = "Pipeline runs";
const loadedHeaders = ["Run", "Branch", "Status", "Duration"];
const shownHeaders = ["ID", ...loadedHeaders];
const widths = [390, 1440] as const;
const themes = ["light", "dark"] as const;
const viewportHeight = 900;
// Sub-pixel layout rounds differently between a placeholder bar and a text line.
const rowTolerancePx = 0.5;
const columnTolerancePx = 1;
const channelTolerance = 2;
// The loaded body this card must not change: 14px/20px text in 6px/12px padding, 1px column dividers.
const loadedRowHeightPx = 32;
const loadedPadding = ["6px", "12px", "6px", "12px"];

type TableShape = { header: HTMLTableRowElement; rows: HTMLTableRowElement[] };
type Box = { left: number; top: number };

function loadedRows(count: number) {
  return Array.from({ length: count }, (_, index) => [`#${1840 + index}`, "main", "Passed", "4m 12s"]);
}

function tableShape(container: HTMLElement): TableShape {
  const tables = container.querySelectorAll("table");
  if (tables.length !== 1) throw new Error(`Expected one table in ${container.className || container.localName}, found ${tables.length}`);
  const header = tables[0].querySelector<HTMLTableRowElement>("thead tr");
  if (!header) throw new Error("The table has no header row");
  return { header, rows: Array.from(tables[0].querySelectorAll<HTMLTableRowElement>("tbody tr")) };
}

async function colorBytes(color: string): Promise<number[]> {
  await expect(CSS.supports("color", color), `Expected a valid color: ${color}`).toBe(true);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas context");
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  return Array.from(context.getImageData(0, 0, 1, 1).data);
}

// The color a cell shows: its own and every ancestor's background composited over an opaque white canvas.
async function paintedBackground(element: Element): Promise<number[]> {
  const layers: Element[] = [];
  for (let current: Element | null = element; current; current = current.parentElement) layers.unshift(current);
  let painted = [255, 255, 255];
  for (const layer of layers) {
    const [red, green, blue, alpha] = await colorBytes(getComputedStyle(layer).backgroundColor);
    const weight = alpha / 255;
    painted = [red, green, blue].map((channel, index) => channel * weight + painted[index] * (1 - weight));
  }
  return painted;
}

async function expectSameColor(actual: number[], expected: number[], message: string) {
  for (const [index, channel] of actual.entries()) {
    await expect(Math.abs(channel - expected[index]), `${message} (channel ${index})`).toBeLessThanOrEqual(channelTolerance);
  }
}

// Only the label's text counts: the loaded header also holds a sort arrow and a full-cell sort button.
function textCenterOffset(cell: HTMLElement): number {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const text: DOMRect[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(node);
    text.push(...Array.from(range.getClientRects()).filter((rect) => rect.width > 0));
  }
  if (!text.length) throw new Error(`The header cell "${cell.textContent}" shows no text`);
  const box = cell.getBoundingClientRect();
  const left = Math.min(...text.map((rect) => rect.left));
  const right = Math.max(...text.map((rect) => rect.right));
  return (left + right) / 2 - (box.left + box.width / 2);
}

function borders(cell: HTMLElement) {
  const style = getComputedStyle(cell);
  return ["top", "right", "bottom", "left"].map((side) => [
    style.getPropertyValue(`border-${side}-width`),
    style.getPropertyValue(`border-${side}-style`),
    style.getPropertyValue(`border-${side}-color`),
  ]);
}

function padding(cell: HTMLElement) {
  const style = getComputedStyle(cell);
  return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft];
}

async function expectRowsAlign(name: string, skeletonRow: HTMLTableRowElement, loadedRow: HTMLTableRowElement, skeletonOrigin: Box, loadedOrigin: Box) {
  const skeleton = skeletonRow.getBoundingClientRect();
  const loaded = loadedRow.getBoundingClientRect();
  await expect(Math.abs(skeleton.top - skeletonOrigin.top - (loaded.top - loadedOrigin.top)), `${name} top`).toBeLessThanOrEqual(rowTolerancePx);
  await expect(Math.abs(skeleton.height - loaded.height), `${name} height`).toBeLessThanOrEqual(rowTolerancePx);
  await expect(skeletonRow.cells.length, `${name} column count`).toBe(loadedRow.cells.length);
  for (const [column, cell] of Array.from(skeletonRow.cells).entries()) {
    const reference = loadedRow.cells[column];
    const box = cell.getBoundingClientRect();
    const referenceBox = reference.getBoundingClientRect();
    await expect(Math.abs(box.left - skeletonOrigin.left - (referenceBox.left - loadedOrigin.left)), `${name} column ${column} left`).toBeLessThanOrEqual(columnTolerancePx);
    await expect(Math.abs(box.width - referenceBox.width), `${name} column ${column} width`).toBeLessThanOrEqual(columnTolerancePx);
    await expect(borders(cell), `${name} column ${column} borders and dividers`).toEqual(borders(reference));
    await expectSameColor(await paintedBackground(cell), await paintedBackground(reference), `${name} column ${column} background`);
  }
}

// The placeholder in a "Loading pipeline runs" region must be the loaded DataTable's body without its text: the swap
// from skeleton to rows moves no row, column, divider or fill, at phone and desktop widths in both themes.
export async function expectTableSkeletonMatchesDataTable({ canvasElement }: { canvasElement: HTMLElement }) {
  // Vitest's browser context is unavailable in the ordinary Storybook runtime.
  const { page } = await import("@vitest/browser/context");
  const document = canvasElement.ownerDocument;
  const root = document.documentElement;
  const previousStyle = root.style.cssText;
  const previousTheme = root.getAttribute("data-theme");
  const previousDark = root.classList.contains("dark");
  // GIVEN the skeleton region after its delay, and the loaded DataTable as that region's content in an identical box
  const status = await within(canvasElement).findByText("Loading pipeline runs");
  const region = status.parentElement;
  if (!region) throw new Error("The loading status has no region");
  await waitFor(() => expect(region.querySelector("table"), "the placeholder table renders").not.toBeNull());
  const rowCount = tableShape(region).rows.length;
  await expect(rowCount, "the placeholder shows body rows").toBeGreaterThan(0);
  const host = document.createElement("div");
  host.className = region.className;
  region.after(host);
  const reactRoot = createRoot(host);
  try {
    flushSync(() => reactRoot.render(<DataTable caption={loadedCaption} headers={loadedHeaders} rows={loadedRows(rowCount)} />));
    for (const width of widths) {
      await page.viewport(width, viewportHeight);
      for (const theme of themes) {
        // WHEN the page shows that width and theme
        root.classList.remove("dark");
        root.setAttribute("data-theme", theme);
        await document.fonts.ready;
        // A previous story can leave the pointer over either table after the viewport changes.
        await page.elementLocator(root).hover({ position: { x: 0, y: 0 }, force: true });
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        // Wait for color transitions, not the skeleton's continuous placeholder animation.
        await Promise.all([...region.getAnimations({ subtree: true }), ...host.getAnimations({ subtree: true })]
          .filter((animation) => animation instanceof CSSTransition)
          .map((animation) => animation.finished));
        const scene = `${width}px ${theme}`;
        const skeleton = tableShape(region);
        const loaded = tableShape(host);
        const skeletonOrigin = region.getBoundingClientRect();
        const loadedOrigin = host.getBoundingClientRect();
        await expect(Math.abs(skeletonOrigin.width - loadedOrigin.width), `${scene}: both regions share one box`).toBeLessThanOrEqual(rowTolerancePx);

        // THEN the loaded body keeps its own geometry
        const loadedCell = loaded.rows[0].cells[1];
        await expect(loaded.rows[0].getBoundingClientRect().height, `${scene}: loaded row height`).toBeCloseTo(loadedRowHeightPx, 1);
        await expect(padding(loadedCell), `${scene}: loaded cell padding`).toEqual(loadedPadding);
        await expect(getComputedStyle(loadedCell).borderLeftWidth, `${scene}: loaded divider`).toBe("1px");

        // THEN the placeholder header reads and sits like the loaded header
        await expect(Array.from(skeleton.header.cells, (cell) => cell.textContent.trim()), `${scene}: header labels`).toEqual(shownHeaders);
        await expectRowsAlign(`${scene}: header`, skeleton.header, loaded.header, skeletonOrigin, loadedOrigin);
        for (const [column, cell] of Array.from(skeleton.header.cells).entries()) {
          const reference = loaded.header.cells[column];
          await expect(Math.abs(textCenterOffset(cell) - textCenterOffset(reference)), `${scene}: header ${column} label position`).toBeLessThanOrEqual(columnTolerancePx);
          await expect(getComputedStyle(cell).fontWeight, `${scene}: header ${column} weight`).toBe(getComputedStyle(reference).fontWeight);
          await expect(getComputedStyle(cell).fontSize, `${scene}: header ${column} size`).toBe(getComputedStyle(reference).fontSize);
          await expectSameColor(await colorBytes(getComputedStyle(cell).color), await colorBytes(getComputedStyle(reference).color), `${scene}: header ${column} ink`);
        }

        // THEN every placeholder row has the loaded row's height, columns, padding, dividers and zebra fill; the ID
        // column already knows its row ordinal, so it shows the loaded number, and every data cell shows a placeholder bar
        for (const [index, row] of skeleton.rows.entries()) {
          await expectRowsAlign(`${scene}: row ${index + 1}`, row, loaded.rows[index], skeletonOrigin, loadedOrigin);
          await expect(row.cells[0].textContent.trim(), `${scene}: row ${index + 1} ID`).toBe(loaded.rows[index].cells[0].textContent.trim());
          for (const [column, cell] of Array.from(row.cells).entries()) {
            if (column > 0) await expect(cell.querySelector("[data-ui-skeleton]"), `${scene}: row ${index + 1} column ${column} shows a placeholder bar`).not.toBeNull();
            await expect(padding(cell), `${scene}: row ${index + 1} column ${column} padding`).toEqual(padding(loaded.rows[index].cells[column]));
          }
        }
      }
    }
  } finally {
    reactRoot.unmount();
    host.remove();
    root.style.cssText = previousStyle;
    if (previousTheme === null) root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", previousTheme);
    root.classList.toggle("dark", previousDark);
  }
}
