import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { ContentBlock } from "./ContentBlock";

describe("ContentBlock content-specific footer controls", () => {
  test("renders a node beside working fixed actions in inline and fullscreen modes", async () => {
    const user = userEvent.setup();
    render(
      <ContentBlock
        label="Deployment log"
        expansion="scroll"
        controls={<button type="button">Select environment</button>}
        actions={[{ kind: "copy", label: "Copy log", text: "Deployment complete" }]}
      >
        <p>Deployment complete</p>
      </ContentBlock>,
    );

    const inline = screen.getByRole("region", { name: "Deployment log" });
    expect(within(inline).getByRole("button", { name: "Select environment" })).toBeVisible();
    await user.click(within(inline).getByRole("button", { name: "Copy log" }));
    await expect(navigator.clipboard.readText()).resolves.toBe("Deployment complete");
    await user.click(within(inline).getByRole("button", { name: "Expand" }));
    const fullscreen = screen.getByRole("dialog", { name: "Deployment log" });
    expect(within(fullscreen).getByRole("button", { name: "Select environment" })).toBeVisible();
    expect(within(fullscreen).getByRole("button", { name: "Copy log" })).toBeVisible();
    await user.click(within(fullscreen).getByRole("button", { name: "Copy log" }));
    await expect(navigator.clipboard.readText()).resolves.toBe("Deployment complete");
    await user.click(within(fullscreen).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(inline).getByRole("button", { name: "Select environment" })).toBeVisible();
  });

  test.each(["scroll", "zoom"] as const)("supplies the active mode after expansion and collapse with %s content", async (expansion) => {
    const user = userEvent.setup();
    render(
      <ContentBlock
        label="Build output"
        expansion={expansion}
        controls={(mode: "inline" | "fullscreen") => <button type="button">{mode} tools</button>}
      >
        <p>Build passed</p>
      </ContentBlock>,
    );

    const inline = screen.getByRole("region", { name: "Build output" });
    expect(within(inline).getByRole("button", { name: "inline tools" })).toBeVisible();
    for (const closeWith of ["button", "escape"] as const) {
      await user.click(within(inline).getByRole("button", { name: "Expand" }));
      const fullscreen = screen.getByRole("dialog", { name: "Build output" });
      expect(within(fullscreen).getByRole("button", { name: "fullscreen tools" })).toBeVisible();
      expect(within(fullscreen).queryByRole("button", { name: "inline tools" })).not.toBeInTheDocument();
      if (closeWith === "button") await user.click(within(fullscreen).getByRole("button", { name: "Close" }));
      else await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(within(inline).getByRole("button", { name: "inline tools" })).toBeVisible();
      expect(within(inline).queryByRole("button", { name: "fullscreen tools" })).not.toBeInTheDocument();
    }
  });

  test("omitting controls preserves caption, copy, and expand/close actions without chart controls", async () => {
    const user = userEvent.setup();
    render(
      <ContentBlock label="Release notes" title="Release notes" metadata={["v2"]} expansion="scroll" actions={[{ kind: "copy", label: "Copy notes", text: "Ready" }]}>
        <p>Ready</p>
      </ContentBlock>,
    );
    const inline = screen.getByRole("region", { name: "Release notes" });
    expect(within(inline).getByText("Release notes")).toBeVisible();
    expect(within(inline).getByText("v2")).toBeVisible();
    expect(within(inline).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Copy notes", "Expand"]);
    await user.click(within(inline).getByRole("button", { name: "Expand" }));
    const fullscreen = screen.getByRole("dialog", { name: "Release notes" });
    expect(within(fullscreen).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Copy notes", "Close"]);
    await user.click(within(fullscreen).getByRole("button", { name: "Copy notes" }));
    await expect(navigator.clipboard.readText()).resolves.toBe("Ready");
    await user.click(within(fullscreen).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
