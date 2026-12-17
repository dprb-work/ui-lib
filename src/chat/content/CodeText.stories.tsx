import type { Meta, StoryObj } from "@storybook/react-vite";

import { CodeText } from "./CodeText";

const meta = {
  title: "Chat/Content/CodeText",
  component: CodeText,
  parameters: { layout: "padded" },
  args: {
    code: 'export async function readSource(path: string) {\n  const response = await fetch(`/files/${encodeURIComponent(path)}`);\n  if (!response.ok) throw new Error("Source unavailable");\n  return response.text();\n}\n',
    language: "typescript",
    "aria-label": "File reader source",
  },
} satisfies Meta<typeof CodeText>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Source: Story = {};

export const Wrapped: Story = {
  args: {
    code: 'const sourcePath = "src/features/files/SourcePreviewWithAnIntentionallyLongFilename.tsx";\nexport { sourcePath };',
    language: "typescript",
    startLine: 40,
    wrap: true,
  },
};
