import type { Meta, StoryObj } from "@storybook/react-vite";
import { Maximize2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { CartesianChart, type PlotRecord } from "../charts";
import { Fullscreen } from "./Fullscreen";
import { IconButton } from "./IconButton";
import { TooltipProvider } from "./Interactions";

const meta = {
  title: "Components/Fullscreen",
  component: Fullscreen,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Fullscreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const unusedArgs = {
  open: false,
  onOpenChange: () => undefined,
  title: "Unused",
  trigger: <button type="button">Unused</button>,
  children: null,
  closeLabel: "Close",
};

const closedTickets: PlotRecord[] = [
  8, 8, 9, 9, 9, 9, 10, 33, 36, 56, 78, 84, 102, 113, 119, 124, 131, 133, 140, 152, 158, 161, 170, 176, 181, 190, 197, 205, 214, 219,
].map((value, index) => ({ label: `11-${String(index + 1).padStart(2, "0")}`, value }));

// A dense diagram with small labels, where zooming reveals detail the fitted view cannot.
const gateDiagram = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 420" font-family="system-ui, sans-serif">
<rect width="960" height="420" fill="#f8fafc"/>
${["Push", "Classify", "Queue", "Gate slot", "Sonar scan", "Tests", "Merge"].map((label, index) => `
<g transform="translate(${24 + index * 134} 150)">
<rect width="112" height="72" rx="10" fill="#ffffff" stroke="#64748b"/>
<text x="56" y="32" text-anchor="middle" font-size="15" fill="#0f172a">${label}</text>
<text x="56" y="52" text-anchor="middle" font-size="7" fill="#475569">p50 ${12 + index * 7} s · p95 ${40 + index * 19} s</text>
</g>${index < 6 ? `<path d="M${136 + index * 134} 186h20" stroke="#64748b" stroke-width="2" marker-end="url(#a)"/>` : ""}`).join("")}
<defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#64748b"/></marker></defs>
<text x="24" y="60" font-size="22" fill="#0f172a">Gate pipeline, 22 Nov 2026</text>
<text x="24" y="300" font-size="6" fill="#475569">Wait times measured from bin/gate log.tsv; 1,103 runs; slot pool capacity 4; sonar-rules failures 3.1 percent; coverage-gate failures 0.8 percent.</text>
</svg>`)}`;

function FigureCard({ number, kind, title, fullscreen, children }: { number: number; kind: "Chart" | "Figure"; title: string; fullscreen: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className="m-0 overflow-hidden rounded-lg border border-ui-border bg-ui-surface">
      <div className="p-3">{children}</div>
      {/* The trigger lives in the caption row, outside the plot, so it never covers data. */}
      <figcaption className="flex items-center gap-2 border-t border-ui-border py-1 pl-3 pr-1 text-sm text-ui-muted-foreground">
        <span className="min-w-0 flex-1"><strong className="font-semibold text-ui-surface-foreground">{kind} {number}.</strong> {title}</span>
        <TooltipProvider side="left">
          <Fullscreen
            open={open}
            onOpenChange={setOpen}
            title={`${kind} ${number}. ${title}`}
            closeLabel="Close fullscreen"
            zoomable
            trigger={<IconButton label={`Open ${kind} ${number} fullscreen`}><Maximize2 aria-hidden="true" /></IconButton>}
          >
            {fullscreen}
          </Fullscreen>
        </TooltipProvider>
      </figcaption>
    </figure>
  );
}

function ticketsChart(className: string) {
  return (
    <CartesianChart
      className={className}
      type="line"
      records={closedTickets}
      min={0}
      max={220}
      unit="count"
      xLabel="Date UTC"
      yLabel="Closed"
      ariaLabel="Tickets closed, cumulative, 1 to 30 November"
    />
  );
}

export const ChartAndImage: Story = {
  args: unusedArgs,
  render: () => (
    <main className="min-h-[200vh] bg-ui-background p-4 text-ui-foreground sm:p-10">
      <div className="mx-auto grid max-w-3xl gap-6">
        <p className="m-0 text-sm text-ui-muted-foreground">
          The wheel scrolls this page. Open a figure; inside fullscreen the wheel zooms around the pointer.
        </p>
        <FigureCard number={1} kind="Chart" title="Tickets closed, cumulative" fullscreen={<div className="size-full max-w-7xl">{ticketsChart("h-full")}</div>}>
          {ticketsChart("h-72")}
        </FigureCard>
        <FigureCard number={2} kind="Figure" title="Gate pipeline with per-stage wait times" fullscreen={<img src={gateDiagram} alt="Gate pipeline: push, classify, queue, gate slot, Sonar scan, tests, merge, with p50 and p95 wait per stage" className="max-h-full max-w-full object-contain" draggable={false} />}>
          <img src={gateDiagram} alt="Gate pipeline: push, classify, queue, gate slot, Sonar scan, tests, merge, with p50 and p95 wait per stage" className="block h-auto w-full" />
        </FigureCard>
      </div>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Open Chart 1 fullscreen" });

    // Outside fullscreen the wheel belongs to the page.
    const inlineWheel = new WheelEvent("wheel", { deltaY: -200, bubbles: true, cancelable: true });
    canvasElement.querySelector("canvas")?.dispatchEvent(inlineWheel);
    await expect(inlineWheel.defaultPrevented).toBe(false);

    await userEvent.click(trigger);
    const dialog = await body.findByRole("dialog", { name: "Chart 1. Tickets closed, cumulative" });
    const viewport = dialog.querySelector<HTMLElement>("[data-ui-fullscreen-viewport]");
    if (!viewport) throw new Error("Fullscreen viewport is missing.");

    // Controls sit in the header row, never over the content.
    const close = within(dialog).getByRole("button", { name: "Close fullscreen" });
    await expect(close.getBoundingClientRect().bottom).toBeLessThanOrEqual(viewport.getBoundingClientRect().top);

    // Zoom around the pointer: the content point under the pointer stays in place.
    // WheelEvent client coordinates are integers, so the anchor must be one too.
    const box = viewport.getBoundingClientRect();
    const pointer = { x: Math.round(box.width * 0.75), y: Math.round(box.height * 0.25) };
    viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: -400, clientX: Math.round(box.left) + pointer.x, clientY: Math.round(box.top) + pointer.y, bubbles: true, cancelable: true }));
    const layer = viewport.firstElementChild as HTMLElement;
    await waitFor(() => expect(new DOMMatrix(getComputedStyle(layer).transform).a).toBeGreaterThan(1));
    const matrix = new DOMMatrix(getComputedStyle(layer).transform);
    await expect((pointer.x - matrix.e) / matrix.a).toBeCloseTo(pointer.x, 1);
    await expect((pointer.y - matrix.f) / matrix.d).toBeCloseTo(pointer.y, 1);
    await expect(within(dialog).getByRole("button", { name: /^Reset zoom, now \d+ percent$/ })).toBeEnabled();

    await userEvent.keyboard("0");
    await waitFor(() => expect(getComputedStyle(layer).transform).toBe("matrix(1, 0, 0, 1, 0, 0)"));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};

// Ends with fullscreen open and zoomed, so the automatic accessibility scan checks the dialog itself.
export const OpenAndZoomed: Story = {
  args: unusedArgs,
  render: ChartAndImage.render,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Open Figure 2 fullscreen" }));
    const dialog = await body.findByRole("dialog", { name: "Figure 2. Gate pipeline with per-stage wait times" });
    await userEvent.keyboard("++");
    await expect(await within(dialog).findByRole("button", { name: /^Reset zoom, now \d+ percent$/ })).toBeVisible();
  },
};
