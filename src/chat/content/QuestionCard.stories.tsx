import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { QuestionCard, type QuestionAnswer, type QuestionCardQuestion } from "./QuestionCard";

const options = [
  { id: "unified", label: "Unified diff", description: "Keep changes in a single compact column." },
  { id: "split", label: "Side by side", description: "Compare old and new versions on wide screens." },
];
const questions: QuestionCardQuestion[] = [
  { id: "layout", question: "How should code changes appear?", options },
  { id: "checks", question: "Which checks should accompany the review?", multiple: true,
    description: "Leave these empty if the existing checks are sufficient.",
    options: [{ id: "keyboard", label: "Keyboard navigation" }, { id: "phone", label: "Wrapped content on a phone" }] },
];
const meta = {
  title: "Chat/Question card",
  component: QuestionCard,
  decorators: [(Story) => <div className="w-full max-w-2xl p-4"><Story /></div>],
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj;

export const ChooseAndSubmit: Story = {
  render: function SingleQuestion() {
    const [answer, setAnswer] = useState<QuestionAnswer>();
    return <QuestionCard question="How should code changes appear?" options={options}
      answer={answer} state={answer ? "answered" : "pending"} onSubmit={setAnswer} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("radio", { name: /Unified diff/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Submit" }));
    await expect(canvas.getByText("Answer submitted")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Submit" })).toBeDisabled();
  },
};

export const GroupedQuestions: Story = {
  render: function GroupedQuestions() {
    const [answers, setAnswers] = useState<Record<string, QuestionAnswer>>();
    return <QuestionCard title="Review preferences" questions={questions}
      answers={answers} state={answers ? "answered" : "pending"} onSubmit={setAnswers} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("radio", { name: /Unified diff/ }));
    await userEvent.click(canvas.getByRole("checkbox", { name: "Keyboard navigation" }));
    await userEvent.type(canvas.getAllByRole("textbox")[1], "Check focus after changing the layout.");
    await userEvent.click(canvas.getByRole("button", { name: "Submit" }));
    await expect(canvas.getByText("Answer submitted")).toBeVisible();
    await expect(canvas.getByRole("checkbox", { name: "Keyboard navigation" })).toBeChecked();
  },
};

export const FailedSubmissionRetainsDraft: Story = {
  render: function FailedSubmission() {
    const [failed, setFailed] = useState(false);
    return <QuestionCard title="Review preferences" questions={questions}
      error={failed ? "Connection lost. Try submitting again." : undefined}
      onSubmit={() => setFailed(true)} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getAllByRole("textbox")[0], "Keep the phone layout compact.");
    await userEvent.click(canvas.getByRole("button", { name: "Submit" }));
    await expect(canvas.getByRole("alert")).toBeVisible();
    await expect(canvas.getAllByRole("textbox")[0]).toHaveValue("Keep the phone layout compact.");
  },
};

export const Approval: Story = {
  render: function Approval() {
    const [answer, setAnswer] = useState<QuestionAnswer>();
    return <QuestionCard question="Restart the staging API?"
      description="Only the staging API will be restarted. Active staging requests may be interrupted."
      options={[{ id: "approved", label: "Approve" }, { id: "rejected", label: "Reject" }]}
      allowText={false} answer={answer} state={answer ? "answered" : "pending"} onSubmit={setAnswer} />;
  },
};

export const Submitting: Story = {
  render: () => <QuestionCard title="Review preferences" questions={questions}
    state="submitting" answers={{
      layout: { choices: ["unified"], text: "" },
      checks: { choices: ["keyboard"], text: "Check focus after changing the layout." },
    }} />,
};
