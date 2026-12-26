import type { Meta, StoryObj } from "@storybook/react-vite";
import type {} from "@vitest/browser-playwright";
import { Copy, Search } from "lucide-react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { CopyButton, Tooltip, TooltipProvider } from "./Interactions";

const meta = {
  title: "Components/Tooltip",
  parameters: { layout: "centered" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Tooltip label="Inspect the current selection" delayDuration={0}>
      <Button>Inspect</Button>
    </Tooltip>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole("button", { name: "Inspect" }));
    await expect(await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Inspect the current selection" })).toHaveAttribute("data-side", "bottom");
  },
};

export const CustomArrow: Story = {
  render: () => (
    <Tooltip label="Custom arrow presentation" delayDuration={0} arrowClassName="fill-ui-foreground">
      <Button>With arrow</Button>
    </Tooltip>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole("button", { name: "With arrow" }));
    const tooltip = await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Custom arrow presentation" });
    await waitFor(() => expect(tooltip).toHaveStyle({ opacity: "1" }));
    await expect(tooltip).toBeVisible();
  },
};

export const Optional: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Button tooltip="Save the current draft">Save</Button>
      <Button tooltip={false}>No tooltip</Button>
      <Tooltip label={false}>
        <Button>Direct child</Button>
      </Tooltip>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole("button", { name: "Save" }));
    const tooltip = await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Save the current draft" });
    await waitFor(() => expect(tooltip).toHaveStyle({ opacity: "1" }));
    await expect(tooltip).toBeVisible();
    await userEvent.unhover(canvas.getByRole("button", { name: "Save" }));
    await userEvent.hover(canvas.getByRole("button", { name: "No tooltip" }));
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).queryByRole("tooltip")).not.toBeInTheDocument());
  },
};

export const AccessibleLabelFallback: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <IconButton label="Search">
        <Search aria-hidden="true" />
      </IconButton>
      <IconButton label="Copy permalink" tooltip={false}>
        <Copy aria-hidden="true" />
      </IconButton>
      <CopyButton text="https://example.test/reviews/42" label="Copy review link" />
      <CopyButton text="https://example.test/reviews/42" label="Copy without a tooltip" tooltip={false} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole("button", { name: "Search" }));
    const tooltip = await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Search" });
    await waitFor(() => expect(tooltip).toHaveStyle({ opacity: "1" }));
    await expect(tooltip).toBeVisible();
  },
};

export const ProviderDefaults: Story = {
  render: () => (
    <TooltipProvider delayDuration={0} className="border-ui-accent bg-ui-accent text-ui-on-accent">
      <Button tooltip="Configured by the application provider">Provider style</Button>
    </TooltipProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole("button", { name: "Provider style" }));
    await expect(await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Configured by the application provider" })).toHaveAttribute("data-side", "bottom");
  },
};

export const NearBottomCollision: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="flex h-[calc(100dvh-1rem)] items-end justify-center p-4">
      <Tooltip label="Flips above when the bottom edge has no room" delayDuration={0}>
        <Button>Near bottom edge</Button>
      </Tooltip>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole("button", { name: "Near bottom edge" }));
    await expect(await within(canvasElement.ownerDocument.body).findByRole("tooltip", { name: "Flips above when the bottom edge has no room" })).toHaveAttribute("data-side", "top");
  },
};

export const ReducedMotionKeyboardFocus: Story = {
  ...Optional,
  // Browser-runner media emulation is not a catalog example.
  tags: ["!dev", "!autodocs"],
  play: async ({ canvasElement }) => {
    // Browser-runner APIs must not load with the static catalog.
    const { cdp } = await import("@vitest/browser/context");
    const session = cdp();
    await session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    try {
      await expect(window.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(true);
      await userEvent.tab();
      await expect(within(canvasElement).getByRole("button", { name: "Save" })).toHaveFocus();
      // No findByRole or waitFor: keyboard help must already be visible.
      const tooltip = within(canvasElement.ownerDocument.body).getByRole("tooltip", { name: "Save the current draft" });
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toHaveStyle({ opacity: "1", animationName: "none" });
      await expect(tooltip.getAnimations({ subtree: true })).toEqual([]);
    } finally {
      await session.send("Emulation.setEmulatedMedia", { features: [] });
    }
  },
};

const storageReadout = (
  <span className="grid gap-0.5">
    <span className="font-medium">Workspace storage</span>
    <span>Documents 41.2 GB</span>
    <span>Media 28.5 GB</span>
    <span>Backups 12.3 GB</span>
  </span>
);

export const DataReadout: Story = {
  render: () => (
    <Tooltip size="data" label={storageReadout}>
      <Button>Storage 82%</Button>
    </Tooltip>
  ),
  play: async ({ canvasElement }) => {
    // GIVEN
    const trigger = within(canvasElement).getByRole("button", { name: "Storage 82%" });

    // WHEN
    await userEvent.tab();
    await expect(trigger).toHaveFocus();

    // THEN no findByRole: keyboard focus opens the readout without the hover delay.
    const readout = within(canvasElement.ownerDocument.body).getByRole("tooltip", { name: /Workspace storage/ });
    const style = getComputedStyle(readout);
    await expect(["left", "start"], "data readouts are left-aligned").toContain(style.textAlign);
    await expect(style.fontVariantNumeric, "data readouts use tabular numbers").toContain("tabular-nums");
    await waitFor(() => expect(readout).toHaveStyle({ opacity: "1" }));
    await expect(readout).toBeVisible();
    await expect(readout).toHaveAttribute("data-side", "bottom");
    const gap = readout.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom;
    await expect(Math.abs(gap - 4), `the readout sits 4 px below its trigger (${gap} px)`).toBeLessThanOrEqual(1);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).queryByRole("tooltip")).not.toBeInTheDocument());
  },
};
