import type { Meta, StoryObj } from "@storybook/react-vite";
import type {} from "@vitest/browser-playwright";
import { Mic } from "lucide-react";
import { useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { IconButton } from "../../components/IconButton";
import {
  ComposerFrame,
  ComposerInput,
  ComposerRecordingBar,
  ComposerSubmitButton,
  ModelControls,
} from "../composer";

// The portaled model listbox can mount after the 1 s default under the gate's parallel browser workers (load ~12).
const listboxWait = { timeout: 10_000 };

type StoryArgs = { width: 390 | 1440 };
const edgeTolerance = 1;
const retainedDraft = "Review the composer controls in ui-lib before the next release.\nKeep the existing draft while adding the voice review notes.";
const sampleTranscript = "Check keyboard access in both themes.";

function SampleWaveform() {
  return (
    <svg role="img" aria-label="Recorded audio" viewBox="0 0 240 32" className="h-8 w-full min-w-0 text-ui-muted-foreground">
      <path d="M0 16h12m4-4v8m8-12v16m8-20v24m8-16v8m8-12v16m8-24v32m8-26v20m8-14v8m8-10v12m8-18v24m8-28v32m8-20v8m8-14v20m8-24v28m8-18v8m8-12v16m8-22v28m8-20v12m8-10v8m8-16v24m8-18v12m8-8v4m8-6v8m8-4h16" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function RecordingComposer() {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(retainedDraft);
  const [recording, setRecording] = useState(false);
  const [model, setModel] = useState("terra");
  const [reasoning, setReasoning] = useState("medium");
  const [sent, setSent] = useState("");
  const submitDraft = () => {
    if (recording) return;
    setSent(draft);
    setDraft("");
  };

  return (
    <div className="mx-auto w-full max-w-2xl text-ui-foreground">
      <ComposerFrame
        running={false}
        onSubmit={submitDraft}
        context={null}
        controls={
          <ModelControls
            value={model}
            options={[{ value: "luna", label: "Luna" }, { value: "terra", label: "Terra" }]}
            onValueChange={setModel}
            reasoning={{ value: reasoning, values: ["low", "medium", "high"], onValueChange: setReasoning }}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <IconButton label="Record voice" onClick={() => setRecording(true)}><Mic aria-hidden="true" /></IconButton>
            <ComposerSubmitButton running={false} hasText={draft.length > 0} canSend={draft.trim().length > 0} canStop={false} onStop={() => {}} />
          </div>
        }
        footer={recording ? (
          <ComposerRecordingBar
            waveform={<SampleWaveform />}
            onDiscard={() => {
              setRecording(false);
              inputRef.current?.focus();
            }}
            onTranscribe={() => {
              setDraft((current) => `${current}\n${sampleTranscript}`);
              setRecording(false);
              inputRef.current?.focus();
            }}
          />
        ) : undefined}
      >
        <label htmlFor="recording-message" className="text-sm">Message</label>
        <ComposerInput
          id="recording-message"
          inputRef={inputRef}
          className="composer-input"
          value={draft}
          onValueChange={setDraft}
          onSubmit={submitDraft}
          submitOnEnter={!recording}
          commands={[{ name: "review", description: "Review the current change" }]}
          skills={[{ name: "research", description: "Research a topic", invocation: "$research" }]}
        />
      </ComposerFrame>
      <output aria-label="Sent message" className="whitespace-pre-wrap text-sm">{sent}</output>
    </div>
  );
}

function iconRectangle(button: HTMLElement) {
  const icon = button.querySelector("svg");
  if (!icon) throw new Error("The action must contain its visible icon");
  return icon.getBoundingClientRect();
}

async function expectSameSize(actual: DOMRect, expected: DOMRect) {
  await expect(Math.abs(actual.width - expected.width), "Action widths stay equal").toBeLessThanOrEqual(edgeTolerance);
  await expect(Math.abs(actual.height - expected.height), "Action heights stay equal").toBeLessThanOrEqual(edgeTolerance);
}

async function expectSameRectangle(actual: DOMRect, expected: DOMRect) {
  await expectSameSize(actual, expected);
  await expect(Math.abs(actual.x - expected.x), "Action horizontal position stays fixed").toBeLessThanOrEqual(edgeTolerance);
  await expect(Math.abs(actual.y - expected.y), "Action vertical position stays fixed").toBeLessThanOrEqual(edgeTolerance);
}

const meta = {
  title: "Chat/Composer/Recording",
  parameters: {
    layout: "padded",
    viewport: {
      options: {
        phone: { name: "Phone", styles: { width: "390px", height: "844px" } },
        wide: { name: "Desktop", styles: { width: "1440px", height: "900px" } },
      },
    },
  },
  args: { width: 390 },
  render: () => <RecordingComposer />,
  play: async ({ canvasElement, args, globals }) => {
    if (import.meta.env.MODE === "test") {
      // Vitest's browser-only context does not exist in ordinary Storybook.
      const { page } = await import("@vitest/browser/context");
      await page.viewport(args.width, 900);
    }
    const canvas = within(canvasElement);
    const root = canvasElement.ownerDocument.documentElement;
    const message = canvas.getByRole("textbox", { name: /^Message$/ });
    const sent = canvas.getByRole("status", { name: "Sent message" });
    const mic = canvas.getByRole("button", { name: /^Record voice$/ });
    const send = canvas.getByRole("button", { name: /^Send$/ });

    // GIVEN
    await waitFor(() => expect(root.classList.contains("dark")).toBe(globals.theme === "dark"));
    await expect(canvas.getByText(/^Message$/)).toBeVisible();
    await expect(message).toHaveValue(retainedDraft);
    await expect(sent).toBeEmptyDOMElement();
    await expect(canvas.getByRole("combobox", { name: "Model" })).toBeVisible();
    await expect(canvas.getByRole("group", { name: "Reasoning: Medium" })).toBeVisible();
    const micRect = mic.getBoundingClientRect();
    const sendRect = send.getBoundingClientRect();
    const micIconRect = iconRectangle(mic);
    const sendIconRect = iconRectangle(send);
    await expect(micRect.width).toBeGreaterThan(0);
    await expect(micIconRect.width).toBeGreaterThan(0);
    await expect(micRect.right).toBeLessThanOrEqual(sendRect.left);
    await expectSameSize(micRect, sendRect);
    await expectSameSize(micIconRect, sendIconRect);
    await expect(Math.abs(micRect.y - sendRect.y)).toBeLessThanOrEqual(edgeTolerance);

    // WHEN
    await userEvent.tab();
    await expect(message).toHaveFocus();
    // Model, then the stepper's Less and More buttons.
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(mic).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    // THEN
    await expect(canvas.getByRole("img", { name: "Recorded audio" })).toBeVisible();
    await expect(canvas.queryByRole("combobox", { name: "Model" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("group", { name: /^Reasoning:/ })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /^Record voice$/ })).not.toBeInTheDocument();
    const stop = canvas.getByRole("button", { name: /^Stop recording$/ });
    const transcribe = canvas.getByRole("button", { name: /^Send$/ });
    await expect(stop).toHaveFocus();
    await waitFor(async () => {
      await expectSameRectangle(stop.getBoundingClientRect(), micRect);
      await expectSameRectangle(transcribe.getBoundingClientRect(), sendRect);
      await expectSameSize(iconRectangle(stop), micIconRect);
      await expectSameSize(iconRectangle(transcribe), sendIconRect);
    });
    await userEvent.keyboard("{Enter}");
    await expect(message).toHaveFocus();
    await expect(canvas.queryByRole("img", { name: "Recorded audio" })).not.toBeInTheDocument();
    await expect(message).toHaveValue(retainedDraft);
    await expect(sent).toBeEmptyDOMElement();
    await expect(canvas.getByRole("group", { name: "Reasoning: Medium" }), "recording keeps the reasoning level").toBeVisible();
    await waitFor(async () => {
      await expectSameRectangle(canvas.getByRole("button", { name: /^Record voice$/ }).getBoundingClientRect(), micRect);
      await expectSameRectangle(canvas.getByRole("button", { name: /^Send$/ }).getBoundingClientRect(), sendRect);
    });
    await userEvent.tab();
    const model = canvas.getByRole("combobox", { name: "Model" });
    await expect(model).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const models = await within(document.body).findByRole("listbox", undefined, listboxWait);
    await expect(await within(models).findByRole("option", { name: "Terra", selected: true }, listboxWait)).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(model).toHaveFocus());
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /^Record voice$/ })).toHaveFocus();
    await userEvent.keyboard(" ");
    await userEvent.click(message);
    await userEvent.keyboard("{Control>}{End}{/Control}{Enter}");
    await expect(sent).toBeEmptyDOMElement();
    await expect(message).toHaveValue(`${retainedDraft}\n`);
    await expect(canvas.getByRole("img", { name: "Recorded audio" })).toBeVisible();
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /^Send$/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(message).toHaveFocus();
    const transcribedDraft = `${retainedDraft}\n\n${sampleTranscript}`;
    await expect(message).toHaveValue(transcribedDraft);
    await expect(sent).toBeEmptyDOMElement();
    await expect(canvas.queryByRole("img", { name: "Recorded audio" })).not.toBeInTheDocument();
    await expect(root.scrollWidth, "Recording controls do not cause horizontal overflow").toBeLessThanOrEqual(root.clientWidth);
    await userEvent.click(canvas.getByRole("button", { name: /^Send$/ }));
    await expect(sent.textContent).toBe(transcribedDraft);
    await expect(message).toHaveValue("");
    await expect(canvas.getByRole("button", { name: /^Send$/ })).toBeDisabled();
  },
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PhoneLight: Story = { globals: { theme: "light", viewport: { value: "phone" } } };
export const PhoneDark: Story = { ...PhoneLight, globals: { theme: "dark", viewport: { value: "phone" } } };
export const DesktopLight: Story = { args: { width: 1440 }, globals: { theme: "light", viewport: { value: "wide" } } };
export const DesktopDark: Story = { ...DesktopLight, globals: { theme: "dark", viewport: { value: "wide" } } };
