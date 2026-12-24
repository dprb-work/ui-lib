import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, test, vi } from "vitest";

import { ChatPresentationProvider, CodeBlock, CodeText } from "../../chat";

describe("CodeText public viewport", () => {
  test("owns a focusable pre with native props, ref, and unchanged numbered source", async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLPreElement>();
    const onKeyDown = vi.fn();
    const code = 'const value = "<script>";\n\nexport { value };\n';
    render(
      <CodeText
        code={code}
        language="typescript"
        startLine={40}
        ref={ref}
        id="consumer-source"
        aria-label="Generated source"
        className="consumer-source"
        onKeyDown={onKeyDown}
      />,
    );

    const viewport = screen.getByLabelText("Generated source");
    expect(viewport.tagName).toBe("PRE");
    expect(ref.current).toBe(viewport);
    expect(viewport).toHaveAttribute("id", "consumer-source");
    expect(viewport).toHaveClass("consumer-source", "overflow-auto", "whitespace-pre");
    expect(viewport.querySelector("code")?.textContent).toBe(code);
    expect([...viewport.querySelectorAll("[data-line-number]")].map((line) => line.getAttribute("data-line-number")))
      .toEqual(["40", "41", "42", "43"]);
    expect(viewport.querySelector("script")).not.toBeInTheDocument();
    await user.tab();
    expect(viewport).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(onKeyDown).toHaveBeenCalled();
  });

  test("opts into wrapping without changing source text or streaming output", () => {
    const code = "a long line of source\nnext line";
    const { rerender } = render(<CodeText code={code} aria-label="Source" streaming />);
    const source = screen.getByLabelText("Source");
    expect(source).toHaveClass("whitespace-pre");
    expect(source.textContent).toBe(code);

    rerender(<CodeText code={code} aria-label="Source" streaming wrap />);
    const wrapped = screen.getByLabelText("Source");
    expect(wrapped).toHaveClass("whitespace-pre-wrap", "[overflow-wrap:anywhere]");
    expect(wrapped).not.toHaveClass("whitespace-pre");
    expect(wrapped.textContent).toBe(code);
  });
});

describe("CodeBlock public content", () => {
  test("keeps the plain code title and copies raw source rather than line numbers", async () => {
    const user = userEvent.setup();
    const code = "alpha\n  beta\n";
    render(<CodeBlock code={code} startLine={12} />);

    const block = screen.getByRole("region", { name: "Code" });
    expect(within(block).getByText("Code", { exact: true })).toBeVisible();
    expect(block.querySelector("pre code")?.textContent).toBe(code);
    await user.click(within(block).getByRole("button", { name: "Copy code" }));
    await expect(navigator.clipboard.readText()).resolves.toBe(code);
  });

  test("keeps filename, language, consumer classes, and presentation wrapping", () => {
    const code = "const count = 1;";
    const { rerender } = render(
      <ChatPresentationProvider wrapText>
        <CodeBlock code={code} language="typescript" filename="counter.ts" className="consumer-block" />
      </ChatPresentationProvider>,
    );
    const block = screen.getByRole("region", { name: "counter.ts" });
    expect(block).toHaveClass("consumer-block");
    expect(block.querySelector("pre")).toHaveClass("whitespace-pre-wrap");
    expect(block.querySelector("code")?.textContent).toBe(code);

    rerender(
      <ChatPresentationProvider wrapText={false}>
        <CodeBlock code={code} language="typescript" filename="counter.ts" className="consumer-block" />
      </ChatPresentationProvider>,
    );
    expect(screen.getByRole("region", { name: "counter.ts" }).querySelector("pre"))
      .toHaveClass("whitespace-pre");
  });

  test("shows file line ranges, navigates with revision, and copies the excerpt", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    const code = "first line\nsecond line";
    render(
      <CodeBlock code={code} path="src/session.ts" startLine={8} endLine={9} revision="abc123" onNavigate={onNavigate} />,
    );

    const block = screen.getByRole("region", { name: "src/session.ts:8-9" });
    await user.click(within(block).getByRole("button", { name: "src/session.ts:8-9" }));
    expect(onNavigate).toHaveBeenCalledWith({ path: "src/session.ts", line: 8, revision: "abc123" });
    expect(block.querySelector("[data-line-number]")).toHaveAttribute("data-line-number", "8");
    await user.click(within(block).getByRole("button", { name: "Copy file excerpt" }));
    await expect(navigator.clipboard.readText()).resolves.toBe(code);
  });

  test("does not invent a navigation line when only a path was supplied", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(<CodeBlock code="source" path="README.md" onNavigate={onNavigate} />);

    await user.click(screen.getByRole("button", { name: "README.md" }));
    expect(onNavigate).toHaveBeenCalledWith({ path: "README.md" });
  });

  test("uses the supplied file href and does not repeat a single-line range", () => {
    render(<CodeBlock code="source" path="src/session.ts" startLine={8} endLine={8} href="https://example.com/files/session.ts#L8" />);

    expect(screen.getByRole("link", { name: "src/session.ts:8 (opens in a new tab)" }))
      .toHaveAttribute("href", "https://example.com/files/session.ts#L8");
  });

  test("serializes cycles, bigint, and repeated noncyclic references as structured data", async () => {
    const user = userEvent.setup();
    const shared = { value: 7 };
    const data: { count: bigint; first: typeof shared; second: typeof shared; self?: unknown } = {
      count: 42n,
      first: shared,
      second: shared,
    };
    data.self = data;
    const expected = '{\n  "count": "42",\n  "first": {\n    "value": 7\n  },\n  "second": {\n    "value": 7\n  },\n  "self": "[Circular]"\n}';
    render(<CodeBlock data={data} />);

    const block = screen.getByRole("region", { name: "Structured data" });
    expect(block.querySelector("pre code")?.textContent).toBe(expected);
    await user.click(within(block).getByRole("button", { name: "Copy code" }));
    await expect(navigator.clipboard.readText()).resolves.toBe(expected);
  });

  test.each([
    { name: "undefined", data: undefined, expected: "undefined" },
    {
      name: "a throwing serializer",
      data: { toJSON() { throw new Error("Unavailable value"); } },
      expected: "Unable to serialize this data.",
    },
  ])("retains the safe JSON fallback for $name", ({ data, expected }) => {
    render(<CodeBlock data={data} filename="Payload" />);

    const block = screen.getByRole("region", { name: "Payload" });
    expect(block.querySelector("pre code")?.textContent).toBe(expected);
  });
});
