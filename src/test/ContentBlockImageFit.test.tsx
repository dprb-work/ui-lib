import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { ContentBlock, Image, type ContentBlockExpansion } from "../index";
import imageUrl from "./fixtures/content-block-image.svg";

function ImageBlock({ expansion = "image" }: { expansion?: ContentBlockExpansion }) {
  return (
    <ContentBlock label="Pipeline image" title="Pipeline image" expansion={expansion}>
      <Image src={imageUrl} alt="Pipeline diagram" tooltip={false} width={120} height={60} />
    </ContentBlock>
  );
}

describe("ContentBlock image expansion", () => {
  test("offers Fit image only in the expanded image view, off initially, alongside zoom", async () => {
    const user = userEvent.setup();
    render(<ImageBlock />);
    expect(screen.queryByRole("button", { name: "Fit image" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Expand" }));
    const dialog = screen.getByRole("dialog", { name: "Pipeline image" });
    const fit = within(dialog).getByRole("button", { name: "Fit image" });
    expect(fit).toHaveAttribute("aria-pressed", "false");
    for (const name of ["Zoom in", "Zoom out", "Reset view", "Close"]) {
      expect(within(dialog).getByRole("button", { name })).toBeVisible();
    }

    fit.focus();
    await user.keyboard(" ");
    expect(fit).toHaveAttribute("aria-pressed", "true");
    await user.keyboard(" ");
    expect(fit).toHaveAttribute("aria-pressed", "false");
  });

  test("turning fit on resets an already zoomed view", async () => {
    const user = userEvent.setup();
    render(<ImageBlock />);
    await user.click(screen.getByRole("button", { name: "Expand" }));
    const dialog = screen.getByRole("dialog", { name: "Pipeline image" });
    const reset = within(dialog).getByRole("button", { name: "Reset view" });
    expect(reset).toBeDisabled();

    await user.keyboard("+");
    await waitFor(() => expect(reset).toBeEnabled());
    await user.click(within(dialog).getByRole("button", { name: "Fit image" }));
    expect(reset).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Fit image" })).toHaveAttribute("aria-pressed", "true");
  });

  test.each(["scroll", "zoom"] as const)("does not offer Fit image for %s expansion even with image content", async (expansion) => {
    const user = userEvent.setup();
    render(<ImageBlock expansion={expansion} />);
    await user.click(screen.getByRole("button", { name: "Expand" }));
    const dialog = screen.getByRole("dialog", { name: "Pipeline image" });
    expect(within(dialog).getByRole("img", { name: "Pipeline diagram" })).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: "Fit image" })).not.toBeInTheDocument();
  });
});
