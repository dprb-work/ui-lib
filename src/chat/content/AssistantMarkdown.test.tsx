import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import tableMarkdown from "../../test/fixtures/assistant-table.txt?raw";
import { AssistantMarkdown } from "./AssistantMarkdown";
import { ArtifactCard } from "./ArtifactCard";
import { ChatBlock } from "./ChatBlock";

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
    const guide = first.getByRole("link", { name: "Guide (opens in a new tab)" });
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

  it("opens only cross-origin web links in a new tab and says so in their name", () => {
    // GIVEN links to this app, to an email address and to another site
    render(
      <AssistantMarkdown
        content={`[Run 42](${window.location.origin}/runs/42), [Mail support](mailto:support@example.com) and [Guide](https://example.com/guide)`}
      />,
    );

    // THEN only the other site opens a new tab, and only its name carries the hint
    expect(screen.getByRole("link", { name: "Run 42" })).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "Mail support" })).not.toHaveAttribute("target");
    const external = screen.getByRole("link", { name: "Guide (opens in a new tab)" });
    expect(external).toHaveAttribute("target", "_blank");
    expect(external).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("opens an in-app artifact in place", () => {
    // GIVEN an artifact served by this app
    render(<ArtifactCard name="Run report" href={`${window.location.origin}/artifacts/run-report`} />);

    // THEN its Open link stays in the current tab
    expect(screen.getByRole("link", { name: "Open" })).not.toHaveAttribute("target");
  });

  it("downloads a cross-origin block title in place", () => {
    // GIVEN a block whose title downloads a file from another site
    render(<ChatBlock title="report.csv" href="https://example.com/report.csv" download="report.csv">Rows</ChatBlock>);

    // THEN the title link downloads without opening a tab or claiming one in its name
    const title = screen.getByRole("link", { name: "report.csv" });
    expect(title).toHaveAttribute("download", "report.csv");
    expect(title).not.toHaveAttribute("target");
  });
});
