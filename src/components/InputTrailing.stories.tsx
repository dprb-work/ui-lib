import type { Meta, StoryObj } from "@storybook/react-vite";
import type {} from "@vitest/browser-playwright";
import { Paperclip, X } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ComposerInput } from "../chat/composer/ComposerInput";
import { IconButton } from "./IconButton";
import { TextareaInput, TextInput } from "./Inputs";

type StoryArgs = { width: 390 | 1440 };
const edgeTolerance = 1;

function TrailingInputs() {
  const [query, setQuery] = useState("ui-lib");
  const [notes, setNotes] = useState("Check the input controls.");
  const [message, setMessage] = useState("");
  const [context, setContext] = useState(false);
  const [sent, setSent] = useState("");

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 text-sm text-ui-foreground">
      <div className="grid gap-1">
        <label htmlFor="trailing-query">Search repositories</label>
        <TextInput
          id="trailing-query"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          trailing={<IconButton label="Clear search" size="input" onClick={() => setQuery("")}><X aria-hidden="true" /></IconButton>}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor="trailing-tall">Repository name</label>
        <TextInput
          id="trailing-tall"
          className="h-14 text-lg"
          defaultValue="ui-lib"
          trailing={<IconButton label="Attach repository context" size="input" onClick={() => setContext(true)}><Paperclip aria-hidden="true" /></IconButton>}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor="trailing-notes">Review notes</label>
        <TextareaInput
          id="trailing-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          trailing={<IconButton label="Clear notes" size="input" onClick={() => setNotes("")}><X aria-hidden="true" /></IconButton>}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor="trailing-disabled">Unavailable repository</label>
        <TextInput
          id="trailing-disabled"
          defaultValue="Archived repository"
          disabled
          trailing={<IconButton label="Clear unavailable repository" size="input" disabled><X aria-hidden="true" /></IconButton>}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor="trailing-message">Message</label>
        <ComposerInput
          id="trailing-message"
          value={message}
          onValueChange={setMessage}
          onSubmit={setSent}
          commands={[{ name: "review", description: "Review the current change" }]}
          skills={[]}
          trailing={<IconButton label="Attach message context" size="input" onClick={() => setContext(true)}><Paperclip aria-hidden="true" /></IconButton>}
        />
        <output aria-label="Attached context" className="text-xs text-ui-muted-foreground">{context ? "Repository context attached" : "No context attached"}</output>
        <output aria-label="Sent message" className="whitespace-pre-wrap text-xs text-ui-muted-foreground">{sent ? `Sent: ${sent}` : "No message sent"}</output>
      </div>
    </div>
  );
}

function expectEditingSpace(field: HTMLElement, button: HTMLElement) {
  const fieldRect = field.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();
  const style = getComputedStyle(field);
  const editingRight = fieldRect.right - Number.parseFloat(style.paddingRight) - Number.parseFloat(style.borderRightWidth);
  expect(editingRight, "Editable text ends before the trailing action").toBeLessThanOrEqual(buttonRect.left + edgeTolerance);
  expect(fieldRect.width, "The field retains editing space").toBeGreaterThan(0);
  expect(Math.abs(buttonRect.top - fieldRect.top), "The action starts at the field's top edge").toBeLessThanOrEqual(edgeTolerance);
  expect(Math.abs(buttonRect.bottom - fieldRect.bottom), "The action stretches to the field's bottom edge").toBeLessThanOrEqual(edgeTolerance);
  const icon = button.querySelector("svg");
  if (!icon) throw new Error("The example action must have a visible icon");
  const iconRect = icon.getBoundingClientRect();
  expect(iconRect.width).toBeGreaterThan(0);
  expect(iconRect.height).toBeGreaterThan(0);
  expect(iconRect.left).toBeGreaterThanOrEqual(buttonRect.left);
  expect(iconRect.right).toBeLessThanOrEqual(buttonRect.right);
  expect(iconRect.top).toBeGreaterThanOrEqual(buttonRect.top);
  expect(iconRect.bottom).toBeLessThanOrEqual(buttonRect.bottom);
  return iconRect.height;
}

const meta = {
  title: "Components/Inputs/Trailing actions",
  parameters: {
    layout: "padded",
    viewport: {
      options: {
        phone: { name: "Phone", styles: { width: "390px", height: "844px" } },
        wide: { name: "Desktop", styles: { width: "1440px", height: "900px" } },
      },
    },
  },
  args: { width: 390 },
  render: () => <TrailingInputs />,
  play: async ({ canvasElement, args }) => {
    // Ordinary Storybook uses its viewport toolbar; Vitest drives the real browser.
    if (import.meta.env.MODE === "test") {
      const { page } = await import("@vitest/browser/context");
      await page.viewport(args.width, 900);
    }
    const canvas = within(canvasElement);
    const search = canvas.getByRole("searchbox", { name: "Search repositories" });
    const clearSearch = canvas.getByRole("button", { name: "Clear search" });
    const tall = canvas.getByRole("textbox", { name: "Repository name" });
    const attachRepository = canvas.getByRole("button", { name: "Attach repository context" });
    const notes = canvas.getByRole("textbox", { name: "Review notes" });
    const clearNotes = canvas.getByRole("button", { name: "Clear notes" });
    const message = canvas.getByRole("textbox", { name: "Message" });
    const attachMessage = canvas.getByRole("button", { name: "Attach message context" });
    await waitFor(() => {
      const smallIcon = expectEditingSpace(search, clearSearch);
      const largeIcon = expectEditingSpace(tall, attachRepository);
      expect(largeIcon, "Input-sized icons scale with a taller field").toBeGreaterThan(smallIcon);
      expectEditingSpace(notes, clearNotes);
      expectEditingSpace(message, attachMessage);
    });
    const initialHeight = notes.getBoundingClientRect().height;
    await userEvent.clear(notes);
    await userEvent.type(notes, "Check search\nCheck editing\nCheck focus\nCheck errors\nCheck actions\nCheck submission\nCheck wrapping\nCheck growth");
    await waitFor(() => {
      expect(notes.getBoundingClientRect().height, "Notes grow with multiline content").toBeGreaterThan(initialHeight);
      expectEditingSpace(notes, clearNotes);
    });
    await userEvent.click(clearSearch);
    await expect(search).toHaveValue("");
    await userEvent.type(search, "ui-lib");
    await userEvent.click(attachMessage);
    await expect(canvas.getByRole("status", { name: "Attached context" })).toHaveTextContent("Repository context attached");
    await expect(canvas.getByRole("status", { name: "Sent message" })).toHaveTextContent("No message sent");
    await userEvent.type(message, "Review the input changes{Enter}");
    await expect(canvas.getByRole("status", { name: "Sent message" })).toHaveTextContent("Sent: Review the input changes");
    await userEvent.clear(message);
    await userEvent.clear(notes);
    await userEvent.type(notes, "Check the input controls.");
    expect(canvasElement.ownerDocument.documentElement.scrollWidth, "Trailing actions do not force horizontal scrolling").toBeLessThanOrEqual(canvasElement.ownerDocument.documentElement.clientWidth);
  },
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PhoneLight: Story = { globals: { theme: "light", viewport: { value: "phone" } } };
export const PhoneDark: Story = { ...PhoneLight, globals: { theme: "dark", viewport: { value: "phone" } } };
export const DesktopLight: Story = { args: { width: 1440 }, globals: { theme: "light", viewport: { value: "wide" } } };
export const DesktopDark: Story = { ...DesktopLight, globals: { theme: "dark", viewport: { value: "wide" } } };
