import type { Meta, StoryObj } from "@storybook/react-vite";

import patch from "../../test/fixtures/report-change.patch?raw";
import { ChatPresentationProvider } from "./ChatPresentation";
import { DiffViewer } from "./DiffViewer";

const meta = {
  title: "Chat/Content/DiffViewer",
  component: DiffViewer,
  parameters: { layout: "padded" },
  args: { patch },
} satisfies Meta<typeof DiffViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unified: Story = {};

export const Wrapped: Story = {
  render: (args) => (
    <ChatPresentationProvider wrapText>
      <DiffViewer {...args} />
    </ChatPresentationProvider>
  ),
};
