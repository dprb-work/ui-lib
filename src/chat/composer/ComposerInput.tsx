import {
  type KeyboardEvent,
  type Ref,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { cn } from "../../cn";
import { useEdgeFade } from "../../components/useEdgeFade";

export type ComposerCommand = {
  name: string;
  description?: string | undefined;
  input?:
    | string
    | { hint?: string | undefined; attachments?: boolean | undefined }
    | undefined;
};

export type ComposerSkill = {
  name: string;
  description?: string | undefined;
  invocation: string | { modelInvocable: boolean; userInvocable: boolean };
};

export type ComposerInputProps = {
  id?: string;
  inputRef?: Ref<HTMLTextAreaElement>;
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (value: string) => void;
  commands: readonly ComposerCommand[];
  skills: readonly ComposerSkill[];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  ariaDescribedBy?: string;
  submitOnEnter?: boolean;
};

type Completion = {
  value: string;
  description?: string;
  start: number;
  end: number;
  kind: "command" | "skill";
};

const resizeDurationMs = 120;

function completionsFor(
  value: string,
  cursor: number,
  commands: readonly ComposerCommand[],
  skills: readonly ComposerSkill[],
): Completion[] {
  const beforeCursor = value.slice(0, cursor);
  const command = /^\/(\S*)$/.exec(beforeCursor);
  if (command) {
    const query = command[1];
    if (query === undefined) return [];
    return commands
      .filter((item) =>
        item.name.toLocaleLowerCase().startsWith(query.toLocaleLowerCase()),
      )
      .map((item) => ({
        value: typeof item.input === "string" ? item.input : `/${item.name}`,
        description: item.description,
        start: 0,
        end: cursor,
        kind: "command" as const,
      }));
  }

  const skill = /\$([\w-]*)$/.exec(beforeCursor);
  if (!skill) return [];
  const query = skill[1];
  const matched = skill[0];
  if (query === undefined || matched === undefined) return [];
  const start = cursor - matched.length;
  return skills
    .filter(
      (item) =>
        item.name.toLocaleLowerCase().startsWith(query.toLocaleLowerCase()) &&
        (typeof item.invocation === "string" || item.invocation.userInvocable),
    )
    .map((item) => ({
      value:
        typeof item.invocation === "string" ? item.invocation : `$${item.name}`,
      description: item.description,
      start,
      end: cursor,
      kind: "skill" as const,
    }));
}

export function ComposerInput({
  id,
  inputRef,
  value,
  onValueChange,
  onSubmit,
  commands,
  skills,
  disabled = false,
  placeholder = "Message…",
  className,
  ariaDescribedBy,
  submitOnEnter = true,
}: ComposerInputProps) {
  const listboxId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const targetHeight = useRef<number | null>(null);
  const resizeAnimation = useRef<Animation | null>(null);
  const [cursor, setCursor] = useState(value.length);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const completions = useMemo(
    () => completionsFor(value, cursor, commands, skills),
    [commands, cursor, skills, value],
  );
  useImperativeHandle(inputRef, () => textarea.current!, []);
  const visible = open && completions.length > 0;

  // The textarea always takes its natural height at once, so it never scrolls or shows a scrollbar mid-animation;
  // only the clipping wrapper animates, and only when the line count changes, so typing never restarts it.
  useLayoutEffect(() => {
    const element = textarea.current;
    const wrapper = clip.current;
    if (!element || !wrapper) return;
    const height = element.getBoundingClientRect().height;
    const previousTarget = targetHeight.current;
    targetHeight.current = height;
    if (previousTarget === null || previousTarget === height) return;

    // Mid-animation the wrapper shows the animated height; at rest it already shows the new one, so start from the old target.
    const running = resizeAnimation.current?.playState === "running";
    const from = running ? wrapper.getBoundingClientRect().height : previousTarget;
    resizeAnimation.current?.cancel();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    resizeAnimation.current = wrapper.animate(
      [{ height: `${from}px` }, { height: `${height}px` }],
      { duration: resizeDurationMs, easing: "ease-out" },
    );
  }, [value]);

  useEdgeFade(textarea, "y", value);

  useLayoutEffect(() => () => resizeAnimation.current?.cancel(), []);

  function updateValue(next: string, nextCursor: number) {
    onValueChange(next);
    setCursor(nextCursor);
    setActive(0);
    setOpen(true);
  }

  function select(completion: Completion) {
    const next = `${value.slice(0, completion.start)}${completion.value}${value.slice(completion.end)}`;
    const nextCursor = completion.start + completion.value.length;
    onValueChange(next);
    setCursor(nextCursor);
    setOpen(false);
    requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    if (visible && event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => (current + 1) % completions.length);
      return;
    }
    if (visible && event.key === "ArrowUp") {
      event.preventDefault();
      setActive(
        (current) => (current - 1 + completions.length) % completions.length,
      );
      return;
    }
    if (visible && event.key === "Tab") {
      event.preventDefault();
      const completion = completions[active];
      if (completion) select(completion);
      return;
    }
    if (event.key === "Escape" && visible) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (
      submitOnEnter &&
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      setOpen(false);
      onSubmit(value);
    }
  }

  return (
    <div className="relative">
      {/* The message field is the composer's own surface: no field border at rest; the frame draws the divider below it. */}
      {/* It keeps the line-field states: hover and press tint it neutrally, and keyboard focus paints the focus role along its
          bottom edge. The wrapper paints them, so the textarea's edge fade never hides the focus mark on a long draft. */}
      {/* Clips only vertically: the textarea reaches past this box to the frame edge so its scrollbar sits flush. */}
      <div
        ref={clip}
        className={cn(
          "relative overflow-x-visible overflow-y-clip [--ui-control-fill:transparent] [--ui-feedback-tint:var(--color-ui-foreground)] [--ui-hover-weight:6%] [--ui-press-weight:12%]",
          "has-[>textarea:enabled]:hover:bg-ui-hover-fill has-[>textarea:enabled]:active:bg-ui-press-fill",
          "focus-within:after:absolute focus-within:after:inset-x-0 focus-within:after:bottom-0 focus-within:after:h-0.5 focus-within:after:bg-ui-focus",
        )}
      >
      <textarea
        ref={textarea}
        id={id}
        rows={1}
        value={value}
        onChange={(event) =>
          updateValue(
            event.target.value,
            event.target.selectionStart ?? event.target.value.length,
          )
        }
        onSelect={(event) =>
          setCursor(event.currentTarget.selectionStart ?? value.length)
        }
        onBlur={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onKeyDown={keyDown}
        disabled={disabled}
        placeholder={placeholder}
        className={cn("composer-input ui-edge-fade-y [--ui-edge-fade-size:0.25rem] [scrollbar-gutter:stable]", className)}
        aria-describedby={ariaDescribedBy}
        aria-autocomplete="list"
        aria-controls={visible ? listboxId : undefined}
      />
      </div>
      <p className="sr-only" aria-live="polite">
        {visible
          ? `${completions[active]?.kind === "command" ? "Command" : "Skill"} completion ${active + 1} of ${completions.length}: ${completions[active]?.value ?? ""}${completions[active]?.description ? `. ${completions[active].description}` : ""}`
          : ""}
      </p>
      {visible && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Composer completions"
          className="absolute bottom-full z-30 mb-2 max-h-60 w-full overflow-y-auto rounded-md border border-ui-border bg-ui-surface p-1 shadow-lg"
        >
          {completions.map((completion, index) => (
            <button
              key={`${completion.kind}:${completion.value}`}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`block w-full rounded px-2 py-1.5 text-left text-sm ${index === active ? "bg-ui-muted text-ui-foreground" : "text-ui-muted-foreground hover:bg-ui-muted"}`}
              onMouseDown={(event) => {
                event.preventDefault();
                select(completion);
              }}
            >
              <span className="font-mono text-ui-foreground">
                {completion.value}
              </span>
              {completion.description && (
                <span className="ml-2 text-xs">{completion.description}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
