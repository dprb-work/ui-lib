import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type ReactNode,
} from "react";
import { ArrowDown } from "lucide-react";

import { cn } from "../../cn";
import { IconButton } from "../../components/IconButton";
import { useChatPresentation } from "../content/ChatPresentation";

export type ChatTranscriptProps<T extends { id: string; role: string }> = {
  messages: readonly T[];
  queuedMessages?: readonly T[];
  running: boolean;
  history?: ReactNode;
  renderMessage: (message: T) => ReactNode;
  renderQueuedMessage?: (message: T) => ReactNode;
  initialPosition?: "start" | "latest";
  followKey?: string | number;
  className?: string;
};

type MessageBoundaryProps<T extends { id: string; role: string }> = {
  message: T;
  renderMessage: (message: T) => ReactNode;
};

function MessageBoundary<T extends { id: string; role: string }>({
  message,
  renderMessage,
}: MessageBoundaryProps<T>) {
  return renderMessage(message);
}

const MemoizedMessageBoundary = memo(MessageBoundary) as typeof MessageBoundary;

const followThreshold = 48;
// A scroll within this long after reader input counts as the reader's own.
const readerInputWindowMs = 600;
const scrollKeys: Record<string, true> = { ArrowUp: true, ArrowDown: true, PageUp: true, PageDown: true, Home: true, End: true, " ": true };
// Matches the entry keyframe names in styles.css.
const entryAnimationPrefix = "transcript-entry";
// Following eases toward the growing bottom: each frame closes the remaining distance with this time constant, never
// faster than the speed cap, so a block that appears at once still scrolls in smoothly.
const followEaseMs = 100;
const followSpeedCap = 1200; // px per second
// Jumping to the latest uses the same speed cap, but a long distance never takes longer than this.
const jumpDurationCapMs = 400;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeOutCubic(progress: number) {
  return 1 - (1 - progress) ** 3;
}

// An ease-out cubic starts at three times its average speed, so this duration keeps its fastest frame at the speed cap
// until the duration cap takes over.
function jumpDuration(distance: number) {
  return Math.min(jumpDurationCapMs, ((3 * distance) / followSpeedCap) * 1000);
}

// True while an entry animation still runs on the element or inside it.
function entryMoving(element: Element) {
  return element
    .getAnimations({ subtree: true })
    .some(
      (animation) =>
        animation instanceof CSSAnimation &&
        animation.animationName.startsWith(entryAnimationPrefix),
    );
}

export type TranscriptEntryProps = {
  /** Whether the block enters with motion; read once, when the block mounts. */
  entering: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * A block that appears inside a message while it streams, such as a chart or a table. It enters with the transcript's
 * entry motion when it mounts with `entering`, and renders in place otherwise (history, re-renders).
 */
export function TranscriptEntry({ entering, className, children }: TranscriptEntryProps) {
  const [active, setActive] = useState(entering);
  return (
    <div
      className={className}
      data-entering={active ? "" : undefined}
      onAnimationEnd={(event) => {
        if (!entryMoving(event.currentTarget)) setActive(false);
      }}
    >
      {children}
    </div>
  );
}

function isPrepend<T extends { id: string }>(
  messages: readonly T[],
  previousMessages: readonly T[],
) {
  if (
    previousMessages.length === 0 ||
    messages.length <= previousMessages.length
  )
    return false;
  return previousMessages.every(
    (message, index) =>
      messages[messages.length - previousMessages.length + index]?.id ===
      message.id,
  );
}

// Only messages appended after the last rendered one enter; a first render, a prepended
// history page or a replaced conversation renders in place. An empty transcript has no
// last message, so a send (a new followKey) is what marks its first messages as appended.
function appendedIds<T extends { id: string }>(
  messages: readonly T[],
  previousMessages: readonly T[],
  sent: boolean,
) {
  const last = previousMessages.at(-1);
  if (!last) return sent ? messages.map((message) => message.id) : [];
  const index = messages.findIndex((message) => message.id === last.id);
  return index === -1
    ? []
    : messages.slice(index + 1).map((message) => message.id);
}

function isAtBottom(element: HTMLDivElement) {
  return (
    element.scrollHeight - element.scrollTop - element.clientHeight <
    followThreshold
  );
}

export function ChatTranscript<T extends { id: string; role: string }>({
  messages,
  queuedMessages = [],
  running,
  history,
  renderMessage,
  renderQueuedMessage,
  initialPosition = "latest",
  followKey,
  className,
}: ChatTranscriptProps<T>) {
  const { density } = useChatPresentation();
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const follow = useRef(initialPosition === "latest");
  // The furthest scrollTop reached since following began.
  const followPeak = useRef(0);
  // When the reader last scrolled by wheel, touch, scroll key or a press on the viewport.
  const lastInput = useRef(-Infinity);
  // The running scroll animation: a jump to the latest, then (or only) the follow chase.
  const scroll = useRef<{
    frame: number;
    position: number;
    last: number;
    jump: { from: number; start: number; duration: number } | null;
  } | null>(null);
  const previous = useRef<{
    messages: readonly T[];
    scrollHeight: number;
    followKey: string | number | undefined;
  } | null>(null);
  const [following, setFollowing] = useState(initialPosition === "latest");
  const [entering, setEntering] = useState<ReadonlySet<string>>(new Set());

  function stepScroll(now: number) {
    const element = viewport.current;
    const motion = scroll.current;
    if (!element || !motion) return;
    if (!follow.current) {
      scroll.current = null;
      return;
    }
    const target = element.scrollHeight - element.clientHeight;
    // The browser clamps scrollTop when content shrinks; continue from where the viewport really is.
    if (Math.abs(element.scrollTop - motion.position) > 1)
      motion.position = element.scrollTop;
    if (motion.jump) {
      const progress = Math.min(1, (now - motion.jump.start) / motion.jump.duration);
      motion.position =
        motion.jump.from + (target - motion.jump.from) * easeOutCubic(progress);
      if (progress === 1) motion.jump = null;
    } else {
      const distance = target - motion.position;
      if (distance <= 0.5) {
        element.scrollTop = target;
        scroll.current = null;
        return;
      }
      const elapsed = Math.min(now - motion.last, 50);
      motion.position += Math.min(
        distance * (1 - Math.exp(-elapsed / followEaseMs)),
        (followSpeedCap * elapsed) / 1000,
      );
    }
    motion.last = now;
    element.scrollTop = motion.position;
    motion.frame = requestAnimationFrame(stepScroll);
  }

  function startScroll(
    element: HTMLDivElement,
    jump: { from: number; start: number; duration: number } | null,
  ) {
    if (scroll.current) {
      if (jump) scroll.current.jump = jump;
      return;
    }
    scroll.current = {
      frame: requestAnimationFrame(stepScroll),
      position: element.scrollTop,
      last: performance.now(),
      jump,
    };
  }

  // Keeps a followed transcript at its growing bottom.
  function followBottom(element: HTMLDivElement) {
    if (prefersReducedMotion()) element.scrollTop = element.scrollHeight;
    else startScroll(element, null);
  }

  // Scrolls to the latest and follows from there.
  function jumpToLatest(element: HTMLDivElement) {
    follow.current = true;
    setFollowing(true);
    followPeak.current = element.scrollTop;
    const distance = element.scrollHeight - element.clientHeight - element.scrollTop;
    if (prefersReducedMotion() || distance <= 0.5) {
      element.scrollTop = element.scrollHeight;
      return;
    }
    startScroll(element, {
      from: element.scrollTop,
      start: performance.now(),
      duration: jumpDuration(distance),
    });
  }

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;

    const last = previous.current;
    const previousMessages = last?.messages ?? [];
    const sent = last !== null && followKey !== last.followKey;
    if (!last) {
      if (follow.current) element.scrollTop = element.scrollHeight;
    } else if (sent) {
      jumpToLatest(element);
    } else if (isPrepend(messages, previousMessages)) {
      element.scrollTop += element.scrollHeight - last.scrollHeight;
    } else if (follow.current) {
      followBottom(element);
    }
    if (follow.current)
      followPeak.current = Math.max(followPeak.current, element.scrollTop);

    const appended = last ? appendedIds(messages, previousMessages, sent) : [];
    if (appended.length > 0)
      setEntering((current) => new Set([...current, ...appended]));

    previous.current = {
      messages,
      scrollHeight: element.scrollHeight,
      followKey,
    };
  }, [messages, running, followKey]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;

    const observer = new ResizeObserver(() => {
      if (follow.current) followBottom(element);
      if (previous.current) previous.current.scrollHeight = element.scrollHeight;
    });
    observer.observe(element);
    if (content.current) observer.observe(content.current);
    return () => {
      observer.disconnect();
      if (scroll.current) cancelAnimationFrame(scroll.current.frame);
    };
  }, []);

  function updateFollowing(element: HTMLDivElement) {
    const next = isAtBottom(element);
    follow.current = next;
    followPeak.current = element.scrollTop;
    setFollowing(next);
  }

  // While following, a position change without recent reader input is a layout shift (content
  // growing, shrinking or clamping) and never ends following. Following ends only once the reader
  // has scrolled up more than the follow threshold from the furthest point followed to.
  function handleScroll(element: HTMLDivElement) {
    if (follow.current) {
      followPeak.current = Math.max(followPeak.current, element.scrollTop);
      const reading = performance.now() - lastInput.current < readerInputWindowMs;
      if (!reading || element.scrollTop > followPeak.current - followThreshold) {
        if (!reading) followBottom(element);
        return;
      }
    }
    updateFollowing(element);
  }

  function markInput() {
    lastInput.current = performance.now();
  }

  // The attribute stays until every entry animation in the message has ended, so a later
  // re-render or a block that is still moving keeps its motion.
  function settleEntry(event: AnimationEvent<HTMLElement>, id: string) {
    if (entryMoving(event.currentTarget)) return;
    setEntering((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  return (
    <section
      className={cn(
        "transcript",
        density === "compact" && "transcript--compact",
        className,
      )}
      aria-label="Conversation transcript"
    >
      <div className="transcript__body">
        <div
          ref={viewport}
          role="log"
          aria-live="polite"
          aria-busy={running}
          aria-label="Conversation messages"
          tabIndex={0}
          className="transcript__viewport"
          onScroll={(event) => handleScroll(event.currentTarget)}
          onWheel={markInput}
          onTouchMove={markInput}
          onPointerDown={markInput}
          onKeyDown={(event) => {
            if (scrollKeys[event.key]) markInput();
          }}
        >
          <div ref={content} className="transcript__content">
            {history && <div className="transcript__history">{history}</div>}
            {messages.length === 0 && (
              <p className="transcript__empty">No messages yet.</p>
            )}
            {running && (
              <p role="status" className="sr-only">
                Assistant is working…
              </p>
            )}
            {messages.map((message) => (
              <article
                key={message.id}
                aria-label={`${message.role} message`}
                className={`transcript__message transcript__message--${message.role}`}
                data-entering={entering.has(message.id) ? "" : undefined}
                onAnimationEnd={(event) => settleEntry(event, message.id)}
              >
                <MemoizedMessageBoundary
                  message={message}
                  renderMessage={renderMessage}
                />
              </article>
            ))}
          </div>
        </div>
        {queuedMessages.length > 0 && (
          <div className="transcript__queued" aria-label="Queued messages">
            {queuedMessages.map((message) => (
              <article
                key={message.id}
                aria-label="Queued user message"
                className="transcript__message transcript__message--user transcript__message--queued"
              >
                <MemoizedMessageBoundary
                  message={message}
                  renderMessage={renderQueuedMessage ?? renderMessage}
                />
              </article>
            ))}
          </div>
        )}
      </div>
      {!following && (
        <div className="transcript__return-anchor">
          <IconButton
            label="Return to latest"
            variant="secondary"
            className="transcript__return"
            indicator={running}
            onClick={() => {
              const element = viewport.current;
              if (!element) return;
              jumpToLatest(element);
              element.focus();
            }}
          >
            <ArrowDown aria-hidden="true" />
          </IconButton>
        </div>
      )}
    </section>
  );
}
