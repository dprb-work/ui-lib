import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { BarChart3, Pin, RefreshCw, SlidersHorizontal } from "lucide-react";
import { describe, expect, test, vi } from "vitest";

import { ContentBlock, type ContentBlockAction, type ContentBlockProps } from "./ContentBlock";

const content = "Revenue grew 12% quarter over quarter.";

function Block(props: Partial<ContentBlockProps>) {
  return (
    <ContentBlock label="Quarterly revenue" title="Revenue" {...props}>
      <p>{content}</p>
    </ContentBlock>
  );
}

async function expand(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Expand" }));
  return screen.getByRole("dialog", { name: "Quarterly revenue" });
}

describe("ContentBlock container", () => {
  test("renders a region named by label with the caption and the consumer's section props", () => {
    render(<Block id="revenue-block" className="consumer-block" icon={<BarChart3 aria-hidden />} metadata={["Q3 2026"]} />);

    const region = screen.getByRole("region", { name: "Quarterly revenue" });
    expect(region.tagName).toBe("SECTION");
    expect(region).toHaveAttribute("id", "revenue-block");
    expect(region).toHaveClass("consumer-block");
    expect(within(region).getByText("Revenue")).toBeVisible();
    expect(within(region).getByText("Q3 2026")).toBeVisible();
    expect(within(region).getByText(content)).toBeVisible();
  });

  test("button actions call onSelect once and expose pressed and disabled states", async () => {
    const user = userEvent.setup();
    const filter = vi.fn();
    const refresh = vi.fn();
    render(
      <Block
        actions={[
          { kind: "button", label: "Filter", icon: <SlidersHorizontal />, onSelect: filter },
          { kind: "button", label: "Pin", icon: <Pin />, onSelect: () => {}, pressed: true },
          { kind: "button", label: "Refresh", icon: <RefreshCw />, onSelect: refresh, disabled: true },
        ]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Filter" }));
    expect(filter).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Pin" })).toHaveAttribute("aria-pressed", "true");
    const disabled = screen.getByRole("button", { name: "Refresh" });
    expect(disabled).toBeDisabled();
    await user.click(disabled);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("copy action writes its text to the clipboard and reports Copied", async () => {
    const user = userEvent.setup();
    render(<Block actions={[{ kind: "copy", label: "Copy data", text: "Q3,1.2M" }]} />);

    await user.click(screen.getByRole("button", { name: "Copy data" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeVisible();
    await expect(navigator.clipboard.readText()).resolves.toBe("Q3,1.2M");
  });

  test("offers no Expand control without expansion", () => {
    render(<Block actions={[{ kind: "copy", label: "Copy data", text: "Q3" }]} />);
    expect(screen.getByRole("button", { name: "Copy data" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Expand" })).not.toBeInTheDocument();
  });

  test("Expand opens a dialog named by label with Close, the actions, and the content; the inline copy stays in place but inert", async () => {
    // GIVEN
    const user = userEvent.setup();
    render(<Block expansion="scroll" actions={[{ kind: "copy", label: "Copy data", text: "Q3" }]} />);
    const inline = within(screen.getByRole("region", { name: "Quarterly revenue" })).getByText(content);

    // WHEN
    const dialog = await expand(user);

    // THEN
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: "Expand" })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Copy data" })).toBeVisible();
    expect(within(dialog).getByText(content)).toBeVisible();
    expect(inline, "the inline copy keeps its place on the page").toBeInTheDocument();
    expect(dialog).not.toContainElement(inline);
    expect(inline.closest("[inert]"), "the inline copy cannot be focused or read while expanded").not.toBeNull();

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Quarterly revenue" })).not.toBeInTheDocument());
    expect(inline.closest("[inert]"), "closing makes the inline copy interactive again").toBeNull();
  });

  test.each([
    ["the Close button", (user: UserEvent) => user.click(screen.getByRole("button", { name: "Close" }))],
    ["one Escape", (user: UserEvent) => user.keyboard("{Escape}")],
  ])("%s closes the dialog and returns focus to Expand", async (_, close) => {
    const user = userEvent.setup();
    render(<Block expansion="zoom" />);

    await expand(user);
    await close(user);
    // Closing may settle asynchronously (history traversal, focus restoration), so wait for the end state.
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Quarterly revenue" })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: "Expand" })).toHaveFocus());
  });

  test("Close restores the inline block without an unhandled rejection when the browser aborts the morph", async () => {
    // GIVEN
    const user = userEvent.setup();
    render(<Block expansion="scroll" />);
    const dialog = await expand(user);
    const original = Object.getOwnPropertyDescriptor(document, "startViewTransition");
    let aborted = false;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("CSS", { ...globalThis.CSS, supports: () => true });
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: (options: Parameters<Document["startViewTransition"]>[0]) => {
        const updateCallbackDone = Promise.resolve().then(typeof options === "function" ? options : options?.update);
        // The browser rejects ready after updating the DOM. Leave any leaked rejection to Vitest.
        const ready = updateCallbackDone.then(() => {
          aborted = true;
          throw new DOMException("Transition aborted", "InvalidStateError");
        });
        return { ready, updateCallbackDone, finished: updateCallbackDone, skipTransition: vi.fn() };
      },
    });
    try {
      // WHEN
      await user.click(within(dialog).getByRole("button", { name: "Close" }));

      // THEN
      await waitFor(() => expect(screen.getByRole("button", { name: "Expand" })).toHaveFocus());
      expect(aborted).toBe(true);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Quarterly revenue" })).toHaveTextContent(content);
    } finally {
      if (original) Object.defineProperty(document, "startViewTransition", original);
      else Reflect.deleteProperty(document, "startViewTransition");
      vi.unstubAllGlobals();
    }
  });

  test("expanding pushes one history entry and history.back() closes the dialog on the same page", async () => {
    const user = userEvent.setup();
    // Start from a fresh entry so earlier tests' forward entries cannot affect the count.
    window.history.pushState(null, "", window.location.href);
    const entries = window.history.length;
    const page = window.location.href;
    render(<Block expansion="scroll" />);

    await expand(user);
    expect(window.history.length).toBe(entries + 1);
    window.history.back();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Quarterly revenue" })).not.toBeInTheDocument());
    expect(window.location.href).toBe(page);
    expect(screen.getByRole("region", { name: "Quarterly revenue" })).toHaveTextContent(content);
  });

  test("Back after remount with persisted expanded state closes only the newest fullscreen entry", async () => {
    const user = userEvent.setup();
    const originalPage = window.location.href;
    const originalState: unknown = window.history.state;
    window.history.pushState(null, "", "/page");
    const previousMount = render(<Block expansion="scroll" />);

    try {
      await expand(user);
      // Reuse the opaque state actually persisted by Expand, as a reload would.
      const persistedState: unknown = window.history.state;
      previousMount.unmount();
      window.history.replaceState(null, "", "/before");
      window.history.pushState(persistedState, "", "/page");
      const freshMount = render(<Block expansion="scroll" />);

      try {
        await expand(user);
        window.history.back();
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Quarterly revenue" })).not.toBeInTheDocument());
        // Drain queued history tasks after React restores the inline view, so a second
        // unintended traversal cannot pass a transient same-route assertion.
        // ES2022 does not provide Promise.withResolvers.
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        expect(window.location.pathname, "Back closes fullscreen without consuming the previous route").toBe("/page");
        expect(screen.getByRole("region", { name: "Quarterly revenue" })).toHaveTextContent(content);
      } finally {
        freshMount.unmount();
      }
    } finally {
      previousMount.unmount();
      window.history.replaceState(originalState, "", originalPage);
    }
  });

  test("expanded zoom controls precede the normal actions and Close", async () => {
    const user = userEvent.setup();
    const actions: ContentBlockAction[] = [{ kind: "copy", label: "Copy data", text: "Q3" }];
    const { unmount } = render(<Block expansion="scroll" actions={actions} />);

    const scrollDialog = await expand(user);
    expect(within(scrollDialog).queryByRole("button", { name: "Zoom in" })).not.toBeInTheDocument();
    unmount();

    render(<Block expansion="zoom" actions={actions} />);
    expect(screen.queryByRole("button", { name: "Zoom in" })).not.toBeInTheDocument();
    const dialog = await expand(user);
    const names = ["Zoom in", "Zoom out", "Reset view", "Copy data", "Close"];
    const controls = names.map((name) => within(dialog).getByRole("button", { name }));
    const documentOrder = [...controls]
      .sort((first, second) => (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map((control) => names[controls.indexOf(control)]);
    expect(documentOrder).toEqual(names);
    expect(within(dialog).queryByRole("button", { name: "Click to zoom" })).not.toBeInTheDocument();
  });

  test("zoom buttons select mutually exclusive viewport directions without changing the view", async () => {
    const user = userEvent.setup();
    render(<Block expansion="zoom" />);
    const dialog = await expand(user);
    const zoomIn = within(dialog).getByRole("button", { name: "Zoom in" });
    const zoomOut = within(dialog).getByRole("button", { name: "Zoom out" });
    const reset = within(dialog).getByRole("button", { name: "Reset view" });

    expect(reset).toBeDisabled();
    await user.click(zoomIn);
    expect(zoomIn).toHaveAttribute("aria-pressed", "true");
    expect(zoomOut).toHaveAttribute("aria-pressed", "false");
    expect(reset).toBeDisabled();
    await user.click(zoomOut);
    expect(zoomOut).toHaveAttribute("aria-pressed", "true");
    expect(zoomIn).toHaveAttribute("aria-pressed", "false");
    expect(reset).toBeDisabled();
  });
});
