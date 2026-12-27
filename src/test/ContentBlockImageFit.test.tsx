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
  test("opens without a Fit image toggle and keeps zoom controls available", async () => {
    // GIVEN
    const user = userEvent.setup();
    render(<ImageBlock />);

    // WHEN
    await user.click(screen.getByRole("button", { name: "Expand" }));

    // THEN
    const dialog = screen.getByRole("dialog", { name: "Pipeline image" });
    expect(within(dialog).queryByRole("button", { name: "Fit image" })).not.toBeInTheDocument();
    for (const name of ["Zoom in", "Zoom out", "Reset view", "Close"]) {
      expect(within(dialog).getByRole("button", { name })).toBeVisible();
    }
  });

  test("resets zoom back to the initially fitted view", async () => {
    // GIVEN
    const user = userEvent.setup();
    render(<ImageBlock />);
    await user.click(screen.getByRole("button", { name: "Expand" }));
    const dialog = screen.getByRole("dialog", { name: "Pipeline image" });
    const reset = within(dialog).getByRole("button", { name: "Reset view" });
    expect(reset).toBeDisabled();

    // WHEN
    await user.keyboard("+");
    await waitFor(() => expect(reset).toBeEnabled());
    await user.click(reset);

    // THEN
    expect(reset).toBeDisabled();
    expect(within(dialog).queryByRole("button", { name: "Fit image" })).not.toBeInTheDocument();
  });

  test.each(["scroll", "zoom"] as const)("does not offer Fit image for %s expansion even with image content", async (expansion) => {
    const user = userEvent.setup();
    // GIVEN
    render(<ImageBlock expansion={expansion} />);
    // WHEN
    await user.click(screen.getByRole("button", { name: "Expand" }));
    const dialog = screen.getByRole("dialog", { name: "Pipeline image" });
    // THEN
    expect(within(dialog).getByRole("img", { name: "Pipeline diagram" })).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: "Fit image" })).not.toBeInTheDocument();
  });
});
