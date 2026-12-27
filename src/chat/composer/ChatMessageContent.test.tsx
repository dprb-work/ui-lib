import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { ChatMessageContent } from "./ChatMessageContent";

function traceRow(container: HTMLElement) {
  const row = container.querySelector(".transcript__trace");
  if (!(row instanceof HTMLElement)) throw new Error("the message renders a trace row");
  return row;
}

// Summaries longer than this are cut (the trace row's summary length).
const summaryLength = 72;

describe("ChatMessageContent", () => {
  test("shows the assistant footer only once the reply has finished streaming", () => {
    // GIVEN
    const { rerender } = render(
      <ChatMessageContent role="assistant" text="Partial answer" streaming durationMs={1200} />,
    );

    // THEN
    expect(screen.queryByRole("button", { name: "Copy assistant message" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Response duration")).not.toBeInTheDocument();

    // WHEN
    rerender(<ChatMessageContent role="assistant" text="Full answer" durationMs={1200} />);

    // THEN
    expect(screen.getByRole("button", { name: "Copy assistant message" })).toBeVisible();
    expect(screen.getByLabelText("Response duration")).toHaveTextContent("1.2s");
  });

  test("a short single-line tool event is one plain row with nothing to open", () => {
    // GIVEN
    const { container } = render(<ChatMessageContent role="tool" text="Read src/chat/request.ts" />);

    // THEN
    const row = traceRow(container);
    expect(row).toHaveTextContent("Read src/chat/request.ts");
    expect(row.querySelector("summary")).toBeNull();
  });

  test("a first line too long for a summary is cut, and the full text opens underneath", () => {
    // GIVEN
    const long = `{"result":${JSON.stringify("x".repeat(120))}}`;
    const { container } = render(<ChatMessageContent role="tool" text={long} />);

    // THEN
    const row = traceRow(container);
    expect(row.querySelector("summary")?.textContent).toBe(`${long.slice(0, summaryLength)}…`);
    expect(row.querySelector("pre")?.textContent).toBe(long);
  });

  test("multi-line output shows its first line as the summary and only the rest underneath, keeping indentation", () => {
    // GIVEN
    const { container } = render(<ChatMessageContent role="system" text={"Ran the tests\n\n  ok 1 parses\n  ok 2 renders"} />);

    // THEN
    const row = traceRow(container);
    expect(row.querySelector("summary")?.textContent).toBe("Ran the tests");
    expect(row.querySelector("pre")?.textContent).toBe("  ok 1 parses\n  ok 2 renders");
  });

  test("empty tool output renders no row", () => {
    // GIVEN
    const { container } = render(<ChatMessageContent role="tool" text={"  \n "} />);

    // THEN
    expect(container).toBeEmptyDOMElement();
  });
});
