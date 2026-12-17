import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { AssistantMarkdown } from "./AssistantMarkdown";
import { ChartOutput } from "./ChartOutput";

type MarkerArgs = { surface: "chat" | "markdown"; singleton: boolean; markers: "omitted" | "true" | "false" };
const points = [
  { label: "Mon", value: 20 },
  { label: "Tue", value: 60 },
  { label: "Wed", value: 20 },
];
const title = "Request observations";

function visibleDots(svg: SVGSVGElement): SVGCircleElement[] {
  return Array.from(svg.querySelectorAll("circle")).filter((circle) => {
    const style = getComputedStyle(circle);
    const bounds = circle.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0 && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0 && style.fill !== "none";
  });
}

const meta = {
  title: "Chat/Content/Line markers contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  args: { surface: "chat", singleton: false, markers: "omitted" },
  render: ({ surface, singleton, markers }) => {
    const observations = singleton ? points.slice(0, 1) : points;
    const markerAttribute = markers === "omitted" ? "" : ` markers="${markers}"`;
    return (
      <section aria-label="Chat line marker contract" className="max-w-3xl bg-ui-background p-4 text-ui-foreground">
        <button type="button">Outside plot</button>
        {surface === "chat" ? (
          <ChartOutput title={title} type="line" unit="requests" points={observations} />
        ) : (
          <AssistantMarkdown content={`:::chart{title="${title}" type="line" unit="requests" points='${JSON.stringify(observations)}'${markerAttribute}}\n:::`} />
        )}
      </section>
    );
  },
  play: async ({ canvasElement, args }) => {
    // Browser context does not exist when the story is rendered outside Vitest.
    const { page } = await import("@vitest/browser/context");
    await page.viewport(800, 700);
    const scope = within(canvasElement).getByRole("region", { name: "Chat line marker contract" });
    const image = within(scope).getByRole("img", { name: `${title} chart` });
    if (!(image instanceof SVGSVGElement)) throw new Error("The chat line chart has no rendered SVG image");
    await expect(image).toBeVisible();
    const outside = within(scope).getByRole("button", { name: "Outside plot" });
    await page.elementLocator(outside).hover();
    if (args.singleton) {
      await waitFor(() => expect(visibleDots(image), "A single chat observation is always visible").toHaveLength(1));
      return;
    }
    if (args.markers === "true") {
      await waitFor(() => expect(visibleDots(image), "Markdown markers=true shows all connected observations without hover").toHaveLength(points.length));
      return;
    }
    await waitFor(() => expect(visibleDots(image), "Connected chat observations are unmarked by default and with markers=false").toHaveLength(0));

    const line = image.querySelector("polyline");
    if (!line || line.points.numberOfItems !== points.length) throw new Error("The rendered line does not contain the three observations");
    const target = line.points.getItem(1);
    const box = image.viewBox.baseVal;
    const hoverY = box.y + box.height * 0.5;
    await expect(Math.abs(target.y - hoverY), "Hover enters the x index away from its invisible point").toBeGreaterThan(15);
    const bounds = image.getBoundingClientRect();
    await page.elementLocator(image).hover({ position: { x: (target.x - box.x) * bounds.width / box.width, y: (hoverY - box.y) * bounds.height / box.height } });
    await waitFor(async () => {
      const dots = visibleDots(image);
      await expect(dots, "Hovering the x index reveals one point, not every point").toHaveLength(1);
      await expect(Math.abs(dots[0].cx.baseVal.value - target.x), "The visible dot belongs to the hovered x index").toBeLessThanOrEqual(1);
      await expect(Math.abs(dots[0].cy.baseVal.value - target.y)).toBeLessThanOrEqual(1);
    });
    await page.elementLocator(outside).hover();
    await waitFor(() => expect(visibleDots(image), "Leaving the chart removes temporary markers").toHaveLength(0));
  },
} satisfies Meta<MarkerArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ChatSingleton: Story = { args: { surface: "chat", singleton: true } };
export const ChatConnectedHover: Story = { args: { surface: "chat", singleton: false } };
export const MarkdownMarkersOmitted: Story = { args: { surface: "markdown", markers: "omitted" } };
export const MarkdownMarkersFalse: Story = { args: { surface: "markdown", markers: "false" } };
export const MarkdownMarkersTrue: Story = { args: { surface: "markdown", markers: "true" } };
