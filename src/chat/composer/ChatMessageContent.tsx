import { type ReactNode, useState } from "react";

import { CopyButton, Tooltip } from "../../components/Interactions";

import { AssistantMarkdown } from "../content/AssistantMarkdown";
import { TraceRow } from "../content/TraceRow";
import { TranscriptEntry } from "./ChatTranscript";

export type ChatMessageContentProps = {
  role: "user" | "assistant" | "tool" | "system";
  text: string;
  reasoning?: string;
  streaming?: boolean;
  durationMs?: number;
  attachments?: ReactNode;
  tool?: ReactNode;
};

// Longer summaries are cut, with the full text behind the disclosure.
const summaryLength = 72;

// The first line is the summary and the remaining lines open underneath. A first line too long for a summary, such as
// minified JSON, a URL or a log line, is cut, and the full text opens underneath instead.
function EventRow({ text }: { text: string }) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const newline = trimmed.indexOf("\n");
  const firstLine = newline === -1 ? trimmed : trimmed.slice(0, newline).trimEnd();
  if (firstLine.length > summaryLength)
    return (
      <TraceRow summary={`${firstLine.slice(0, summaryLength)}…`}>
        <pre>{trimmed}</pre>
      </TraceRow>
    );
  if (newline === -1) return <TraceRow summary={trimmed} />;
  return (
    <TraceRow summary={firstLine}>
      <pre>{trimmed.slice(newline + 1).replace(/^\s*\n/, "")}</pre>
    </TraceRow>
  );
}

// Whether the message has streamed while mounted; a message rendered finished (history) never has.
function useStreamed(streaming: boolean) {
  const [streamed, setStreamed] = useState(streaming);
  if (streaming && !streamed) setStreamed(true);
  return streamed;
}

// The footer appears once the reply has finished, with nothing reserved while it streams. After a streamed reply it
// enters with the transcript's entry fade; a finished message from history shows it in place.
function AssistantActions({ text, durationMs, entering }: { text: string; durationMs?: number; entering: boolean }) {
  return (
    <TranscriptEntry entering={entering} className="transcript__assistant-actions">
      <CopyButton
        className="size-6 [&_svg]:size-3.5"
        text={text}
        label="Copy assistant message"
      />
      {durationMs !== undefined && (
        <Tooltip label="Response duration">
          <span aria-label="Response duration">
            {(durationMs / 1000).toFixed(1)}s
          </span>
        </Tooltip>
      )}
    </TranscriptEntry>
  );
}

export function ChatMessageContent({
  role,
  text,
  reasoning,
  streaming = false,
  durationMs,
  attachments,
  tool,
}: ChatMessageContentProps) {
  const streamed = useStreamed(streaming);
  if (role === "user") {
    return (
      <div className="transcript__user-bubble">
        {text}
        {attachments}
      </div>
    );
  }

  if (role === "tool" && tool) {
    return (
      <>
        {tool}
        {attachments}
      </>
    );
  }

  // Plain tool and session text uses the same trace row as markdown details, not a separate disclosure.
  if (role === "tool" || role === "system") {
    return (
      <>
        <EventRow text={text} />
        {attachments}
      </>
    );
  }

  return (
    <div className="transcript__assistant-body">
      {reasoning && (
        <div className="transcript__reasoning">
          <AssistantMarkdown content={reasoning} />
        </div>
      )}
      {text && <AssistantMarkdown content={text} />}
      {attachments}
      {tool}
      {text && !streaming && (
        <AssistantActions text={text} durationMs={durationMs} entering={streamed} />
      )}
    </div>
  );
}
