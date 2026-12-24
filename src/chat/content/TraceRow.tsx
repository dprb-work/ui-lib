import { type ReactNode, useState } from "react";

export type TraceRowProps = {
  summary: ReactNode;
  children?: ReactNode;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

// One light row for secondary content (tool events, session events, reasoning, details): a muted line, no frame.
// A single line is the whole row; more content opens underneath behind a disclosure.
export function TraceRow({ summary, children, defaultOpen = false, onOpenChange }: TraceRowProps) {
  // The row starts from the preference it mounted with; a later change of the preference only reaches new rows.
  const [initialOpen] = useState(defaultOpen);
  if (!children) return <p className="transcript__trace">{summary}</p>;
  return (
    <details className="transcript__trace" open={initialOpen} onToggle={(event) => onOpenChange?.(event.currentTarget.open)}>
      <summary>{summary}</summary>
      <div className="transcript__trace-body">{children}</div>
    </details>
  );
}
