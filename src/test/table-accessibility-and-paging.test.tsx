import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { AssistantMarkdown } from "../chat/content/AssistantMarkdown";
import { DataTable } from "../data-table";
import readings from "./fixtures/paged-markdown-table.txt?raw";

test.each([true, false])("column names exclude sorting and resize controls (interactive=%s)", (interactive) => {
  render(<DataTable caption="Timings" headers={["Seconds", "Host"]} rows={[["12", "East"]]} interactive={interactive} />);
  expect(screen.getAllByRole("columnheader")[1]).toHaveAccessibleName("Seconds");
});

test("an unchanged Markdown message stays on the page the reader selected", async () => {
  // GIVEN
  const user = userEvent.setup();
  const { rerender } = render(<AssistantMarkdown content={readings} />);
  await user.click(screen.getByRole("button", { name: /next/i }));
  expect(screen.getByText("Zenith")).toBeVisible();
  expect(screen.queryByText("Archer")).not.toBeInTheDocument();

  // WHEN
  // Let any queued pagination updates settle before reading the result.
  await act(async () => {
    rerender(<AssistantMarkdown content={readings} />);
    await Promise.resolve();
  });

  // THEN
  expect(screen.getByText("26–27")).toBeVisible();
  expect(screen.getByText("Zenith")).toBeVisible();
  expect(screen.queryByText("Archer")).not.toBeInTheDocument();
});
