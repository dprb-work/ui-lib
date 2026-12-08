import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "./Button";
import { Dialog } from "./Interactions";

function NavigationDrawer({ cancelDefaultFocus }: { cancelDefaultFocus: boolean }) {
  const [open, setOpen] = useState(false);
  const searchRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex flex-wrap gap-3 p-4">
      <Button ref={searchRef} variant="secondary">Search pages</Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Navigation"
        trigger={<Button variant="secondary">Open navigation</Button>}
        onCloseAutoFocus={(event: Event) => {
          if (cancelDefaultFocus) event.preventDefault();
          searchRef.current?.focus();
        }}
        unstyled
        overlayClassName="fixed inset-0 z-40 bg-black/60"
        contentClassName="fixed inset-y-0 left-0 z-50 flex w-80 max-w-full flex-col gap-6 overflow-auto bg-ui-surface p-5 text-ui-surface-foreground shadow-2xl outline-hidden"
        titleClassName="m-0 text-lg font-semibold"
      >
        {(close) => <Button variant="secondary" onClick={close}>Close navigation</Button>}
      </Dialog>
    </div>
  );
}

const meta = {
  title: "Components/Dialog/Close focus",
  component: NavigationDrawer,
  parameters: { layout: "fullscreen" },
  args: { cancelDefaultFocus: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Open navigation" });
    const search = canvas.getByRole("button", { name: "Search pages" });
    const focusTarget = args.cancelDefaultFocus ? search : trigger;

    // Both close routes return focus, and the same drawer can be reopened.
    for (const closeWith of ["button", "Escape"] as const) {
      await userEvent.click(trigger);
      const dialog = await body.findByRole("dialog", { name: "Navigation" });
      await expect(dialog).toBeVisible();
      await waitFor(() => expect(dialog.contains(canvasElement.ownerDocument.activeElement)).toBe(true));

      if (closeWith === "button") {
        await userEvent.click(within(dialog).getByRole("button", { name: "Close navigation" }));
      } else {
        await userEvent.keyboard("{Escape}");
      }

      await waitFor(() => expect(body.queryByRole("dialog", { name: "Navigation" })).not.toBeInTheDocument());
      await waitFor(() => expect(focusTarget).toHaveFocus());
    }

    await expect(trigger).toBeEnabled();
  },
} satisfies Meta<typeof NavigationDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CustomCloseFocus: Story = {
  name: "Custom close focus",
};

export const NonCancellingCloseFocus: Story = {
  name: "Non-cancelling close focus",
  args: { cancelDefaultFocus: false },
};
