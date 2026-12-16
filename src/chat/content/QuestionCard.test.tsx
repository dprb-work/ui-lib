import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { QuestionCard, type QuestionAnswer } from "./QuestionCard";

const options = [
  { id: "staging", label: "Staging" },
  { id: "production", label: "Production" },
];
const questions = [
  {
    id: "environment",
    question: "Where should this run?",
    description: "Choose the deployment target.",
    options,
  },
  { id: "reason", question: "Why is this needed?" },
  {
    id: "checks",
    question: "Which checks should run?",
    options: [
      { id: "smoke", label: "Smoke tests" },
      { id: "load", label: "Load tests" },
    ],
    multiple: true,
  },
];
const recordedAnswers = {
  environment: { choices: ["production"], text: "" },
  reason: { choices: [], text: "Scheduled maintenance" },
  checks: { choices: ["load"], text: "Include latency metrics" },
};

// The caller omits recorded answer props while pending; drafts belong to the form.
describe("QuestionCard single questions", () => {
  test("requires a choice or nonblank text, and keeps those alternatives exclusive", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answer: QuestionAnswer) => void>();
    render(<QuestionCard question="Where should this run?" options={options} onSubmit={onSubmit} />);
    const submit = screen.getByRole("button", { name: "Submit" });
    const text = screen.getByRole("textbox");
    const staging = screen.getByRole("radio", { name: "Staging" });
    const production = screen.getByRole("radio", { name: "Production" });

    expect(submit).toBeDisabled();
    await user.type(text, "   ");
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(staging);
    expect(text).toHaveValue("");
    expect(submit).toBeEnabled();
    await user.type(text, "  Canary first  ");
    expect(staging).not.toBeChecked();
    await user.click(submit);
    expect(onSubmit).toHaveBeenLastCalledWith({ choices: [], text: "Canary first" });

    await user.click(production);
    expect(text).toHaveValue("");
    expect(staging).not.toBeChecked();
    expect(production).toBeChecked();
    await user.click(submit);
    expect(onSubmit).toHaveBeenLastCalledWith({ choices: ["production"], text: "" });
  });

  test("multiple choice permits an empty answer and combines selected IDs with trimmed text", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answer: QuestionAnswer) => void>();
    render(<QuestionCard question="Where should this run?" options={options} multiple onSubmit={onSubmit} />);
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(onSubmit).toHaveBeenLastCalledWith({ choices: [], text: "" });
    await user.click(screen.getByRole("checkbox", { name: "Staging" }));
    await user.type(screen.getByRole("textbox"), "  Run in order  ");
    await user.click(screen.getByRole("checkbox", { name: "Production" }));
    expect(screen.getByRole("textbox")).toHaveValue("  Run in order  ");
    expect(screen.getByRole("checkbox", { name: "Staging" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Staging" }));
    await user.click(submit);
    expect(onSubmit).toHaveBeenLastCalledWith({ choices: ["production"], text: "Run in order" });
  });

  test("approval is an ordinary two-option question with visible scope and no free text", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answer: QuestionAnswer) => void>();
    render(
      <QuestionCard
        question="Restart the service?"
        description="Only the staging API will be restarted."
        options={[{ id: "approved", label: "Approve" }, { id: "rejected", label: "Reject" }]}
        allowText={false}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByText("Only the staging API will be restarted.")).toBeVisible();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Reject" }));
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledWith({ choices: ["rejected"], text: "" });
  });

  test("preserves a failed submission draft but resets it when the question definition changes", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answer: QuestionAnswer) => void>();
    const props = { question: "Where should this run?", options, multiple: true, onSubmit };
    const { rerender } = render(<QuestionCard {...props} />);
    await user.click(screen.getByRole("checkbox", { name: "Staging" }));
    await user.type(screen.getByRole("textbox"), "  Keep my draft  ");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    rerender(<QuestionCard {...props} state="submitting" />);
    expect(screen.getByRole("textbox")).toBeDisabled();
    rerender(<QuestionCard {...props} state="pending" error="Connection lost" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Connection lost");
    expect(screen.getByRole("checkbox", { name: "Staging" })).toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("  Keep my draft  ");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenLastCalledWith({ choices: ["staging"], text: "Keep my draft" });
    rerender(<QuestionCard {...props} options={[...options, { id: "local", label: "Local" }]} />);
    expect(screen.getByRole("checkbox", { name: "Staging" })).not.toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  test.each(["submitting", "answered", "cancelled", "expired"] as const)("locks a single question in %s and displays its recorded answer", async (state) => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answer: QuestionAnswer) => void>();
    render(<QuestionCard question="Where should this run?" options={options} multiple state={state} answer={{ choices: ["production"], text: "Recorded note" }} onSubmit={onSubmit} />);
    expect(screen.getByRole("checkbox", { name: "Production" })).toBeChecked();
    expect(screen.getByRole("textbox")).toHaveValue("Recorded note");
    expect(screen.getByRole("textbox")).toBeDisabled();
    for (const option of screen.getAllByRole("checkbox")) expect(option).toBeDisabled();
    const submit = screen.getByRole("button");
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Staging" }));
    await user.click(submit);
    expect(screen.getByRole("checkbox", { name: "Staging" })).not.toBeChecked();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("is read-only without a submission callback", () => {
    render(<QuestionCard question="Where should this run?" options={options} />);
    for (const option of screen.getAllByRole("radio")) expect(option).toBeDisabled();
    expect(screen.getByRole("textbox")).toBeDisabled();
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("QuestionCard grouped questions", () => {
  test("requires every single answer, permits an empty multiple answer, and submits one ID-keyed record", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answers: Record<string, QuestionAnswer>) => void>();
    render(<QuestionCard title="Deployment details" questions={questions} onSubmit={onSubmit} />);
    expect(screen.getByText("Deployment details")).toBeVisible();
    expect(screen.getByText("Choose the deployment target.")).toBeVisible();
    const submit = screen.getByRole("button", { name: "Submit" });
    const [environmentText, reasonText, checksText] = screen.getAllByRole("textbox");
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Staging" }));
    await user.type(reasonText, "   ");
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(reasonText, "Scheduled maintenance  ");
    expect(submit).toBeEnabled();
    await user.click(submit);
    expect(onSubmit).toHaveBeenLastCalledWith({
      environment: { choices: ["staging"], text: "" },
      reason: { choices: [], text: "Scheduled maintenance" },
      checks: { choices: [], text: "" },
    });
    await user.type(environmentText, "  Canary cluster  ");
    expect(screen.getByRole("radio", { name: "Staging" })).not.toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Production" }));
    expect(environmentText).toHaveValue("");
    await user.click(screen.getByRole("checkbox", { name: "Smoke tests" }));
    await user.type(checksText, "  Include latency metrics  ");
    await user.click(screen.getByRole("checkbox", { name: "Load tests" }));
    await user.click(screen.getByRole("checkbox", { name: "Smoke tests" }));
    await user.click(submit);
    expect(onSubmit).toHaveBeenLastCalledWith({
      environment: { choices: ["production"], text: "" },
      reason: { choices: [], text: "Scheduled maintenance" },
      checks: { choices: ["load"], text: "Include latency metrics" },
    });
  });

  test("preserves every draft across submission failure and equivalent definitions, but clears drafts for changed questions", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answers: Record<string, QuestionAnswer>) => void>();
    const props = { title: "Deployment details", questions, onSubmit };
    const { rerender } = render(<QuestionCard {...props} />);
    await user.click(screen.getByRole("radio", { name: "Staging" }));
    await user.type(screen.getAllByRole("textbox")[1], "  Keep this reason  ");
    await user.click(screen.getByRole("checkbox", { name: "Smoke tests" }));
    await user.type(screen.getAllByRole("textbox")[2], "  Keep this note  ");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    rerender(<QuestionCard {...props} state="submitting" />);
    for (const text of screen.getAllByRole("textbox")) expect(text).toBeDisabled();
    rerender(<QuestionCard {...props} questions={questions.map((question) => ({ ...question }))} state="pending" error="Connection lost" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Connection lost");
    expect(screen.getByRole("radio", { name: "Staging" })).toBeChecked();
    expect(screen.getAllByRole("textbox")[1]).toHaveValue("  Keep this reason  ");
    expect(screen.getByRole("checkbox", { name: "Smoke tests" })).toBeChecked();
    expect(screen.getAllByRole("textbox")[2]).toHaveValue("  Keep this note  ");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenLastCalledWith({
      environment: { choices: ["staging"], text: "" },
      reason: { choices: [], text: "Keep this reason" },
      checks: { choices: ["smoke"], text: "Keep this note" },
    });
    rerender(<QuestionCard {...props} questions={questions.map((question) => ({ ...question, id: `next-${question.id}` }))} />);
    expect(screen.getByRole("radio", { name: "Staging" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Smoke tests" })).not.toBeChecked();
    for (const text of screen.getAllByRole("textbox")) expect(text).toHaveValue("");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  test.each(["submitting", "answered", "cancelled", "expired"] as const)("locks the whole group in %s and displays answers by question ID", async (state) => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(answers: Record<string, QuestionAnswer>) => void>();
    render(<QuestionCard title="Deployment details" questions={questions} state={state} answers={recordedAnswers} onSubmit={onSubmit} />);
    expect(screen.getByRole("radio", { name: "Production" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Load tests" })).toBeChecked();
    const texts = screen.getAllByRole("textbox");
    expect(texts[1]).toHaveValue("Scheduled maintenance");
    expect(texts[2]).toHaveValue("Include latency metrics");
    for (const control of [...texts, ...screen.getAllByRole("radio"), ...screen.getAllByRole("checkbox")]) expect(control).toBeDisabled();
    const submit = screen.getByRole("button");
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Staging" }));
    await user.click(submit);
    expect(screen.getByRole("radio", { name: "Production" })).toBeChecked();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("makes every grouped question read-only without a submission callback", () => {
    render(<QuestionCard title="Deployment details" questions={questions} />);
    expect(screen.getByText("Deployment details")).toBeVisible();
    for (const control of [...screen.getAllByRole("textbox"), ...screen.getAllByRole("radio"), ...screen.getAllByRole("checkbox")]) expect(control).toBeDisabled();
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
