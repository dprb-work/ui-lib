import type { Meta, StoryObj } from "@storybook/react-vite";

import { CartesianChart } from "../charts";
import "../test/fixtures/content-block-print.css";
import { ContentBlock, type ContentBlockAction } from "./ContentBlock";

const diagram = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240" viewBox="0 0 480 240"><rect width="480" height="60" fill="rgb(220,40,150)"/><path d="M20 120h440" stroke="black" stroke-width="4"/><rect y="180" width="480" height="60" fill="rgb(230,110,20)"/></svg>`)}`;
const tallRows = Array.from({ length: 64 }, (_, index) => `TALL_ROW_${String(index + 1).padStart(2, "0")}`);
const printActions: ContentBlockAction[] = [{
  kind: "button",
  label: "Print document",
  icon: <span className="text-[0.5rem]">CTL</span>,
  onSelect: () => globalThis.print(),
}];

const meta = {
  title: "Components/ContentBlock print",
  component: ContentBlock,
  parameters: { layout: "padded" },
} satisfies Meta<typeof ContentBlock>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Document: Story = {
  args: { label: "Print document", children: null },
  render: () => (
    <main className="mx-auto max-w-[36rem] text-ui-foreground">
      <h1>Print document</h1>
      <p>BEFORE_IMAGE</p>
      <ContentBlock label="Pipeline figure" title="Pipeline figure caption" expansion="zoom" actions={printActions}>
        <img src={diagram} alt="Pipeline with magenta input and orange output" className="block h-auto max-w-full" />
      </ContentBlock>
      <p>AFTER_IMAGE</p>
      <p>BEFORE_CHART</p>
      <ContentBlock label="Delivery chart" title="Delivery chart caption" expansion="zoom" actions={printActions}>
        <div className="h-60 w-full">
          <CartesianChart
            className="h-full"
            type="bar"
            records={[{ label: "Parse", value: 25 }, { label: "Render", value: 75 }]}
            xLabel="Stage"
            yLabel="Coverage"
            min={0}
            max={100}
            ariaLabel="Delivery coverage"
            palette={{ accent: "--content-block-print-chart-ink" }}
          />
        </div>
      </ContentBlock>
      <p>AFTER_CHART</p>
      <p>BEFORE_TALL</p>
      <ContentBlock label="Tall figure" title="Tall figure caption" expansion="zoom" actions={printActions}>
        <div role="region" aria-label="Tall figure rows" tabIndex={0} className="min-h-0 overflow-auto outline-hidden focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-accent-link)]">
          {tallRows.map((row) => <p key={row} className="py-2">{row}</p>)}
        </div>
      </ContentBlock>
      <p>AFTER_TALL</p>
      <p>DOCUMENT_END</p>
    </main>
  ),
};
