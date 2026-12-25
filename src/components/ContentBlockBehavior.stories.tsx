import type { Meta, StoryObj } from "@storybook/react-vite";
import { Pin } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { DataTable } from "../data-table";
import { openTableFilter } from "../test/table-region";
import { ContentBlock } from "./ContentBlock";

const meta = {
  title: "Components/ContentBlock/Behavior",
  tags: ["!autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Box = { left: number; top: number; width: number; height: number };
type Point = { x: number; y: number };

const desktop = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };
// The contract's tolerances, in CSS pixels.
const layoutTolerance = 1;
const anchorTolerance = 2;
// Upper bound for frames spent waiting on zoom or dialog transitions to come to rest.
const maxSettleFrames = 120;
const stableFrames = 3;
// Generous bound on wheel notches; the contract fixes the zoom limits, not the step size.
const maxZoomNotches = 64;
// One wheel notch in pixel delta mode; negative is wheel up.
const wheelNotch = 100;

function SitePlan({ reading, size = { width: 640, height: 360 } }: { reading?: number; size?: typeof desktop }) {
  return (
    <svg role="img" aria-label="Site plan drawing" viewBox="0 0 640 360" {...size} style={{ display: "block" }}>
      <rect x="8" y="8" width="624" height="344" fill="none" stroke="currentColor" strokeWidth="4" />
      <rect x="40" y="40" width="240" height="160" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="360" y="120" width="240" height="200" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="160" cy="280" r="40" fill="none" stroke="currentColor" strokeWidth="2" />
      {reading !== undefined && <text x="380" y="80" fill="currentColor" fontSize="24">Reading {reading}</text>}
    </svg>
  );
}

function SitePlanBlock({ expansion = "zoom" }: { expansion?: "scroll" | "zoom" }) {
  return (
    <ContentBlock
      label="Site plan"
      title="Site plan"
      style={{ width: 720 }}
      expansion={expansion}
      actions={[
        { kind: "button", label: "Pin", icon: <Pin />, onSelect: () => {} },
        { kind: "copy", label: "Copy source", text: "site-plan.svg" },
      ]}
    >
      <SitePlan />
    </ContentBlock>
  );
}

function LiveSitePlanBlock() {
  const [reading, setReading] = useState(1);
  return (
    <ContentBlock label="Site plan" title="Site plan" style={{ width: 720 }} expansion="zoom">
      <div>
        <SitePlan reading={reading} />
        <button type="button" onClick={() => setReading((value) => value + 1)}>Next reading</button>
      </div>
    </ContentBlock>
  );
}

function box(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

async function expectBox(actual: Box, expected: Box, tolerance: number) {
  await expect(Math.abs(actual.left - expected.left)).toBeLessThanOrEqual(tolerance);
  await expect(Math.abs(actual.top - expected.top)).toBeLessThanOrEqual(tolerance);
  await expect(Math.abs(actual.width - expected.width)).toBeLessThanOrEqual(tolerance);
  await expect(Math.abs(actual.height - expected.height)).toBeLessThanOrEqual(tolerance);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function settledBox(element: Element): Promise<Box> {
  // Zoom and dialog transitions may animate; read the rectangle once it holds still for a few frames.
  let previous = box(element);
  let still = 0;
  for (let frame = 0; frame < maxSettleFrames && still < stableFrames; frame += 1) {
    await nextFrame();
    const current = box(element);
    const moved = Math.abs(current.left - previous.left) + Math.abs(current.top - previous.top)
      + Math.abs(current.width - previous.width) + Math.abs(current.height - previous.height);
    still = moved < 0.01 ? still + 1 : 0;
    previous = current;
  }
  return previous;
}

async function showViewport({ width, height }: { width: number; height: number }) {
  // Browser APIs exist only in Vitest's browser runner, not Storybook's ordinary story runtime.
  const { page, userEvent: browserUser } = await import("@vitest/browser/context");
  await page.viewport(width, height);
  await waitFor(() => expect([window.innerWidth, window.innerHeight]).toEqual([width, height]));
  return browserUser;
}

function pagePoint({ x, y }: Point): Point {
  // CDP input uses top-level page coordinates; the story runs in a possibly scaled iframe.
  let point = { x, y };
  let frameWindow: Window = window;
  while (frameWindow.frameElement) {
    const frame = frameWindow.frameElement as HTMLElement;
    const rect = frame.getBoundingClientRect();
    const scale = rect.width / frame.offsetWidth;
    point = { x: rect.left + (frame.clientLeft + point.x) * scale, y: rect.top + (frame.clientTop + point.y) * scale };
    frameWindow = frameWindow.parent;
  }
  return point;
}

async function mouse(type: "mouseMoved" | "mousePressed" | "mouseReleased" | "mouseWheel", at: Point, details: { button?: "left" | "none"; buttons?: number; clickCount?: number; deltaY?: number } = {}) {
  // Trusted input through CDP exists only in Vitest's browser runner, not Storybook's ordinary story runtime.
  const { cdp } = await import("@vitest/browser/context");
  const { x, y } = pagePoint(at);
  await cdp().send("Input.dispatchMouseEvent", { type, x, y, deltaX: 0, deltaY: 0, ...details });
}

async function captureEvent<Type extends "wheel" | "pointerdown">(type: Type, act: () => Promise<void>): Promise<WindowEventMap[Type]> {
  // Observe the trusted event after every listener ran, to read its target and defaultPrevented.
  const seen: WindowEventMap[Type][] = [];
  const record = (event: WindowEventMap[Type]) => seen.push(event);
  window.addEventListener(type, record, { capture: true, passive: true });
  try {
    await act();
    await waitFor(() => expect(seen.length).toBeGreaterThan(0));
  } finally {
    window.removeEventListener(type, record, { capture: true });
  }
  return seen[0];
}

async function wheelAt(at: Point, deltaY: number): Promise<WheelEvent> {
  return captureEvent("wheel", async () => {
    await mouse("mouseMoved", at);
    await mouse("mouseWheel", at, { deltaY });
  });
}

async function dragBy(from: Point, dx: number, dy: number): Promise<PointerEvent> {
  const steps = 6;
  const pressed = await captureEvent("pointerdown", async () => {
    await mouse("mouseMoved", from);
    await mouse("mousePressed", from, { button: "left", buttons: 1, clickCount: 1 });
  });
  for (let step = 1; step <= steps; step += 1) {
    await mouse("mouseMoved", { x: from.x + (dx * step) / steps, y: from.y + (dy * step) / steps }, { button: "left", buttons: 1 });
  }
  await mouse("mouseReleased", { x: from.x + dx, y: from.y + dy }, { button: "left", buttons: 0, clickCount: 1 });
  return pressed;
}

function pointIn(area: Box, fractionX: number, fractionY: number): Point {
  return { x: area.left + area.width * fractionX, y: area.top + area.height * fractionY };
}

async function expectAnchored(before: Box, after: Box, pointer: Point) {
  // The content point that was under the pointer must still be under it.
  const anchor = pointIn(after, (pointer.x - before.left) / before.width, (pointer.y - before.top) / before.height);
  await expect(Math.abs(anchor.x - pointer.x)).toBeLessThanOrEqual(anchorTolerance);
  await expect(Math.abs(anchor.y - pointer.y)).toBeLessThanOrEqual(anchorTolerance);
}

async function expandSitePlan(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Expand" }));
  const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Site plan" });
  // The dialog can be laid out while the snapshot still intercepts trusted input.
  await document.activeViewTransition?.finished;
  const drawing = within(dialog).getByRole("img", { name: "Site plan drawing" });
  return { dialog, drawing, fitted: await settledBox(drawing) };
}

async function expectControlsBelow(container: HTMLElement, content: Box) {
  const controls = within(container).getAllByRole("button");
  for (const control of controls) {
    await expect(box(control).top, `${control.getAttribute("aria-label") ?? control.textContent} lies below the content`).toBeGreaterThanOrEqual(content.top + content.height - 0.5);
  }
  return controls;
}

export const ControlsBelowContent: Story = {
  render: () => <SitePlanBlock />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const region = within(canvasElement).getByRole("region", { name: "Site plan" });
    const inline = await settledBox(within(region).getByRole("img", { name: "Site plan drawing" }));
    await expectControlsBelow(region, inline);
    for (const name of ["Pin", "Copy source", "Expand"]) {
      await expect(within(region).getByRole("button", { name })).toBeVisible();
    }

    const { dialog, fitted } = await expandSitePlan(canvasElement);
    await expectControlsBelow(dialog, fitted);
    for (const name of ["Pin", "Copy source", "Zoom in", "Zoom out", "Reset view", "Close"]) {
      await expect(within(dialog).getByRole("button", { name })).toBeVisible();
    }
  },
};

export const InlineHeightFollowsContentUpToEightyPercent: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <ContentBlock label="Long log" title="Long log" expansion="scroll">
        <div style={{ height: 3000 }}>Long log output</div>
      </ContentBlock>
      <ContentBlock label="Short log" title="Short log" expansion="scroll">
        <div style={{ height: 120 }}>Short log output</div>
      </ContentBlock>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const cap = window.innerHeight * 0.8;
    const long = box(within(canvasElement).getByRole("region", { name: "Long log" }));
    const short = box(within(canvasElement).getByRole("region", { name: "Short log" }));
    await expect(long.height).toBeLessThanOrEqual(cap + layoutTolerance);
    await expect(short.height).toBeLessThan(long.height);
    await expect(short.height).toBeLessThan(cap / 2);
  },
};

// Both dimensions exceed the desktop cap as well as the entire phone window.
function OversizedSitePlan() {
  return (
    <ContentBlock label="Site plan" title="Site plan" expansion="scroll">
      <SitePlan size={desktop} />
    </ContentBlock>
  );
}

export const DesktopDialogIsNinetyPercent: Story = {
  render: OversizedSitePlan,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { dialog } = await expandSitePlan(canvasElement);
    await waitFor(() => {
      const { left, top, width, height } = box(dialog);
      return expectBox(
        { left, top, width, height },
        { left: window.innerWidth * 0.05, top: window.innerHeight * 0.05, width: window.innerWidth * 0.9, height: window.innerHeight * 0.9 },
        layoutTolerance,
      );
    });
  },
};

export const NarrowDialogCoversViewport: Story = {
  render: OversizedSitePlan,
  play: async ({ canvasElement }) => {
    await showViewport(narrow);
    const { dialog } = await expandSitePlan(canvasElement);
    await waitFor(() => expectBox(box(dialog), { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, layoutTolerance));
  },
};

export const WheelZoomsAroundPointer: Story = {
  render: () => <SitePlanBlock />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { drawing, fitted } = await expandSitePlan(canvasElement);

    const zoomInAt = pointIn(fitted, 0.3, 0.4);
    const up = await wheelAt(zoomInAt, -wheelNotch);
    await expect(drawing.contains(up.target as Node), "the wheel lands on the content").toBe(true);
    await expect(up.defaultPrevented).toBe(true);
    await waitFor(() => expect(box(drawing).width).toBeGreaterThan(fitted.width + layoutTolerance));
    const zoomed = await settledBox(drawing);
    await expectAnchored(fitted, zoomed, zoomInAt);

    const zoomOutAt = pointIn(fitted, 0.7, 0.6);
    const down = await wheelAt(zoomOutAt, wheelNotch);
    await expect(drawing.contains(down.target as Node), "the wheel lands on the content").toBe(true);
    await expect(down.defaultPrevented).toBe(true);
    await waitFor(() => expect(box(drawing).width).toBeLessThan(zoomed.width - layoutTolerance));
    await expectAnchored(zoomed, await settledBox(drawing), zoomOutAt);
  },
};

export const InlineWheelDoesNotZoom: Story = {
  render: () => <SitePlanBlock />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const drawing = within(canvasElement).getByRole("img", { name: "Site plan drawing" });
    const before = await settledBox(drawing);

    const wheel = await wheelAt(pointIn(before, 0.5, 0.5), -wheelNotch);
    await expect(drawing.contains(wheel.target as Node), "the wheel lands on the content").toBe(true);
    await expect(wheel.defaultPrevented).toBe(false);
    const after = await settledBox(drawing);
    await expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(layoutTolerance);
    await expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(layoutTolerance);
    await expect(within(canvasElement).queryByRole("button", { name: "Zoom in" })).not.toBeInTheDocument();
  },
};

export const ZeroKeyResetsToFittedView: Story = {
  render: () => <SitePlanBlock />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { dialog, drawing, fitted } = await expandSitePlan(canvasElement);

    await userEvent.keyboard("+");
    await userEvent.keyboard("+");
    await waitFor(() => expect(box(drawing).width).toBeGreaterThan(fitted.width + layoutTolerance));
    await userEvent.keyboard("0");
    await waitFor(() => expectBox(box(drawing), fitted, layoutTolerance));
    await expect(within(dialog).getByRole("button", { name: "Reset view" })).toBeDisabled();
  },
};

export const DragPansZoomedContent: Story = {
  render: () => <SitePlanBlock />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { drawing, fitted } = await expandSitePlan(canvasElement);
    for (let notch = 0; notch < maxZoomNotches && box(drawing).width < fitted.width * 4; notch += 1) {
      await wheelAt(pointIn(fitted, 0.5, 0.5), -wheelNotch);
      await nextFrame();
    }
    const before = await settledBox(drawing);

    const drag = { x: -80, y: -60 };
    const pressed = await dragBy(pointIn(fitted, 0.5, 0.5), drag.x, drag.y);
    await expect(drawing.contains(pressed.target as Node), "the drag starts on the content").toBe(true);
    const after = await settledBox(drawing);
    await expect(after.left - before.left).toBeLessThanOrEqual(drag.x / 2);
    await expect(after.top - before.top).toBeLessThanOrEqual(drag.y / 2);
    await expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(layoutTolerance);
    await expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(layoutTolerance);
  },
};

export const RerenderKeepsZoom: Story = {
  render: () => <LiveSitePlanBlock />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const { dialog, drawing, fitted } = await expandSitePlan(canvasElement);
    await wheelAt(pointIn(fitted, 0.3, 0.4), -wheelNotch);
    await waitFor(() => expect(box(drawing).width).toBeGreaterThan(fitted.width + layoutTolerance));
    const zoomed = await settledBox(drawing);

    // A programmatic click only triggers the re-render; it is not a pointer gesture on the content.
    within(dialog).getByRole("button", { name: "Next reading" }).click();
    await within(dialog).findByText("Reading 2");
    const updated = within(dialog).getByRole("img", { name: "Site plan drawing" });
    await expectBox(await settledBox(updated), zoomed, layoutTolerance);
  },
};

const tableRows = Array.from({ length: 40 }, (_, index) => [`Service ${index + 1}`, "Ready", "East"]);

function Services({ interactive }: { interactive?: boolean }) {
  return <DataTable caption="Services" headers={["Name", "State", "Region"]} rows={tableRows} interactive={interactive} />;
}

async function expectTransfer(table: HTMLElement, before: Box[], direction: "left" | "right") {
  const headers = within(table).getAllByRole("columnheader").map(box);
  const delta = headers[1].width - before[1].width;
  await expect(direction === "right" ? delta : -delta, "the shared edge moves in the requested direction").toBeGreaterThan(layoutTolerance);
  const cells = within(table).getAllByRole<HTMLTableRowElement>("row")[1].cells;
  for (const [index, header] of headers.entries()) {
    const change = [0, delta, -delta, 0][index];
    await expect(Math.abs(header.width - before[index].width - change), "only Name and State trade width").toBeLessThanOrEqual(layoutTolerance);
    const cell = box(cells[index]);
    await expect(Math.abs(cell.left - header.left)).toBeLessThanOrEqual(layoutTolerance);
    await expect(Math.abs(cell.width - header.width)).toBeLessThanOrEqual(layoutTolerance);
  }
}

export const DesktopTableControls: Story = {
  render: () => <Services />,
  play: async ({ canvasElement }) => {
    await showViewport(desktop);
    const canvas = within(canvasElement);
    const caption = canvasElement.querySelector<HTMLElement>("[data-content-block-caption]");
    await expect(caption).toHaveTextContent(/Services\s*·\s*40 rows/);
    // Every row scrolls in the body (D-20261225-043), so the caption holds only the filter and expansion.
    await expect(canvas.queryByRole("combobox"), "no rows-per-page choice").not.toBeInTheDocument();
    const controls = [
      canvas.getByRole("button", { name: /search|filter/i }),
      canvas.getByRole("button", { name: "Expand" }),
    ];
    let right = canvas.getByText("40 rows", { selector: "[data-content-block-caption] *" }).getBoundingClientRect().right;
    for (const control of controls) {
      await expect(caption).toContainElement(control);
      const rect = control.getBoundingClientRect();
      await expect(rect.left).toBeGreaterThanOrEqual(right - layoutTolerance);
      right = rect.right;
    }
  },
};

export const NarrowTableOnDesktop: Story = {
  render: () => <div style={{ width: narrow.width }}><Services /></div>,
  play: async ({ canvasElement }) => {
    // GIVEN a phone-sized table in a desktop layout
    const canvas = within(canvasElement);
    // WHEN
    await showViewport(desktop);
    // THEN the count, filter and expansion all fit inside the table's width
    const block = canvasElement.querySelector<HTMLElement>("[data-content-block]")!.getBoundingClientRect();
    await expect(canvas.getByText("40 rows")).toBeVisible();
    for (const control of [canvas.getByRole("button", { name: /search|filter/i }), canvas.getByRole("button", { name: "Expand" })]) {
      await expect(control).toBeVisible();
      await expect(control.getBoundingClientRect().right, `${control.getAttribute("aria-label")} fits`).toBeLessThanOrEqual(block.right + layoutTolerance);
    }
  },
};

async function searchPaint(button: HTMLElement) {
  await Promise.all(button.getAnimations({ subtree: true }).map((animation) => animation.finished));
  return [button, ...button.querySelectorAll("*")].map((element) =>
    [null, "::before", "::after"].map((pseudo) => {
      const style = getComputedStyle(element, pseudo);
      return [style.color, style.backgroundColor, style.boxShadow, style.outline,
        style.borderColor, style.borderWidth, style.borderStyle, style.content];
    }),
  );
}

export const TableSearchOverlay: Story = {
  render: () => <Services />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const user = await showViewport(desktop);
    const canvas = within(canvasElement);
    const search = canvas.getByRole("button", { name: "Filter rows" });
    const park = canvas.getByRole("button", { name: "Expand" });
    await user.hover(park);
    const idle = await searchPaint(search);

    // WHEN
    const input = await openTableFilter(canvasElement);
    await user.keyboard("Service 40");
    const field = input.getBoundingClientRect();
    const inside = Array.from(canvasElement.querySelectorAll("svg,button")).some((control) => {
      // Covered controls can keep their layout box without painting.
      if (!control.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
      const rect = control.getBoundingClientRect();
      return rect.width > 0 && rect.left >= field.left && rect.right <= field.right && rect.top >= field.top && rect.bottom <= field.bottom;
    });
    await expect(inside, "no magnifier or clear action inside the field").toBe(false);
    await user.hover(park);
    await user.keyboard("{Escape}");

    // THEN
    await expect(search).toHaveFocus();
    await expect(search.matches(":focus-visible")).toBe(true);
    const focused = await searchPaint(search);
    await user.tab();
    const filtered = await searchPaint(search);
    await expect(filtered, "an applied filter remains visible without focus").not.toEqual(idle);
    await expect(focused, "keyboard focus adds a separate cue").not.toEqual(filtered);
  },
};

export const ResizeTableBoundary: Story = {
  render: () => <Services />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const browserUser = await showViewport(desktop);
    const table = within(canvasElement).getByRole("table", { name: "Services" });
    const headers = within(table).getAllByRole("columnheader");
    const handles = within(table).getAllByRole("separator");
    await expect(handles).toHaveLength(headers.length - 1);
    const boundary = handles[1];
    await expect(boundary).toHaveAccessibleName();
    const before = headers.map(box);

    // WHEN
    const dragDistance = 36;
    const pressed = await dragBy(pointIn(box(boundary), 0.5, 0.5), dragDistance, 0);

    // THEN
    await expect(boundary.contains(pressed.target as Node), "the drag starts on the column boundary").toBe(true);
    await waitFor(() => expectTransfer(table, before, "right"));
    await expect(headers[0]).toHaveAttribute("aria-sort", "ascending");
    const resized = headers.map(box);
    boundary.focus();
    await browserUser.keyboard("{ArrowLeft}");
    await waitFor(() => expectTransfer(table, resized, "left"));
    await expect(boundary).toHaveFocus();
  },
};

export const ResizeStaticTable: Story = {
  render: () => <Services interactive={false} />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const browserUser = await showViewport(desktop);
    const table = within(canvasElement).getByRole("table");
    const before = within(table).getAllByRole("columnheader").map(box);
    const boundary = within(table).getAllByRole("separator")[1];

    // WHEN
    boundary.focus();
    await browserUser.keyboard("{ArrowRight}");

    // THEN
    await waitFor(() => expectTransfer(table, before, "right"));
  },
};

export const TableWheelHandsOffToPage: Story = {
  render: () => <div style={{ minHeight: "200vh" }}><Services /></div>,
  play: async ({ canvasElement }) => {
    // GIVEN
    const browserUser = await showViewport(desktop);
    const table = within(canvasElement).getByRole("table", { name: "Services" });
    const body = within(table).getAllByRole("rowgroup")[1];
    await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    body.focus();
    await browserUser.keyboard("{End}");
    await waitFor(() => expect(body.scrollHeight - body.clientHeight - body.scrollTop).toBeLessThanOrEqual(layoutTolerance));
    const before = window.scrollY;

    // WHEN
    const wheel = await wheelAt(pointIn(box(body), 0.5, 0.5), wheelNotch);

    // THEN
    await expect(body.contains(wheel.target as Node), "the wheel lands in the table body").toBe(true);
    await waitFor(() => expect(window.scrollY, "the page takes over at the last row").toBeGreaterThan(before));
  },
};

const rolloutNote = "Rolled out to every region after the canary window closed cleanly and the error budget stayed untouched for the whole week";
const rolloutRows = Array.from({ length: 6 }, (_, index) => [`Service ${index + 1}`, `${rolloutNote} (${index + 1})`, "East"]);

export const NarrowedColumnTruncates: Story = {
  render: () => <DataTable caption="Rollouts" headers={["Name", "Note", "Region"]} rows={rolloutRows} />,
  play: async ({ canvasElement }) => {
    // GIVEN a Note column whose long text wraps at its natural width
    const browserUser = await showViewport(desktop);
    const table = within(canvasElement).getByRole("table", { name: "Rollouts" });
    const scroller = table.closest("section")!;
    const rows = () => within(table).getAllByRole<HTMLTableRowElement>("row").slice(1);
    const column = (index: number) => rows().map((row) => row.cells[index]);
    // Grid cells stretch to the row, so measure the text itself.
    const textHeight = (cell: Element) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getBoundingClientRect().height;
    };
    const line = textHeight(column(3)[0]);
    const wrappedHeight = box(rows()[0]).height;
    for (const cell of column(2)) await expect(cell, "a column at its natural width keeps no tooltip").not.toHaveAttribute("title");
    await expect(textHeight(column(2)[0]), "the long note wraps").toBeGreaterThan(line * 1.5);
    const before = within(table).getAllByRole("columnheader").map(box);
    const boundary = within(table).getAllByRole("separator")[2];

    // WHEN the reader narrows Note from its right boundary
    boundary.focus();
    for (let step = 0; step < 8; step += 1) await browserUser.keyboard("{ArrowLeft}");

    // THEN each Note cell stays on one line, ends in an ellipsis and offers its full text as a tooltip
    await waitFor(() => expect(box(within(table).getAllByRole("columnheader")[2]).width).toBeLessThan(before[2].width - layoutTolerance));
    for (const [index, cell] of column(2).entries()) {
      await expect(cell).toHaveAttribute("title", rolloutRows[index][1]);
      await expect(cell.scrollWidth, "the note is cut off, not wrapped").toBeGreaterThan(cell.clientWidth);
      await expect(getComputedStyle(cell).textOverflow).toBe("ellipsis");
    }
    await expect(textHeight(column(2)[0]), "the note keeps one line").toBeLessThanOrEqual(line + layoutTolerance);
    await expect(box(rows()[0]).height, "the row shrinks to one line").toBeLessThan(wrappedHeight - layoutTolerance);
    for (const cell of column(3)) await expect(cell, "the widened neighbor is not truncated").not.toHaveAttribute("title");
    await expect(scroller.scrollWidth, "the narrowed text does not push the table wider").toBeLessThanOrEqual(scroller.clientWidth + layoutTolerance);

    // AND widening Note past its natural width lets it wrap again
    for (let step = 0; step < 10; step += 1) await browserUser.keyboard("{ArrowRight}");
    await waitFor(() => expect(column(2)[0]).not.toHaveAttribute("title"));
    await expect(textHeight(column(2)[0])).toBeGreaterThan(line * 1.5);
  },
};

export const PhoneTableControls: Story = {
  render: () => <Services />,
  play: async ({ canvasElement }) => {
    // GIVEN
    const browserUser = await showViewport(narrow);
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("combobox")).not.toBeInTheDocument();
    await expect(canvas.getByText("40 rows")).toBeVisible();
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(narrow.width);

    // WHEN
    await userEvent.click(canvas.getByRole("button", { name: "Expand" }));
    const dialog = await within(document.body).findByRole("dialog");
    await document.activeViewTransition?.finished;
    const expanded = within(dialog);
    await expect(within(expanded.getByRole("table")).getAllByRole("row"), "the expanded table holds every row").toHaveLength(1 + tableRows.length);
    await expect(expanded.getByText("40 rows")).toBeVisible();
    await userEvent.click(expanded.getByRole("button", { name: /search|filter/i }));
    await browserUser.keyboard("Service 40");
    await expect(expanded.getByRole("cell", { name: "Service 40" })).toBeVisible();
    await browserUser.keyboard("{Escape}");

    // THEN
    await expect(expanded.queryByRole("textbox")).not.toBeInTheDocument();
    await expect(dialog.querySelector("[data-content-block-caption]")).toHaveTextContent(/Services\s*·\s*1 of 40/);
    await expect(expanded.getByRole("cell", { name: "Service 40" })).toBeVisible();
    await expect(expanded.queryByRole("cell", { name: "Service 1" })).not.toBeInTheDocument();
    await expect(expanded.getByRole("button", { name: "Close" })).toBeVisible();
  },
};
