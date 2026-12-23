import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { SelectInput, TextareaInput, TextInput } from "./Inputs";

const meta = {
  title: "Components/Inputs",
  component: TextInput,
  parameters: { layout: "padded" },
} satisfies Meta<typeof TextInput>;

export default meta;
type Story = StoryObj<typeof meta>;

function SearchInputStates() {
  return (
    <div className="grid w-72 max-w-full gap-5 text-sm text-ui-foreground">
      <label className="grid gap-1">
        Search repositories
        <TextInput type="search" placeholder="Name or owner" />
      </label>
      <label className="grid gap-1">
        Search with an error
        <TextInput
          type="search"
          defaultValue="a"
          error="Enter at least two characters."
          aria-describedby="search-hint"
        />
        <span id="search-hint" className="text-xs text-ui-muted-foreground">Searches repository names and owners.</span>
      </label>
      <label className="grid gap-1 text-ui-muted-foreground">
        Disabled search
        <TextInput type="search" disabled defaultValue="Archived" />
      </label>
    </div>
  );
}

export const SearchStates: Story = {
  render: () => <SearchInputStates />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("searchbox", { name: "Search repositories" });

    await userEvent.click(input);
    await expect(input).toHaveFocus();
  },
};

export const SearchStatesDark: Story = {
  ...SearchStates,
  globals: { theme: "dark" },
  parameters: { backgrounds: { default: "dark" } },
};

export const NarrowSearch: Story = {
  render: () => (
    <div className="w-48 max-w-full">
      <label className="grid gap-1 text-sm">
        Search repositories
        <TextInput type="search" placeholder="Name or owner" />
      </label>
    </div>
  ),
};

export const TextareaStates: Story = {
  globals: { theme: "light" },
  render: () => (
    <div className="grid w-72 max-w-full gap-5 text-sm text-ui-foreground">
      <label className="grid gap-1">
        Review notes
        <TextareaInput defaultValue="Check the composer controls." />
      </label>
      <label className="grid gap-1">
        Additional notes
        <TextareaInput appearance="box" defaultValue="Keep keyboard access." />
      </label>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // GIVEN
    for (const name of ["Review notes", "Additional notes"]) {
      const field = canvas.getByRole("textbox", { name });
      await expect(getComputedStyle(field).resize, "Base textareas have no manual resize handle").toBe("none");
      const initialHeight = field.getBoundingClientRect().height;
      // WHEN
      await userEvent.clear(field);
      await userEvent.type(field, "Check search\nCheck editing\nCheck focus\nCheck errors\nCheck actions\nCheck submission\nCheck wrapping\nCheck growth");
      // THEN
      await expect(field.getBoundingClientRect().height, "Content sizing remains available without manual resizing").toBeGreaterThan(initialHeight);
    }
  },
};

export const TextareaStatesDark: Story = {
  ...TextareaStates,
  globals: { theme: "dark" },
};

export const InlineSelect: Story = {
  render: () => (
    <p className="max-w-lg text-sm">
      Show activity from the{" "}
      <SelectInput appearance="line" label="Activity time range" defaultValue="month" options={[{ value: "week", label: "last 7 days" }, { value: "month", label: "last 30 days" }]} />{" "}
      for all projects.
    </p>
  ),
};

export const InlineSelectDark: Story = { ...InlineSelect, globals: { theme: "dark" } };
