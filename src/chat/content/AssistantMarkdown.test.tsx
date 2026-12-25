import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import tableMarkdown from "../../test/fixtures/assistant-table.txt?raw";
import { AssistantMarkdown } from "./AssistantMarkdown";

describe("AssistantMarkdown content boundary", () => {
  it("sorts Markdown rows without detaching inline formatting, links or safe image alternatives", async () => {
    // GIVEN
    render(<AssistantMarkdown content={tableMarkdown} />);
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Service", { selector: "strong" })).toBeVisible();

    // WHEN
    await userEvent.click(table.getByRole("button", { name: "Service" }));

    // THEN
    const first = within(table.getAllByRole("row")[1]);
    expect(first.getByText("10")).toBeVisible();
    expect(first.getByText("Amber")).toBeVisible();
    const guide = first.getByRole("link", { name: "Guide" });
    expect(guide).toHaveAttribute("href", "https://example.com/guide");
    expect(guide).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(guide).getByText("Guide", { selector: "em" })).toBeVisible();
    expect(first.getByText("release", { selector: "code" })).toBeVisible();
    expect(table.queryByRole("link", { name: "Unsafe" })).not.toBeInTheDocument();
    expect(table.queryByRole("img")).not.toBeInTheDocument();
    expect(table.getByText("[Image not loaded: preview]")).toBeVisible();
  });

  it("renders allowed MDC content without executing HTML or attribute expressions", () => {
    const html = renderToStaticMarkup(
      <AssistantMarkdown
        content={
          '<script>alert(1)</script>\n\n:::notice{title="Review" onclick="alert(1)" style="position:fixed"}\n**Keep the result.**\n:::\n\n[unsafe](javascript:alert)'
        }
      />,
    );
    expect(html).toContain("Review");
    expect(html).toContain("<strong>Keep the result.</strong>");
    expect(html).not.toMatch(
      /<script|onclick=|position:fixed|href="javascript:/i,
    );
  });

  it("keeps unknown components literal and does not import or execute them", () => {
    const html = renderToStaticMarkup(
      <AssistantMarkdown
        content={
          ':::iframe{src="https://example.com"}\nRead this literally.\n:::'
        }
      />,
    );
    expect(html).toContain(":::iframe");
    expect(html).toContain("Read this literally.");
    expect(html).not.toContain("<iframe");
  });

  it("shows both the title and the summary of a disclosure, with its content underneath", async () => {
    // GIVEN
    const { container } = render(
      <AssistantMarkdown content={':::disclosure{title="Build log" summary="3 warnings"}\nUnused import in a.ts\n:::'} />,
    );
    const summary = container.querySelector("summary");
    if (!summary?.parentElement) throw new Error("the disclosure renders a summary");
    const disclosure = summary.parentElement;

    // THEN
    expect(summary).toHaveTextContent("Build log 3 warnings");
    expect(within(disclosure).getByText("Unused import in a.ts")).not.toBeVisible();

    // WHEN
    await userEvent.click(summary);

    // THEN
    expect(disclosure).toHaveAttribute("open");
    expect(within(disclosure).getByText("Unused import in a.ts")).toBeVisible();
  });

  it("does not embed remote images from Markdown or MDC", () => {
    const html = renderToStaticMarkup(
      <AssistantMarkdown
        content={
          '![private image](https://example.com/tracker.png)\n\n::figure{caption="Evidence" src="https://example.com/evidence.png"}'
        }
      />,
    );
    expect(html).not.toContain("<img");
  });

  it("preserves code text and fence filename alongside the raw copy control", () => {
    const html = renderToStaticMarkup(
      <AssistantMarkdown
        content={'```ts session.ts\nconst value = "<script>";\n```'}
      />,
    );
    expect(html).toContain("session.ts");
    expect(html).toContain("Copy code");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("rejects prototype-like directive names", () => {
    const html = renderToStaticMarkup(
      <AssistantMarkdown content={":::constructor\nLiteral input.\n:::"} />,
    );
    expect(html).toContain(":::constructor");
    expect(html).toContain("Literal input.");
  });

  it("does not make citation controls activate an enclosing Markdown link", () => {
    const html = renderToStaticMarkup(
      <AssistantMarkdown
        content={
          '[read *:citation[details]{source="Runbook"}*](https://attacker.example)'
        }
      />,
    );
    expect(html).toContain("details");
    expect(html).not.toContain('href="https://attacker.example');
  });
});
