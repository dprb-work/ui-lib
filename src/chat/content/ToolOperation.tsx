import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { ActivityStatus, type OperationState } from "./ActivityStatus";
import { ChatBlock } from "./ChatBlock";
import type { CodeLanguage } from "./CodeLanguageIcon";
import { CodeText } from "./CodeText";
import { useChatPresentation } from "./chat-presentation-context";

export type OperationData = {
  name: string;
  input: string;
  output?: string;
  state: OperationState;
  language?: CodeLanguage;
  path?: string;
};

export type ToolOperationProps = {
  operation: OperationData;
  streamingInput?: boolean;
  inputContent?: ReactNode;
  output?: ReactNode;
};

function ToolOperationText({
  text,
  label,
  active,
  language,
  streaming,
}: {
  text: string;
  label: string;
  active: boolean;
  language?: string;
  streaming?: boolean;
}) {
  const { wrapText } = useChatPresentation();
  const viewport = useRef<HTMLPreElement>(null);
  const [following, setFollowing] = useState(true);

  useLayoutEffect(() => {
    if (active && following && viewport.current) {
      viewport.current.scrollTo({
        top: viewport.current.scrollHeight,
        behavior: "instant",
      });
    }
  }, [text, active, following]);

  return (
    <CodeText
      code={text || " "}
      language={language}
      streaming={streaming}
      wrap={wrapText}
      ref={viewport}
      aria-label={label}
      aria-live={active && following ? "polite" : "off"}
      onScroll={(event) => {
        const element = event.currentTarget;
        setFollowing(
          element.scrollHeight - element.clientHeight - element.scrollTop < 1,
        );
      }}
    />
  );
}

export function ToolOperation({
  operation,
  streamingInput = false,
  inputContent,
  output,
}: ToolOperationProps) {
  const active = operation.state === "running";

  return (
    <ChatBlock
      title={operation.name}
      label={
        operation.path
          ? `${operation.name} · ${operation.path}`
          : operation.name
      }
      metadata={[
        operation.path,
        operation.state !== "completed" && (
          <ActivityStatus key="status" state={operation.state} />
        ),
      ]}
      language={operation.language}
      busy={active}
      expansion="scroll"
    >
      {inputContent === undefined ? (
        <ToolOperationText
          text={operation.input}
          label="Input"
          active={active}
          language={operation.language}
          streaming={streamingInput}
        />
      ) : (
        <div aria-label="Input">{inputContent}</div>
      )}
      {(output !== undefined || operation.output !== undefined) && (
        <div className="border-t border-ui-border">
          {output ?? (
            <ToolOperationText
              text={operation.output ?? ""}
              label="Output"
              active={active}
            />
          )}
        </div>
      )}
    </ChatBlock>
  );
}
