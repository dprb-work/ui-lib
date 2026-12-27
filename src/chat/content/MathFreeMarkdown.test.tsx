import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { AssistantMarkdown } from "../../chat";

// This file holds one case so no other render in the module graph loads KaTeX first.
const evaluated = vi.hoisted(() => new Set<string>());

vi.mock("katex", async (importOriginal) => {
  evaluated.add("katex");
  return importOriginal<Record<string, unknown>>();
});
vi.mock("rehype-katex", async (importOriginal) => {
  evaluated.add("rehype-katex");
  return importOriginal<Record<string, unknown>>();
});

test("the chat entry renders math-free Markdown at once without loading KaTeX", async () => {
  // GIVEN
  const content = "Deploy **release** to staging at 10:00.\n\n- Keep the logs.";
  // WHEN
  render(<AssistantMarkdown content={content} />);
  // THEN
  expect(screen.getByText("release", { selector: "strong" })).toBeVisible();
  expect(screen.getByRole("listitem")).toHaveTextContent("Keep the logs.");
  // Give a load started during render or by an effect time to evaluate.
  // ES2022 does not provide Promise.withResolvers.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect([...evaluated]).toEqual([]);
});
