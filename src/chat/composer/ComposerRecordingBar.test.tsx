import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test } from "vitest";

import * as composer from "../composer";
import type { ComposerRecordingBarProps } from "../composer";

const waveform = <svg role="img" aria-label="Recorded audio" viewBox="0 0 100 24"><path d="M0 12h20l5-8 5 16 5-12 5 4h60" /></svg>;

describe("ComposerRecordingBar", () => {
  test("exports the recording control through the composer entry point", () => {
    expect(composer.ComposerRecordingBar).toBeDefined();
  });

  test.each([
    { action: "Stop recording", expected: "Discarded" },
    { action: "Send", expected: "Transcribed" },
  ])("$action routes to its consumer callback without submitting the enclosing form", async ({ action, expected }) => {
    const user = userEvent.setup();
    expect(composer.ComposerRecordingBar).toBeDefined();

    function Example() {
      const [result, setResult] = useState("Recording");
      const [submitted, setSubmitted] = useState(false);
      const props: ComposerRecordingBarProps = {
        waveform,
        onDiscard: () => setResult("Discarded"),
        onTranscribe: () => setResult("Transcribed"),
      };
      return (
        <form onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}>
          <composer.ComposerRecordingBar {...props} />
          <output aria-label="Recording result">{result}</output>
          <output aria-label="Message submission">{submitted ? "Submitted" : "Not submitted"}</output>
        </form>
      );
    }

    // GIVEN
    render(<Example />);
    expect(screen.getByRole("img", { name: "Recorded audio" })).toBeVisible();
    // WHEN
    await user.click(screen.getByRole("button", { name: action, exact: true }));
    // THEN
    expect(screen.getByRole("status", { name: "Recording result" })).toHaveTextContent(expected);
    expect(screen.getByRole("status", { name: "Message submission" })).toHaveTextContent("Not submitted");
  });

  test("disabled recording actions cannot discard, transcribe or submit", async () => {
    const user = userEvent.setup();
    expect(composer.ComposerRecordingBar).toBeDefined();

    function Example() {
      const [result, setResult] = useState("Recording");
      return (
        <form onSubmit={(event) => { event.preventDefault(); setResult("Submitted"); }}>
          <composer.ComposerRecordingBar
            waveform={waveform}
            onDiscard={() => setResult("Discarded")}
            onTranscribe={() => setResult("Transcribed")}
            disabled
          />
          <output aria-label="Recording result">{result}</output>
        </form>
      );
    }

    // GIVEN
    render(<Example />);
    const stop = screen.getByRole("button", { name: "Stop recording", exact: true });
    const send = screen.getByRole("button", { name: "Send", exact: true });
    expect(stop).toBeDisabled();
    expect(send).toBeDisabled();
    expect(screen.getByRole("img", { name: "Recorded audio" })).toBeVisible();
    // WHEN
    await user.click(stop);
    await user.click(send);
    // THEN
    expect(screen.getByRole("status", { name: "Recording result" })).toHaveTextContent("Recording");
  });
});

describe("ComposerFrame footer", () => {
  test("a consumer footer replaces both idle controls and actions and removing it restores the row", () => {
    function Example({ recording }: { recording: boolean }) {
      return (
        <composer.ComposerFrame
          running={false}
          onSubmit={() => {}}
          context={<p>Review ui-lib</p>}
          notices={<p>Draft saved locally</p>}
          controls={<button type="button">Choose model</button>}
          actions={<button type="submit">Send draft</button>}
          footer={recording ? <p>Consumer recording footer</p> : undefined}
        >
          <label>Message<textarea defaultValue="Retained draft" /></label>
        </composer.ComposerFrame>
      );
    }

    // GIVEN
    const view = render(<Example recording={false} />);
    expect(screen.getByRole("button", { name: "Choose model" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Send draft" })).toBeVisible();
    // WHEN
    view.rerender(<Example recording />);
    // THEN
    expect(screen.getByText("Consumer recording footer")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Choose model" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send draft" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("Retained draft");
    expect(screen.getByText("Review ui-lib")).toBeVisible();
    expect(screen.getByText("Draft saved locally")).toBeVisible();
    view.rerender(<Example recording={false} />);
    expect(screen.queryByText("Consumer recording footer")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose model" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Send draft" })).toBeVisible();
  });
});
