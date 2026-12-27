import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { DistributionChart } from "./charts";
import { ChartOutput } from "./chat/content/ChartOutput";
import { DataTable, type DataTableLabels, type DataTableProps } from "./data-table";

const items = {
  caption: "Items",
  headers: ["Name", "Score"],
  rows: Array.from({ length: 30 }, (_, index) => [
    index === 29 ? "Needle" : `Row ${index + 1}`,
    String(30 - index),
  ]),
} satisfies DataTableProps;

function visibleItems() {
  return within(screen.getByRole("table", { name: "Items" }))
    .getAllByRole<HTMLTableRowElement>("row").slice(1)
    .map((row) => Array.from(row.cells, (cell) => cell.textContent));
}

// The caption bar reads "<caption> · <count>" before its controls; the count is the table's only row readout.
function captionBar(caption = items.caption) {
  const bar = screen.getByRole("table", { name: caption }).closest("[data-content-block]")?.querySelector("[data-content-block-caption]");
  if (!bar) throw new Error(`No caption bar for ${caption}`);
  return bar;
}

function announcement() {
  return document.querySelector('[aria-live="polite"]')?.textContent ?? "";
}

function expectNoPager() {
  expect(screen.queryByRole("combobox", { name: /rows per page/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: /pages/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^(next|previous)$/i })).not.toBeInTheDocument();
}

const hadScrollIntoView = Object.hasOwn(Element.prototype, "scrollIntoView");
beforeEach(() => {
  // jsdom lacks the scrolling API used by Radix's focused options.
  if (!hadScrollIntoView) Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  if (!hadScrollIntoView) Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

describe("optional components", () => {
  test.each([
    [9, undefined, false],
    [10, undefined, true],
    [9, true, true],
    [30, false, false],
  ] as const)("chooses controls for %i rows with interactive=%s", (count, interactive, enabled) => {
    const rows = items.rows.slice(0, count);
    render(<DataTable {...items} rows={rows} interactive={interactive} />);

    const table = within(screen.getByRole("table", { name: items.caption }));
    expect(table.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["ID", "Name", "Score"]);
    expect(visibleItems()).toEqual(rows.map((row, index) => [String(index + 1), ...row]));
    expect(Boolean(table.queryByRole("button", { name: "Score" }))).toBe(enabled);
    expect(Boolean(screen.queryByRole("button", { name: /search|filter/i }))).toBe(enabled);
    expectNoPager();
  });

  test("renders every row of a long table, sorts the entire table and restores input order with input IDs", async () => {
    // GIVEN thirty rows, past any former page size
    const user = userEvent.setup();
    render(<DataTable {...items} />);
    const id = screen.getByRole("button", { name: "ID" });
    expect(id.closest("th")).toHaveAttribute("aria-sort", "ascending");
    expect(visibleItems()).toEqual(items.rows.map((row, index) => [String(index + 1), ...row]));
    expect(captionBar().textContent).toMatch(/Items\s*·\s*30 rows/);
    expectNoPager();

    // WHEN
    await user.click(screen.getByRole("button", { name: "Score" }));
    expect(visibleItems()[0]).toEqual(["30", "Needle", "1"]);
    expect(visibleItems()).toHaveLength(30);
    await user.click(id);

    // THEN
    expect(visibleItems()).toEqual(items.rows.map((row, index) => [String(index + 1), ...row]));
  });

  test("the caption counts every row, or the shown rows of the total while a filter hides some", async () => {
    // GIVEN forty services, twelve of them in the east (D-20261225-043: "40 rows" or "12 of 40")
    const user = userEvent.setup();
    const services = Array.from({ length: 40 }, (_, index) => [`Service ${index + 1}`, index < 12 ? "East" : "West"]);
    const { unmount } = render(<DataTable caption="Services" headers={["Name", "Region"]} rows={services} />);
    const bar = captionBar("Services");
    expect(bar.textContent).toMatch(/Services\s*·\s*40 rows/);
    expect(announcement(), "the count is not read out before the reader filters").toBe("");
    expectNoPager();

    // WHEN the reader filters to the east
    await user.click(screen.getByRole("button", { name: /search|filter/i }));
    await user.keyboard("east");

    // THEN
    expect(screen.getAllByRole("row")).toHaveLength(1 + 12);
    expect(bar.textContent).toMatch(/Services\s*·\s*12 of 40/);
    expect(announcement()).toBe("12 of 40");
    // A filter that hides nothing reads like the unfiltered table.
    await user.clear(screen.getByRole("textbox", { name: "Filter rows" }));
    await user.keyboard("Service");
    expect(bar.textContent).toMatch(/Services\s*·\s*40 rows/);
    unmount();

    render(<DataTable caption="Services" headers={["Name", "Region"]} rows={services.slice(0, 1)} />);
    expect(captionBar("Services").textContent).toMatch(/Services\s*·\s*1 row(?!s)/);
  });

  test("a custom count label receives the shown and total row counts", async () => {
    const user = userEvent.setup();
    const count: DataTableLabels["count"] = (shown, total) => `${shown}/${total} items`;
    render(<DataTable {...items} labels={{ count }} />);
    expect(captionBar().textContent).toMatch(/30\/30 items/);

    await user.click(screen.getByRole("button", { name: /search|filter/i }));
    await user.keyboard("needle");

    expect(captionBar().textContent).toMatch(/1\/30 items/);
    expect(announcement()).toBe("1/30 items");
  });

  test("Escape and the search toggle keep the filter and its count", async () => {
    // GIVEN
    const user = userEvent.setup({ delay: null });
    const labels: Partial<DataTableLabels> = { filter: "Find items" };
    render(<DataTable {...items} labels={labels} />);
    // The search button stays mounted while the field opens and closes, so one lookup serves every check and proves focus returns to that same button.
    const search = screen.getByRole("button", { name: /search|filter|find/i });

    // WHEN
    await user.click(search);
    const filter = screen.getByLabelText("Find items", { selector: "input" });
    expect(filter).toHaveFocus();
    await user.keyboard("neeDLe");
    expect(visibleItems()).toEqual([["30", "Needle", "1"]]);
    expect(captionBar().textContent).toMatch(/Items\s*·\s*1 of 30/);
    await user.keyboard("{Escape}");

    // THEN
    expect(filter).not.toBeVisible();
    expect(search).toHaveFocus();
    expect(visibleItems()).toEqual([["30", "Needle", "1"]]);
    expect(captionBar().textContent).toMatch(/Items\s*·\s*1 of 30/);
    expect.soft(search).toHaveAttribute("aria-expanded", "false");
    expect.soft(search).not.toHaveAttribute("aria-pressed");
    // Keyboard focus returned to the button opens its tooltip, which must keep showing the filter.
    expect(screen.getByRole("tooltip", { name: "neeDLe" })).toBeVisible();
    expect.soft(search).toHaveAccessibleDescription("neeDLe");
    await user.click(search);
    const reopened = screen.getByRole("textbox", { name: labels.filter });
    expect(reopened).toHaveValue("neeDLe");
    expect.soft(search).toHaveAttribute("aria-expanded", "true");
    expect.soft(search).not.toHaveAttribute("aria-pressed");
    expect(screen.queryByRole("button", { name: /clear/i })).not.toBeInTheDocument();
    await user.clear(reopened);
    await user.keyboard("Absent");
    expect(screen.getByText("No rows match “Absent”.")).toBeVisible();
    expect(captionBar().textContent).toMatch(/Items\s*·\s*0 of 30/);
    await user.click(search);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("No rows match “Absent”.")).toBeVisible();
    expect.soft(search).toHaveAccessibleDescription("Absent");
    await user.click(search);
    await user.clear(screen.getByRole("textbox", { name: labels.filter }));
    await user.click(search);
    const restored = visibleItems();
    expect(restored).toHaveLength(30);
    expect(restored[0]).toEqual(["1", "Row 1", "30"]);
    expect(captionBar().textContent).toMatch(/Items\s*·\s*30 rows/);
    expect(search).not.toHaveAccessibleDescription("Absent");
  });

  test("chat chart values keep their units and numeric order when sorted", async () => {
    // GIVEN
    const points = [2.5, 2.11, 0, -1, 21, -8, 10, 4, 5, 6, Number.NaN].map((value, index) => ({
      label: `Reading ${index + 1}`,
      value,
    }));
    render(<ChartOutput title="Temperatures" points={points} unit="°C" />);

    // WHEN
    await userEvent.click(screen.getByRole("button", { name: "Show table" }));
    await userEvent.click(screen.getByRole("button", { name: "Value" }));

    // THEN
    const rows = screen.getAllByRole<HTMLTableRowElement>("row").slice(1);
    expect(Array.from(rows[0].cells, (cell) => cell.textContent)).toEqual(["6", "Reading 6", "-8 °C"]);
    expect(rows.map((row) => row.cells[2].textContent)).toEqual([
      "-8 °C", "-1 °C", "0 °C", "2.11 °C", "2.5 °C", "4 °C", "5 °C", "6 °C", "10 °C", "21 °C",
    ]);
  });

  test("non-canvas distribution views expose an optional accessible name", () => {
    const { container, rerender } = render(
      <DistributionChart
        view="box"
        records={[{ label: "a", value: 1 }, { label: "b", value: 2 }, { label: "c", value: 3 }]}
        min={1}
        max={3}
        yLabel="Duration"
        unit="ms"
        ariaLabel="Duration distribution"
      />,
    );

    expect(screen.getByRole("img", { name: "Duration distribution" })).toBeVisible();
    expect(container.querySelector(".box-whisker")).toBeInTheDocument();
    expect(container.querySelector(".box-body")).toBeInTheDocument();
    expect(container.querySelector(".box-median")).toBeInTheDocument();
    expect(screen.getByText("Median 2.000 ms")).toBeVisible();

    rerender(
      <DistributionChart
        view="violin"
        records={[{ label: "a", value: 1 }, { label: "b", value: 2 }, { label: "c", value: 3 }]}
        min={1}
        max={3}
        yLabel="Duration"
        unit="ms"
        ariaLabel="Duration distribution"
      />,
    );
    expect(container.querySelector(".violin-axis")).toBeInTheDocument();
    expect(container.querySelector(".violin-body")).toBeInTheDocument();
  });
});
