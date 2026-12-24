import { render, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { AssistantMarkdown } from "../../chat";

// This file holds one case so no earlier render in the module graph has loaded KaTeX.
test("AssistantMarkdown loads KaTeX for math fences without $ and shows plain TeX until then", async () => {
  // GIVEN
  const backtick = String.raw`\int_0^1 x\,dx`;
  const tilde = String.raw`\sum_{k=1}^n k`;
  const content = `Area:\n\n\`\`\`math\n${backtick}\n\`\`\`\n\nTotal:\n\n~~~math\n${tilde}\n~~~`;
  // WHEN
  const { container } = render(<AssistantMarkdown content={content} />);
  // THEN
  expect(container).toHaveTextContent(backtick);
  expect(container).toHaveTextContent(tilde);
  // A code-block card carries a pre, a code element and its copy button.
  expect(container.querySelector("pre, code, button, .katex")).toBeNull();
  await waitFor(() => {
    expect(container.querySelectorAll(".katex-display")).toHaveLength(2);
  });
  expect(container.querySelector("pre, code, button")).toBeNull();
});
