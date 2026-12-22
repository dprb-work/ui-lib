import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { OverlayLayer, Popover, PopoverContent, PopoverTrigger, PortalProvider } from "../index";

function FilterPopover({ name, portalContainer }: { name: string; portalContainer?: HTMLElement }) {
  return (
    <Popover>
      <PopoverTrigger asChild><button type="button">{name}</button></PopoverTrigger>
      <PopoverContent aria-label={name} portalContainer={portalContainer} onInteractOutside={(event) => event.preventDefault()}>
        Filter options
      </PopoverContent>
    </Popover>
  );
}

describe("OverlayLayer", () => {
  test("keeps disclosed content in one trailing layer in opening order", async () => {
    // GIVEN
    const { container } = render(
      <OverlayLayer>
        <FilterPopover name="Project filters" />
        <FilterPopover name="Owner filters" />
      </OverlayLayer>,
    );
    const layer = container.querySelector(".ui-overlay-layer");
    expect(layer).not.toBeNull();
    expect(container.querySelectorAll(".ui-overlay-layer")).toHaveLength(1);
    expect(container.lastElementChild).toBe(layer);

    // WHEN
    // Open in reverse declaration order so a source-ordered implementation cannot pass.
    await userEvent.click(screen.getByRole("button", { name: "Owner filters" }));
    await userEvent.click(screen.getByRole("button", { name: "Project filters" }));

    // THEN
    const first = screen.getByRole("dialog", { name: "Owner filters" });
    const last = screen.getByRole("dialog", { name: "Project filters" });
    expect(layer).toContainElement(first);
    expect(layer).toContainElement(last);
    expect(first.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test.each(["provider", "explicit"] as const)("honors the %s portal destination over the surrounding layer", async (destination) => {
    // GIVEN
    const providerContainer = document.createElement("div");
    const explicitContainer = document.createElement("div");
    const target = destination === "explicit" ? explicitContainer : providerContainer;
    render(
      <OverlayLayer>
        <PortalProvider container={providerContainer}>
          <FilterPopover name="Project filters" portalContainer={destination === "explicit" ? explicitContainer : undefined} />
        </PortalProvider>
      </OverlayLayer>,
    );

    // WHEN
    await userEvent.click(screen.getByRole("button", { name: "Project filters" }));

    // THEN
    expect(target).toContainElement(within(target).getByRole("dialog", { name: "Project filters" }));
  });
});
