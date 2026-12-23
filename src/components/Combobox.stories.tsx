import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { Combobox } from "./Combobox";

const options = [
  { value: "summary", label: "Summary" },
  { value: "details", label: "Details", detail: "28 rows" },
  { value: "archive", label: "Archive of quarterly finance reviews and supplier contracts", detail: "31 rows" },
];
const meta = {
  title: "Components/Combobox",
  component: Combobox,
  parameters: { layout: "padded" },
  args: { label: "Report section", options, value: "summary", onValueChange: () => undefined },
} satisfies Meta<typeof Combobox>;
export default meta;
type Story = StoryObj<typeof meta>;

function SectionPicker() {
  const [value, setValue] = useState("summary");
  return <Combobox label="Report section" options={options} value={value} onValueChange={setValue} />;
}

export const States: Story = { render: () => <SectionPicker />, globals: { theme: "light" } };
export const StatesDark: Story = { ...States, globals: { theme: "dark" } };
export const Empty: Story = {
  render: () => <Combobox label="Report section" options={[]} value="" onValueChange={() => undefined} placeholder="Choose a section" emptyText="No sections available." />,
};
