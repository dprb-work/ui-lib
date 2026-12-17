import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import { CodeBlock } from "./CodeBlock";

const meta = {
  title: "Chat/Content/CodeBlock",
  component: CodeBlock,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Source: Story = {
  args: {
    code: 'const response = await fetch("/api/files");\nconst files = await response.json();\nconsole.log(files);',
    language: "typescript",
    filename: "list-files.ts",
  },
};

export const FileNavigation: Story = {
  args: {
    code: 'export function readSource(path: string) {\n  return fetch(`/files/${encodeURIComponent(path)}`);\n}',
    language: "typescript",
    path: "src/features/files/readSource.ts",
    startLine: 40,
    endLine: 42,
    revision: "reviewed",
    onNavigate: fn(),
  },
};

export const StructuredData: Story = {
  args: {
    data: {
      path: "src/features/files/readSource.ts",
      revision: "reviewed",
      lines: { start: 40, end: 42 },
      available: true,
    },
  },
};
