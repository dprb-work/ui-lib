import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { SelectInput } from "../index";

const meta = {
  title: "Foundations/Select typography contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CompactAndStandardLineTypography: Story = {
  render: () => <>{(["light", "dark"] as const).map((theme) => (
    <section key={theme} data-theme={theme} aria-label={theme} className="bg-ui-background p-4 text-ui-foreground">
      <p data-testid="larger-paragraph" style={{ fontSize: "24px", lineHeight: "32px" }}>
        Choose <SelectInput appearance="line" density="compact" label="Compact range" defaultValue="week" options={[{ value: "week", label: "Compact value" }]} />
        or <SelectInput appearance="line" density="standard" label="Standard range" defaultValue="week" options={[{ value: "week", label: "Standard value" }]} />.
      </p>
    </section>
  ))}</>,
  play: async ({ canvasElement }) => {
    // GIVEN line selects inside a paragraph larger than compact text
    for (const theme of ["light", "dark"]) {
      const scope = within(canvasElement).getByRole("region", { name: theme });
      const paragraph = within(scope).getByTestId("larger-paragraph");
      const compact = within(within(scope).getByRole("combobox", { name: "Compact range" })).getByText("Compact value");
      const standard = within(within(scope).getByRole("combobox", { name: "Standard range" })).getByText("Standard value");
      // WHEN the browser computes the visible value text's typography
      const paragraphSize = getComputedStyle(paragraph).fontSize;
      // THEN compact retains 12px while standard inherits its surrounding paragraph
      await expect(getComputedStyle(compact).fontSize).toBe("12px");
      await expect(getComputedStyle(standard).fontSize).toBe(paragraphSize);
    }
  },
};
