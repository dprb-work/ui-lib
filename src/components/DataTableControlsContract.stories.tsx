import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CDPSession } from "@vitest/browser/context";
import type {} from "@vitest/browser-playwright";
import { expect, fn, waitFor, within } from "storybook/test";

import { StackedBarChart } from "../charts";
import { ModelControls } from "../chat";
import { DataTable } from "../data-table";
import { Button, NumberInput, SelectInput, TextareaInput, TextInput } from "../index";

const meta = {
  title: "Foundations/Table and shared control contracts",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
  globals: { theme: "light" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

// Browser input and screenshots are unavailable in ordinary Storybook.
function browser() {
  return import("@vitest/browser/context");
}

const options = [{ label: "Draft", value: "draft" }, { label: "Ready", value: "ready" }];

export const DisabledChoices: Story = {
  render: () => <div className="grid gap-2">
    <SelectInput disabled label="Status" options={options} defaultValue="draft" />
  </div>,
  play: async ({ canvasElement }) => {
    const controls = within(canvasElement).getAllByRole("combobox");
    for (const control of controls) await expect(control).toBeDisabled();
    await expect(controls.map((control) => getComputedStyle(control).cursor)).toEqual(["not-allowed"]);
  },
};

export const DisabledModelChoices: Story = {
  render: () => <div className="grid gap-2">
    <ModelControls value="luna" options={[{ value: "luna", label: "Luna" }]} onValueChange={fn()} />
    <ModelControls disabled value="luna" options={[{ value: "luna", label: "Luna" }]} onValueChange={fn()} />
    <ModelControls value="" options={[]} onValueChange={fn()} />
  </div>,
  play: async ({ canvasElement }) => {
    const [enabled, disabled, empty] = within(canvasElement).getAllByRole("combobox", { name: "Model" });
    await expect(enabled).toBeEnabled();
    await expect(getComputedStyle(enabled).cursor).toBe("pointer");
    await expect(disabled).toBeDisabled();
    await expect(empty).toBeDisabled();
    await expect([disabled, empty].map((model) => getComputedStyle(model).cursor), "disabled by caller or no named model entries").toEqual(["not-allowed", "not-allowed"]);
  },
};

// CDP uses the outer viewport, not the scaled story iframe.
function topLevel(x: number, y: number) {
  let current: Window = window;
  while (current.frameElement instanceof HTMLElement) {
    const frame = current.frameElement;
    const bounds = frame.getBoundingClientRect();
    x = bounds.left + (x + frame.clientLeft) * bounds.width / frame.offsetWidth;
    y = bounds.top + (y + frame.clientTop) * bounds.height / frame.offsetHeight;
    current = current.parent;
  }
  return { x, y };
}

// Fields mark focus on their edge (line underline or box border), so read the rendered bottom rows at the field's center.
async function edge(session: CDPSession, control: HTMLElement) {
  const rect = control.getBoundingClientRect();
  const topLeft = topLevel(rect.left, rect.top);
  const bottomRight = topLevel(rect.right, rect.bottom);
  const clip = { x: Math.floor(topLeft.x), y: Math.floor(topLeft.y), width: Math.ceil(bottomRight.x) - Math.floor(topLeft.x), height: Math.ceil(bottomRight.y) - Math.floor(topLeft.y), scale: 1 };
  const { data } = await session.send("Page.captureScreenshot", { format: "png", clip });
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Cannot decode field edge paint");
  context.drawImage(bitmap, 0, 0);
  return Array.from(context.getImageData(Math.floor(bitmap.width / 2), bitmap.height - 4, 1, 4).data);
}

async function fill(control: HTMLElement, surface: HTMLElement, context: CanvasRenderingContext2D) {
  await Promise.all(control.getAnimations().map((animation) => animation.finished));
  for (const element of [surface, control]) {
    context.fillStyle = getComputedStyle(element).backgroundColor;
    context.fillRect(0, 0, 1, 1);
  }
  return context.getImageData(0, 0, 1, 1).data;
}

export const SubtleFeedback: Story = {
  render: () => <section aria-label="Review" className="grid w-72 gap-3 bg-ui-surface p-3">
    <Button variant="ghost">Review</Button>
    <TextInput appearance="line" aria-label="Title" defaultValue="Repairs" />
    <TextareaInput appearance="line" aria-label="Notes" defaultValue="Check the grip" />
    <NumberInput appearance="line" aria-label="Quantity" defaultValue={2} />
    <SelectInput appearance="box" label="Status" options={options} defaultValue="draft" />
    <SelectInput appearance="box" label="Invalid status" options={options} defaultValue="draft" invalid />
  </section>,
  play: async ({ canvasElement }) => {
    // GIVEN
    const { userEvent, cdp } = await browser();
    const session = cdp();
    const canvas = within(canvasElement);
    const surface = canvas.getByRole("region");
    const start = canvas.getByRole("button", { name: "Review" });
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Cannot measure field paint");
    await userEvent.hover(start);
    start.focus();
    const missing: string[] = [];
    for (const name of ["Title", "Notes", "Quantity", "Status", "Invalid status"]) {
      const field = canvas.getByLabelText(name);
      const rest = await fill(field, surface, context);
      const change = (paint: Uint8ClampedArray) => Math.hypot(...Array.from(paint, (value, index) => value - rest[index]));
      const restEdge = await edge(session, field);
      const edgeChange = (paint: number[]) => Math.max(...[0, 4, 8, 12].map((row) => Math.hypot(...paint.slice(row, row + 4).map((value, index) => value - restEdge[row + index]))));
      // WHEN
      await userEvent.tab();
      await expect(field).toHaveFocus();
      if (Math.max(change(await fill(field, surface, context)), edgeChange(await edge(session, field))) <= 2) missing.push(`${name}: keyboard focus`);
      field.blur();
      await userEvent.hover(field);
      const hover = change(await fill(field, surface, context));
      if (hover <= 2) missing.push(`${name}: hover`);
      const bounds = field.getBoundingClientRect();
      const point = topLevel(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
      await session.send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", buttons: 1, clickCount: 1 });
      try {
        await expect(field.matches(":active"), `${name}: native pointer down`).toBe(true);
        if (change(await fill(field, surface, context)) <= hover + 1) missing.push(`${name}: stronger press`);
      } finally {
        await session.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", buttons: 0, clickCount: 1 });
        await userEvent.keyboard("{Escape}");
      }
      await userEvent.hover(start);
      field.focus();
    }
    // THEN
    await expect(missing, "Subtle fields retain visible feedback, including focus when invalid").toEqual([]);
  },
};
export const SubtleFeedbackDark: Story = { ...SubtleFeedback, globals: { theme: "dark" } };

function luminance(pixels: Uint8ClampedArray, offset: number) {
  const channel = (index: number) => {
    const value = pixels[offset + index] / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

export const ButtonIndicators: Story = {
  render: () => <div className="grid gap-2 bg-ui-surface p-4">
    {(["ghost", undefined] as const).map((variant) => (
      <div key={variant ?? "primary"} role="group" aria-label={variant ?? "primary"} className="grid w-72 grid-cols-3">
        <Button variant={variant}>Filter</Button>
        <Button variant={variant} indicator={false}>Filter</Button>
        <Button variant={variant} indicator>Filter</Button>
      </div>
    ))}
  </div>,
  play: async ({ canvasElement }) => {
    // GIVEN identical button labels on equal-width tracks; only the indicator differs.
    const { page, userEvent } = await browser();
    await document.fonts.ready;
    for (const group of within(canvasElement).getAllByRole("group")) {
      await userEvent.hover(group.parentElement!, { position: { x: 2, y: 2 } });
      // WHEN
      const png = await page.screenshot({ element: group, save: false });
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Cannot measure indicator paint");
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const width = canvas.width / 3;
      const plain = context.getImageData(0, 0, width, canvas.height).data;
      const off = context.getImageData(width, 0, width, canvas.height).data;
      const on = context.getImageData(2 * width, 0, width, canvas.height).data;
      // THEN compare rendered pixels, irrespective of how the dot is drawn.
      await expect(plain, "the default is dotless").toEqual(off);
      let contrast = 1;
      for (let i = 0; i < on.length; i += 4) {
        const a = luminance(on, i) + 0.05;
        const b = luminance(off, i) + 0.05;
        contrast = Math.max(contrast, a / b, b / a);
      }
      await expect(contrast, `${group.getAttribute("aria-label")} status dot against its button`).toBeGreaterThanOrEqual(3);
    }
  },
};
export const ButtonIndicatorsDark: Story = { ...ButtonIndicators, globals: { theme: "dark" } };

const tableClassName = "text-lg [&_td]:px-5";
const headers = ["Day", "East", "West", "North"];
const labels = ["Monday", "Tuesday"];
const series = headers.slice(1).map((label, index) => ({ label, values: [index, index + 1] }));

export const ConsumerTableSpacing: Story = {
  render: () => <div className="grid w-60 grid-cols-1 gap-4">
    <DataTable caption="Timings" headers={headers} rows={[["Monday", "0", "1", "2"], ["Tuesday", "1", "2", "3"]]} tableClassName={tableClassName} />
    <StackedBarChart tableCaption="Usage" defaultView="values" xLabel="Day" yLabel="Hours" labels={labels} series={series} tableClassName={tableClassName} />
  </div>,
  play: async ({ canvasElement }) => {
    // GIVEN
    const { userEvent } = await browser();
    const canvas = within(canvasElement);
    const styles = [];
    for (const caption of ["Timings", "Usage"]) {
      const table = canvas.getByRole("table", { name: caption });
      const scroll = canvas.getByRole("region", { name: `${caption} columns` });
      const header = within(table).getByRole("columnheader", { name: "East" });
      const cell = within(table).getAllByRole<HTMLTableRowElement>("row")[1].cells[2];
      // WHEN
      scroll.focus();
      await userEvent.keyboard("{ArrowRight>8/}");
      await waitFor(() => expect(scroll.scrollLeft).toBeGreaterThan(0));
      // THEN
      await expect(cell.getBoundingClientRect().left).toBeCloseTo(header.getBoundingClientRect().left, 0);
      const { fontSize, paddingLeft, paddingRight } = getComputedStyle(cell);
      styles.push({ caption, fontSize, paddingLeft, paddingRight });
    }
    await expect(styles).toEqual(["Timings", "Usage"].map((caption) => ({ caption, fontSize: "18px", paddingLeft: "20px", paddingRight: "20px" })));
  },
};
