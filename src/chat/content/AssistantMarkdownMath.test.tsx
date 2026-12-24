import { render, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { AssistantMarkdown } from "../../chat";

// This file holds one case so no earlier render in the module graph has loaded KaTeX.
test("AssistantMarkdown shows math as plain TeX until KaTeX arrives, then renders inline and display math", async () => {
  // GIVEN
  const display = String.raw`\int_0^1 x\,dx`;
  const content = `The area is $a^2$ units.\n\n$$\n${display}\n$$`;
  // WHEN
  const { container } = render(<AssistantMarkdown content={content} />);
  // THEN
  expect(screen.getByText(/^The area is/).textContent).toBe("The area is a^2 units.");
  expect(container).toHaveTextContent(display);
  expect(container).not.toHaveTextContent("$");
  expect(container.querySelector("code, pre, .katex")).toBeNull();
  await waitFor(() => {
    expect(container.querySelector(".katex-display")).not.toBeNull();
  });
  expect(screen.getByText(/^The area is/).querySelector(".katex")).not.toBeNull();
});
