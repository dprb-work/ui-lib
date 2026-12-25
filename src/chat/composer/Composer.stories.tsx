import type { Meta, StoryObj } from "@storybook/react-vite";
import { Mic } from "lucide-react";
import { useRef, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { IconButton } from "../../components/IconButton";

import { ComposerFrame } from "./ComposerFrame";
import { ComposerInput } from "./ComposerInput";
import { ComposerRecordingBar } from "./ComposerRecordingBar";
import { ComposerSubmitButton } from "./ComposerSubmitButton";
import { ModelControls } from "./ModelControls";

const meta = {
  title: "Chat/Composer",
  component: ComposerExample,
  parameters: { layout: "padded" },
} satisfies Meta<typeof ComposerExample>;

export default meta;
type Story = StoryObj<typeof meta>;

const sampleTranscript = "Review the input changes.";

function SampleWaveform() {
  return (
    <svg role="img" aria-label="Sample speech activity" viewBox="0 0 240 32" preserveAspectRatio="none" className="mx-auto h-auto max-h-8 w-full max-w-60 text-ui-muted-foreground md:h-8 md:max-w-none">
      <path className="md:[vector-effect:non-scaling-stroke]" d="M0 16h16m8-4v8m8-12v16m8-20v24m8-16v8m8-12v16m8-24v32m8-26v20m8-14v8m8-10v12m8-18v24m8-28v32m8-20v8m8-14v20m8-24v28m8-18v8m8-12v16m8-22v28m8-20v12m8-10v8m8-16v24m8-18v12m8-8v4m8-6v8m8-4h16" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function ComposerExample({ startRecording = false }: { startRecording?: boolean }) {
  const [value, setValue] = useState("");
  const [model, setModel] = useState("terra");
  const [reasoning, setReasoning] = useState("medium");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [recording, setRecording] = useState(startRecording);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const returnToDraft = () => {
    setRecording(false);
    inputRef.current?.focus();
  };
  const transcribe = () => {
    setValue((draft) => draft ? `${draft}\n${sampleTranscript}` : sampleTranscript);
    returnToDraft();
  };
  const submit = () => {
    setSubmitted(value);
    setValue("");
  };

  return (
    <div className="flex min-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col justify-end">
      {submitted && (
        <p className="mb-2 text-sm text-ui-muted-foreground">
          Sent: {submitted}
        </p>
      )}
      <ComposerFrame
        running={false}
        onSubmit={submit}
        context={null}
        controls={
          <ModelControls
            value={model}
            options={[
              { value: "luna", label: "Luna" },
              { value: "terra", label: "Terra" },
              { value: "astra", label: "Astra", disabled: true },
            ]}
            onValueChange={setModel}
            reasoning={{
              value: reasoning,
              values: reasoningLevels,
              onValueChange: setReasoning,
            }}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <IconButton label="Record voice" onClick={() => setRecording(true)}>
              <Mic aria-hidden="true" />
            </IconButton>
            <ComposerSubmitButton
              running={false}
              hasText={value.length > 0}
              canSend={value.trim().length > 0}
              canStop={false}
              onStop={() => {}}
            />
          </div>
        }
        footer={recording ? (
          <ComposerRecordingBar
            waveform={<SampleWaveform />}
            onDiscard={returnToDraft}
            onTranscribe={transcribe}
          />
        ) : undefined}
      >
        <label htmlFor="composer-message" className="sr-only">Message</label>
        <ComposerInput
          id="composer-message"
          inputRef={inputRef}
          value={value}
          onValueChange={setValue}
          onSubmit={submit}
          submitOnEnter={!recording}
          commands={[
            { name: "review", description: "Review the current change" },
          ]}
          skills={[
            {
              name: "research",
              description: "Research a topic",
              invocation: "$research",
            },
          ]}
        />
      </ComposerFrame>
    </div>
  );
}

// A model's full reasoning range, from off (no meter bar lit) to max (every bar lit).
const reasoningLevels = ["off", "low", "medium", "high", "xhigh", "max"];

function meterBars(group: HTMLElement) {
  return Array.from(group.querySelectorAll<HTMLElement>(":scope > [aria-hidden='true'] > span"), (bar) => getComputedStyle(bar).backgroundColor);
}

export const Light: Story = {
  render: () => <ComposerExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = () => canvas.getByRole("group", { name: /^Reasoning: / });
    const less = canvas.getByRole("button", { name: "Less reasoning" });
    const more = canvas.getByRole("button", { name: "More reasoning" });
    await expect(group()).toHaveAccessibleName("Reasoning: Medium");
    // GIVEN the lowest level, whose meter lights no bar
    await userEvent.click(less);
    await userEvent.click(less);
    await expect(group()).toHaveAccessibleName("Reasoning: Off");
    await expect(less).toHaveAttribute("aria-disabled", "true");
    await expect(less, "the lowest level keeps focus on Less").toHaveFocus();
    const unlit = meterBars(group());
    await expect(unlit, "one bar per level above off").toHaveLength(reasoningLevels.length - 1);
    await expect(new Set(unlit).size, "off lights no bar").toBe(1);
    // WHEN the reader raises the level step by step, THEN the meter lights one more bar per step
    for (const [step, label] of ["Low", "Medium", "High", "Extra high", "Max"].entries()) {
      await userEvent.click(more);
      await expect(group()).toHaveAccessibleName(`Reasoning: ${label}`);
      await expect(meterBars(group()).filter((bar) => bar !== unlit[0]), `${label} lights ${step + 1} bars`).toHaveLength(step + 1);
    }
    await expect(more).toHaveAttribute("aria-disabled", "true");
    await expect(more, "the highest level keeps focus on More").toHaveFocus();
    await userEvent.click(more);
    await expect(group(), "a press past the top changes nothing").toHaveAccessibleName("Reasoning: Max");
  },
};

export const Dark: Story = {
  ...Light,
  globals: { theme: "dark" },
  parameters: { backgrounds: { default: "dark" } },
};

export const RecordingLight: Story = {
  render: () => <ComposerExample startRecording />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("img", { name: "Sample speech activity" })).toBeVisible();
    await expect(canvas.queryByRole("group", { name: /^Reasoning: / }), "recording replaces the model controls").not.toBeInTheDocument();
  },
};

export const RecordingDark: Story = {
  ...RecordingLight,
  globals: { theme: "dark" },
  parameters: { backgrounds: { default: "dark" } },
};
