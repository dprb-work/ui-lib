import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChartLine } from "lucide-react";
import { type ReactNode, useState } from "react";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { DataTable } from "../data-table";
import { expectTableSkeletonMatchesDataTable } from "../test/table-skeleton";
import { Switch } from "./BinaryControls";
import { ContentBlock } from "./ContentBlock";
import { Skeleton, SkeletonRegion, SkeletonText } from "./Skeleton";
import { TableBlock } from "./TableBlock";

const meta = {
  title: "Components/Skeleton",
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// Line counts differ per message, as a real transcript's do.
const messageLines = [2, 4, 1, 3];

export const ChatMessages: Story = {
  render: () => (
    <SkeletonRegion
      loading
      label="Loading messages"
      className="flex w-full max-w-[40rem] flex-col gap-6 text-sm leading-5"
      skeleton={messageLines.map((lines, index) => (
        <div key={index} className="flex gap-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <SkeletonText lines={1} className="w-28 font-semibold" />
            <SkeletonText lines={lines} />
          </div>
        </div>
      ))}
    >
      {null}
    </SkeletonRegion>
  ),
  play: async ({ canvasElement }) => {
    // Vitest's browser context is unavailable in the ordinary Storybook runtime.
    const { cdp } = await import("@vitest/browser/context");
    const setReducedMotion = (value: "reduce" | "no-preference") =>
      cdp().send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value }] });
    await waitFor(() => expect(within(canvasElement).getByRole("status")).toHaveTextContent("Loading messages"));
    const block = canvasElement.querySelector<HTMLElement>("[data-ui-skeleton]");
    if (!block) throw new Error("The skeleton did not render after its delay.");
    try {
      await setReducedMotion("no-preference");
      await waitFor(() => expect(getComputedStyle(block).animationName, "skeleton pulses").not.toBe("none"));
      await setReducedMotion("reduce");
      await waitFor(() => expect(getComputedStyle(block).animationName, "skeleton stands still under reduced motion").toBe("none"));
    } finally {
      await cdp().send("Emulation.setEmulatedMedia", { features: [] });
    }
  },
};

// The body pads 20px (CHART_CARD_INSET in charts.next.tsx), where the loaded card draws its legend and plot.
export const ChartCard: Story = {
  render: () => (
    <ContentBlock label="Deploys per week" title="Deploys per week" icon={<ChartLine aria-hidden="true" />} className="w-full max-w-[48rem]">
      <SkeletonRegion
        loading
        label="Loading chart"
        className="flex h-[23rem] min-h-0 flex-col gap-2 p-5 text-sm leading-5"
        skeleton={
          <>
            <div className="flex gap-4">
              <SkeletonText lines={1} className="w-20" />
              <SkeletonText lines={1} className="w-24" />
            </div>
            <Skeleton className="min-h-0 flex-1" />
          </>
        }
      >
        {null}
      </SkeletonRegion>
    </ContentBlock>
  ),
};

const runColumns = ["Run", "Branch", "Status", "Duration"];
const runCellWidths = ["w-12", "w-36", "w-16", "w-14"];

const runRows = Array.from({ length: 6 }, (_, index) => [`#${1840 + index}`, "main", "Passed", "4m 12s"]);
const runPlaceholders = runRows.map((row) => row.map((text, column) => ({
  text,
  content: <SkeletonText lines={1} className={`${runCellWidths[column]} max-w-full`} />,
})));

function TableRowsExample({ loading }: { loading: boolean }) {
  return (
    <SkeletonRegion loading={loading} label="Loading pipeline runs" className="w-full max-w-[48rem] overflow-x-auto" skeleton={
      <div aria-hidden="true" inert>
        <TableBlock caption="Pipeline runs" headers={runColumns} rows={runPlaceholders} />
      </div>
    }>
      <DataTable caption="Pipeline runs" headers={runColumns} rows={runRows} />
    </SkeletonRegion>
  );
}

export const TableRows: Story = {
  render: () => <TableRowsExample loading />,
};

export const LoadedTableRows: Story = {
  render: () => <TableRowsExample loading={false} />,
};

// Test-owned: the TableRows placeholder against the loaded DataTable it stands in for.
export const TableRowsMatchLoadedTable: Story = {
  ...TableRows,
  tags: ["!dev", "!autodocs"],
  play: expectTableSkeletonMatchesDataTable,
};

const conversations = [
  { id: "c1", title: "Release checklist for 4.2", preview: "Tagging after the migration lands; the changelog is drafted." },
  { id: "c2", title: "Flaky Storybook browser test", preview: "The tooltip story times out on the hosted runner only." },
  { id: "c3", title: "Quarterly cost review", preview: "Storage grew 18% since September, mostly preview builds." },
  { id: "c4", title: "Calendar keyboard navigation", preview: "PageDown should keep the focused weekday in the next month." },
  { id: "c5", title: "Theme contrast audit", preview: "Muted text on the tooltip surface is 4.6:1 in dark." },
];
const titleWidths = ["w-44", "w-40", "w-36", "w-48", "w-32"];

// Each row is one title line and one preview line, both truncated, so the loaded rows are as tall as the skeleton rows
// at every width.
function ConversationRow({ avatar, title, preview }: { avatar: ReactNode; title: ReactNode; preview: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2">
      {avatar}
      <div className="flex min-w-0 flex-1 flex-col">
        {title}
        {preview}
      </div>
    </li>
  );
}

function ConversationListSwap() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="flex w-full max-w-[32rem] flex-col gap-4">
      <Switch label="Loading" checked={loading} onCheckedChange={setLoading} />
      <SkeletonRegion
        id="conversation-list"
        loading={loading}
        label="Loading conversations"
        className="text-sm leading-5"
        skeleton={
          <ul>
            {titleWidths.map((width) => (
              <ConversationRow
                key={width}
                avatar={<Skeleton className="size-8 shrink-0 rounded-full" />}
                title={<SkeletonText lines={1} className={`${width} font-semibold`} />}
                preview={<SkeletonText lines={1} />}
              />
            ))}
          </ul>
        }
      >
        <ul>
          {conversations.map((conversation) => (
            <ConversationRow
              key={conversation.id}
              avatar={
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-ui-muted text-xs font-semibold text-ui-muted-foreground">
                  {conversation.title.charAt(0)}
                </span>
              }
              title={<span className="truncate font-semibold">{conversation.title}</span>}
              preview={<span className="truncate text-ui-muted-foreground">{conversation.preview}</span>}
            />
          ))}
        </ul>
      </SkeletonRegion>
    </div>
  );
}

export const LoadedSwap: Story = {
  render: () => <ConversationListSwap />,
};
