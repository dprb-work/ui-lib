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
    expect(Boolean(screen.queryByRole("button", { name: /next/i }))).toBe(enabled);
  });

  test("pages by 25 and keeps input IDs when sorting the entire table and restoring input order", async () => {
    // GIVEN
    const user = userEvent.setup();
    render(<DataTable {...items} />);
    const id = screen.getByRole("button", { name: "ID" });
    expect(id.closest("th")).toHaveAttribute("aria-sort", "ascending");
    const sizes = screen.getByRole("combobox", { name: "Rows per page" });
    expect(sizes).toHaveTextContent("25");
    sizes.focus();
    await user.keyboard("{Enter}");
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual(["10", "25", "50", "100"]);
    await user.keyboard("{Escape}");
    expect(screen.getByText("1–25")).toBeVisible();
    expect(visibleItems()).toHaveLength(25);
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();

    // WHEN
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(screen.getByText("26–30")).toBeVisible();
    expect(visibleItems()[0]).toEqual(["26", "Row 26", "5"]);
    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /previous/i }));
    await user.click(screen.getByRole("button", { name: "Score" }));
    expect(visibleItems()[0]).toEqual(["30", "Needle", "1"]);
    await user.click(id);

    // THEN
    expect(visibleItems()).toEqual(items.rows.slice(0, 25).map((row, index) => [String(index + 1), ...row]));
  });

  test("Escape and the search toggle restore paging without discarding the filter", async () => {
    // GIVEN
    const user = userEvent.setup();
    const labels: Partial<DataTableLabels> = { next: "More items", filter: "Find items" };
    render(<DataTable {...items} labels={labels} pageSizes={[4, 8]} initialPageSize={4} />);
    const next = () => screen.getByRole("button", { name: labels.next });
    const search = () => screen.getByRole("button", { name: /search|filter|find/i });
    await user.click(next());
    expect(visibleItems()[0]).toEqual(["5", "Row 5", "26"]);

    // WHEN
    await user.click(search());
    const filter = screen.getByLabelText("Find items", { selector: "input" });
    expect(filter).toHaveFocus();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: labels.next })).not.toBeInTheDocument();
    await user.keyboard("neeDLe");
    expect(visibleItems()).toEqual([["30", "Needle", "1"]]);
    await user.keyboard("{Escape}");

    // THEN
    expect(filter).not.toBeVisible();
    expect(search()).toHaveFocus();
    expect(visibleItems()).toEqual([["30", "Needle", "1"]]);
    expect(next()).toBeDisabled();
    expect(screen.getByRole("combobox")).toHaveTextContent("4");
    expect.soft(search()).toHaveAttribute("aria-expanded", "false");
    expect.soft(search()).not.toHaveAttribute("aria-pressed");
    // Keyboard focus returned to the button opens its tooltip, which must keep showing the filter.
    expect(screen.getByRole("tooltip", { name: "neeDLe" })).toBeVisible();
    expect.soft(search()).toHaveAccessibleDescription("neeDLe");
    await user.click(search());
    const reopened = screen.getByRole("textbox", { name: labels.filter });
    expect(reopened).toHaveValue("neeDLe");
    expect.soft(search()).toHaveAttribute("aria-expanded", "true");
    expect.soft(search()).not.toHaveAttribute("aria-pressed");
    expect(screen.queryByRole("button", { name: /clear/i })).not.toBeInTheDocument();
    await user.clear(reopened);
    await user.keyboard("Absent");
    expect(screen.getByText("No rows match “Absent”.")).toBeVisible();
    await user.click(search());
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("No rows match “Absent”.")).toBeVisible();
    expect.soft(search()).toHaveAccessibleDescription("Absent");
    await user.click(search());
    await user.clear(screen.getByRole("textbox", { name: labels.filter }));
    await user.click(search());
    expect(visibleItems()[0]).toEqual(["1", "Row 1", "30"]);
    expect(next()).toBeEnabled();
    expect(search()).not.toHaveAccessibleDescription("Absent");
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
