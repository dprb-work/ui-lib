import { FileCode2 } from "lucide-react";
import { useChatPresentation } from "./chat-presentation-context";
import { CodeText } from "./CodeText";
import { ChatBlock } from "./ChatBlock";

export type CodeBlockProps = (
  | { code: string; data?: never }
  | { data: unknown; code?: never }
) & {
  language?: string;
  filename?: string;
  startLine?: number;
  className?: string;
  path?: string;
  endLine?: number;
  revision?: string;
  href?: string;
  onNavigate?: (target: {
    path: string;
    line?: number;
    revision?: string;
  }) => void;
};
export function CodeBlock(props: CodeBlockProps) {
  const {
    language,
    filename,
    startLine,
    className,
    path,
    endLine,
    revision,
    href,
    onNavigate,
  } = props;
  const isJson = props.code === undefined;
  const code = props.code ?? safeJson(props.data);
  const resolvedLanguage = language ?? (isJson ? "json" : undefined);
  const endLineLabel = endLine && endLine !== startLine ? `-${endLine}` : "";
  const fileLabel = path && startLine ? `${path}:${startLine}${endLineLabel}` : path;
  const title = fileLabel ?? filename ?? (isJson ? "Structured data" : "Code");
  const { wrapText } = useChatPresentation();
  return (
    <ChatBlock
      title={title}
      language={resolvedLanguage}
      icon={path ? <FileCode2 aria-hidden="true" size={16} /> : undefined}
      href={href}
      onTitleClick={
        path && onNavigate
          ? () => onNavigate({
              path,
              ...(startLine === undefined ? {} : { line: startLine }),
              ...(revision === undefined ? {} : { revision }),
            })
          : undefined
      }
      actions={[{ kind: "copy", text: code, label: path ? "Copy file excerpt" : "Copy code" }]}
      expansion="scroll"
      className={className}
    >
      <CodeText
        code={code}
        language={resolvedLanguage}
        startLine={startLine}
        wrap={wrapText}
        aria-label="Source code"
      />
    </ChatBlock>
  );
}

function safeJson(data: unknown) {
  const ancestors: object[] = [];
  try {
    return (
      JSON.stringify(
        data,
        function (_key, value: unknown) {
          if (typeof value === "object" && value) {
            while (ancestors.length > 0 && ancestors.at(-1) !== this)
              ancestors.pop();
            if (ancestors.includes(value)) return "[Circular]";
            ancestors.push(value);
          }
          return typeof value === "bigint" ? String(value) : value;
        },
        2,
      ) ?? "undefined"
    );
  } catch {
    return "Unable to serialize this data.";
  }
}
