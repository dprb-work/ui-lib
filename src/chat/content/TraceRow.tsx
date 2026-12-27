import type { ReactNode } from "react";

export type TraceRowProps = {
  summary: ReactNode;
  children?: ReactNode;
};

// One light row for secondary content (tool events, session events, reasoning, details): a muted line, no frame.
// A single line is the whole row; more content opens underneath behind a disclosure.
export function TraceRow({ summary, children }: TraceRowProps) {
  if (!children) return <p className="transcript__trace">{summary}</p>;
  return (
    <details className="transcript__trace">
      <summary>{summary}</summary>
      <div className="transcript__trace-body">{children}</div>
    </details>
  );
}
