import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { AssistantMarkdown } from "../chat/content/AssistantMarkdown";
import { DataTable } from "../data-table";
import readings from "./fixtures/paged-markdown-table.txt?raw";

test.each([true, false])("column names exclude sorting and resize controls (interactive=%s)", (interactive) => {
  render(<DataTable caption="Timings" headers={["Seconds", "Host"]} rows={[["12", "East"]]} interactive={interactive} />);
  expect(screen.getAllByRole("columnheader")[1]).toHaveAccessibleName("Seconds");
});

function stations() {
  return screen.getAllByRole<HTMLTableRowElement>("row").slice(1).map((row) => row.cells[1].textContent);
}

test("an unchanged Markdown message keeps the reader's sort and filter", async () => {
  // GIVEN a 27-row Markdown table the reader sorted by station, descending, and filtered to "13", which also matches row 13
  const user = userEvent.setup();
  const { rerender } = render(<AssistantMarkdown content={readings} />);
  const station = screen.getByRole("button", { name: "Station" });
  await user.click(station);
  await user.click(station);
  await user.click(screen.getByRole("button", { name: /search|filter/i }));
  await user.keyboard("13");
  expect(stations()).toEqual(["Zenith", "West", "River", "Mesa", "Lake"]);

  // WHEN the same content renders again
  await act(async () => {
    rerender(<AssistantMarkdown content={readings} />);
    await Promise.resolve();
  });

  // THEN
  expect(station.closest("th")).toHaveAttribute("aria-sort", "descending");
  expect(stations()).toEqual(["Zenith", "West", "River", "Mesa", "Lake"]);
  expect(document.querySelector("[data-content-block-caption]")?.textContent).toMatch(/·\s*5 of 27/);
});

describe("a streaming Markdown table", () => {
  const intro = "Results so far:\n\n";
  const head = `${intro}| Host | Region | State |\n| --- | --- | --- |`;
  const first = `${head}\n| alpha | east | up |`;

  function tableRows() {
    const table = screen.queryByRole("table");
    if (!table) return null;
    return within(table).getAllByRole<HTMLTableRowElement>("row").slice(1)
      .map((row) => Array.from(row.cells).slice(1).map((cell) => cell.textContent));
  }

  test.each([
    ["a header still being typed", `${intro}| Host | Reg`],
    ["a header and separator with no row yet", `${head}\n`],
  ])("shows no table for %s", (_, content) => {
    render(<AssistantMarkdown content={content} />);
    expect(screen.getByText("Results so far:")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/Host/), "the unfinished header is not shown as text either").not.toBeInTheDocument();
  });

  test("never shows a first row that is still missing columns", () => {
    render(<AssistantMarkdown content={`${head}\n| alpha | east`} />);
    expect(screen.queryByRole("cell", { name: "alpha" })).not.toBeInTheDocument();
    expect(screen.queryByText(/alpha/)).not.toBeInTheDocument();
  });

  test.each([
    ["a row still missing columns waits", `${first}\n| beta | we`, [["alpha", "east", "up"]]],
    ["a row with every column shows without its closing pipe", `${first}\n| beta | west | down`, [["alpha", "east", "up"], ["beta", "west", "down"]]],
    ["a short row closed by its pipe counts as finished", `${first}\n| beta |`, [["alpha", "east", "up"], ["beta", "", ""]]],
    ["a finished row before a line break shows", `${first}\n`, [["alpha", "east", "up"]]],
    ["text after the table leaves every row", `${first}\n| beta | west | down |\n\nDone.`, [["alpha", "east", "up"], ["beta", "west", "down"]]],
  ])("%s", (_, content, expected) => {
    render(<AssistantMarkdown content={content} />);
    expect(tableRows()).toEqual(expected);
    expect(screen.queryByText(/beta \| we$/), "the partial row is not shown as text").not.toBeInTheDocument();
  });
});
