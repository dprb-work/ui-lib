import { useId, useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "../../components/Button";
import { TextInput } from "../../components/Inputs";
import { ChatBlock } from "./ChatBlock";

export type QuestionOption = {
  id: string;
  label: string;
  description?: string;
};
export type QuestionAnswer = { choices: string[]; text: string };
export type QuestionCardQuestion = {
  id: string;
  question: string;
  description?: string;
  options?: QuestionOption[];
  multiple?: boolean;
  allowText?: boolean;
};
type QuestionState = "pending" | "submitting" | "answered" | "cancelled" | "expired";
const requestStatus: Record<QuestionState, string> = {
  pending: "",
  submitting: "Submitting answer…",
  answered: "Answer submitted",
  cancelled: "This question was cancelled",
  expired: "This question has expired",
};
type RequestProps = {
  state?: QuestionState;
  error?: string;
};
type SingleQuestionProps = Omit<QuestionCardQuestion, "id"> & {
  questions?: never;
  answer?: QuestionAnswer;
  onSubmit?: (answer: QuestionAnswer) => void;
};
type GroupedQuestionProps = {
  title: string;
  questions: QuestionCardQuestion[];
  answers?: Record<string, QuestionAnswer>;
  onSubmit?: (answers: Record<string, QuestionAnswer>) => void;
};
export type QuestionCardProps = RequestProps & (SingleQuestionProps | GroupedQuestionProps);

export function QuestionCard(props: QuestionCardProps) {
  const grouped = props.questions !== undefined;
  const questions = grouped
    ? props.questions
    : [{
        id: "answer",
        question: props.question,
        description: props.description,
        options: props.options,
        multiple: props.multiple,
        allowText: props.allowText,
      }];
  return (
    <QuestionForm
      key={JSON.stringify(questions)}
      title={grouped ? props.title : props.question}
      questions={questions}
      grouped={grouped}
      answers={grouped ? props.answers : props.answer && { answer: props.answer }}
      state={props.state}
      error={props.error}
      onSubmit={props.onSubmit && ((answers) => {
        if (props.questions !== undefined) props.onSubmit?.(answers);
        else props.onSubmit?.(answers.answer);
      })}
    />
  );
}

function QuestionForm({
  title,
  questions,
  grouped,
  answers,
  state = "pending",
  error,
  onSubmit,
}: RequestProps & {
  title: string;
  questions: QuestionCardQuestion[];
  grouped: boolean;
  answers?: Record<string, QuestionAnswer>;
  onSubmit?: (answers: Record<string, QuestionAnswer>) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, QuestionAnswer>>(() =>
    Object.fromEntries(questions.map(({ id }) => [id, { choices: [], text: "" }])),
  );
  const locked = state !== "pending" || !onSubmit;
  const ready = questions.every(({ id, multiple }) =>
    multiple || drafts[id].choices.length > 0 || drafts[id].text.trim().length > 0,
  );
  return (
    <ChatBlock
      title={title}
      busy={state === "submitting"}
      icon={<MessageCircleQuestion className="shrink-0 text-ui-accent" size={18} aria-hidden="true" />}
      className="min-w-0 text-ui-foreground"
    >
      <form
        className="space-y-5 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (locked || !ready) return;
          onSubmit(Object.fromEntries(questions.map(({ id }) => [
            id,
            { choices: drafts[id].choices, text: drafts[id].text.trim() },
          ])));
        }}
      >
        {questions.map((question) => (
          <QuestionFields
            key={question.id}
            question={question}
            showQuestion={grouped}
            answer={(locked && answers?.[question.id]) || drafts[question.id]}
            locked={locked}
            onChange={(answer) => setDrafts((previous) => ({ ...previous, [question.id]: answer }))}
          />
        ))}
        {error && <p role="alert" className="text-sm text-ui-danger">Answer not sent: {error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={locked || !ready} aria-busy={state === "submitting"}>
            {state === "submitting" ? "Submitting…" : "Submit"}
          </Button>
          <p aria-live="polite" className="text-xs text-ui-muted-foreground">
            {state === "pending" && !onSubmit ? "Read-only question" : requestStatus[state]}
          </p>
        </div>
      </form>
    </ChatBlock>
  );
}

function QuestionFields({
  question: { question, description, options = [], multiple = false, allowText = true },
  showQuestion,
  answer,
  locked,
  onChange,
}: {
  question: QuestionCardQuestion;
  showQuestion: boolean;
  answer: QuestionAnswer;
  locked: boolean;
  onChange: (answer: QuestionAnswer) => void;
}) {
  const id = useId();
  return (
    <fieldset disabled={locked} className="min-w-0 space-y-2" aria-describedby={description ? `${id}-description` : undefined}>
      <legend className={showQuestion ? "break-words text-sm font-medium" : "sr-only"}>{question}</legend>
      {description && <p id={`${id}-description`} className="break-words text-sm text-ui-muted-foreground">{description}</p>}
      {options.map((option) => (
        <label
          key={option.id}
          className="flex cursor-pointer items-start gap-2 py-1 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ui-accent"
        >
          <input
            type={multiple ? "checkbox" : "radio"}
            name={id}
            value={option.id}
            checked={answer.choices.includes(option.id)}
            className="mt-0.5 accent-ui-accent"
            onChange={(event) => {
              let choices: string[];
              if (!multiple) choices = [option.id];
              else if (event.target.checked) choices = [...answer.choices, option.id];
              else choices = answer.choices.filter((choice) => choice !== option.id);
              onChange({ choices, text: multiple ? answer.text : "" });
            }}
          />
          <span className="min-w-0 break-words">
            <span>{option.label}</span>
            {option.description && <span className="ml-2 text-xs text-ui-muted-foreground">{option.description}</span>}
          </span>
        </label>
      ))}
      {allowText && (
        <label className="block text-sm">
          <span className="sr-only">{options.length ? "Different answer" : "Your answer"}</span>
          <TextInput
            placeholder={options.length ? "Different answer" : "Your answer"}
            value={answer.text}
            disabled={locked}
            onChange={(event) => onChange({
              choices: multiple ? answer.choices : [],
              text: event.target.value,
            })}
            className="w-full"
          />
        </label>
      )}
    </fieldset>
  );
}
