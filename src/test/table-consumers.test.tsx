import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { MultiSeriesLineChart } from "../charts";
import { AssistantMarkdown } from "../chat/content/AssistantMarkdown";
import tableMarkdown from "./fixtures/assistant-table.txt?raw";

test("sorting chart readings uses numbers, keeps the missing point, and leaves source and copy in input order", async ({ onTestFinished }) => {
  // GIVEN
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null as never);
  onTestFinished(() => canvas.mockRestore());
  const user = userEvent.setup();
  const values = [1.5, -2, 8, null, 0, 1.05, 3, -10, 11, 7];
  const labels = values.map((_, index) => `Site ${index + 1}`);
  const original = { labels: [...labels], values: [...values] };
  render(
    <MultiSeriesLineChart
      labels={labels}
      series={[{ label: "Outdoor", values }]}
      xLabel="Site"
      yLabel="Temperature"
      formatValue={(value) => `${value} °C`}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Copy values" }));
  const chartCopy = await navigator.clipboard.readText();
  expect(chartCopy.match(/Site \d+/g)).toEqual(original.labels);
  await navigator.clipboard.writeText("");
  await user.click(screen.getByRole("button", { name: "Show values" }));
  const ascending = [
    ["Site 8", "-10 °C"], ["Site 2", "-2 °C"], ["Site 5", "0 °C"], ["Site 6", "1.05 °C"],
    ["Site 1", "1.5 °C"], ["Site 7", "3 °C"], ["Site 10", "7 °C"], ["Site 3", "8 °C"], ["Site 9", "11 °C"],
  ];

  // WHEN
  for (const expected of [ascending, [...ascending].reverse()]) {
    await user.click(screen.getByRole("button", { name: "Outdoor" }));
    const rows = screen.getAllByRole("row").slice(1).map((row) => [
      within(row).getByRole("rowheader").textContent,
      within(row).getAllByRole("cell").at(-1)?.textContent,
    ]);

    // THEN
    const missing = ["Site 4", "—"];
    expect.soft([[missing, ...expected], [...expected, missing]]).toContainEqual(rows);
  }
  expect({ labels, values }).toEqual(original);
  await user.click(screen.getByRole("button", { name: /^(Copy values|Copied)$/ }));
  await expect(navigator.clipboard.readText()).resolves.toBe(chartCopy);
});

test("Markdown table search finds image alt text without loading the image", async () => {
  // GIVEN
  const user = userEvent.setup();
  render(<AssistantMarkdown content={tableMarkdown} />);

  // WHEN
  await user.click(screen.getByRole("button", { name: /search|filter/i }));
  await user.type(screen.getByRole("textbox", { name: "Filter rows" }), "preview");

  // THEN
  const table = within(screen.getByRole("table"));
  expect(table.getAllByRole("row")).toHaveLength(2);
  expect(table.getByText("Lime")).toBeVisible();
  expect(table.getByText("[Image not loaded: preview]")).toBeVisible();
  expect(table.queryByRole("img", { hidden: true })).not.toBeInTheDocument();
});
