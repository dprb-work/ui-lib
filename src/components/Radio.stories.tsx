import type { Meta, StoryObj } from "@storybook/react-vite";

import { RadioGroup } from "./Radio";

const options = [
  { value: "link", label: "Private link" },
  { value: "file", label: "Download" },
  { value: "archive", label: "Archive", disabled: true },
];
const meta = {
  title: "Components/RadioGroup",
  component: RadioGroup,
  parameters: { layout: "padded" },
  args: { label: "Report delivery", options },
} satisfies Meta<typeof RadioGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <div className="grid max-w-sm gap-6">
      <RadioGroup label="Report delivery" options={options} defaultValue="link" />
      <RadioGroup label="Unavailable delivery" options={options} defaultValue="file" disabled />
    </div>
  ),
  globals: { theme: "light" },
};
export const StatesDark: Story = { ...States, globals: { theme: "dark" } };
