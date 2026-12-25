import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { SkeletonRegion } from "../index";

const defaultDelayMs = 200;

function Messages({ loading, delayMs }: { loading: boolean; delayMs?: number }) {
  return (
    <SkeletonRegion
      data-testid="messages"
      loading={loading}
      label="Loading messages"
      delayMs={delayMs}
      skeleton={<p>Message placeholder</p>}
    >
      <p>Deploy finished</p>
    </SkeletonRegion>
  );
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("SkeletonRegion", () => {
  test("is busy at once but shows the skeleton and its status label only after the delay", () => {
    // GIVEN a region that starts loading
    render(<Messages loading />);
    const region = screen.getByTestId("messages");

    // THEN it is busy, silent and empty before the delay ends
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();
    expect(screen.queryByText("Deploy finished")).not.toBeInTheDocument();
    advance(defaultDelayMs - 1);
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();

    // WHEN the delay ends
    advance(1);

    // THEN the skeleton shows and the status announces the label
    expect(screen.getByText("Message placeholder")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading messages");
    expect(region).toHaveAttribute("aria-busy", "true");
  });

  test("renders the content the moment loading ends, and the next load waits again", () => {
    // GIVEN a region showing its skeleton
    const { rerender } = render(<Messages loading />);
    advance(defaultDelayMs);
    expect(screen.getByText("Message placeholder")).toBeInTheDocument();

    // WHEN loading ends
    rerender(<Messages loading={false} />);

    // THEN the content replaces the skeleton without waiting, and the region is no longer busy or announcing
    expect(screen.getByText("Deploy finished")).toBeInTheDocument();
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();
    expect(screen.getByTestId("messages")).toHaveAttribute("aria-busy", "false");
    expect(screen.getByRole("status")).toHaveTextContent("");

    // WHEN a new load starts
    rerender(<Messages loading />);

    // THEN the skeleton waits the full delay again
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();
    advance(defaultDelayMs - 1);
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();
    advance(1);
    expect(screen.getByText("Message placeholder")).toBeInTheDocument();
  });

  test("a load shorter than the delay never paints the skeleton", () => {
    // GIVEN a load that ends before the delay
    const { rerender } = render(<Messages loading />);
    advance(defaultDelayMs / 2);

    // WHEN loading ends and time passes beyond the delay
    rerender(<Messages loading={false} />);
    advance(defaultDelayMs * 2);

    // THEN only the content was ever shown
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(screen.getByText("Deploy finished")).toBeInTheDocument();
  });

  test("honors a custom delay", () => {
    // GIVEN a region with a longer delay
    render(<Messages loading delayMs={500} />);

    // WHEN the default delay has passed
    advance(defaultDelayMs);

    // THEN the skeleton still waits for its own delay
    expect(screen.queryByText("Message placeholder")).not.toBeInTheDocument();
    advance(500 - defaultDelayMs);
    expect(screen.getByText("Message placeholder")).toBeInTheDocument();
  });
});
