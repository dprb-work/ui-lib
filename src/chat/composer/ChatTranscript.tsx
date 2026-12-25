import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type KeyboardEvent,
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

// A reader scrolling back within this many pixels of the bottom returns to following.
const followThreshold = 48;
// Scroll positions this many pixels apart count as one: browsers snap scrollTop to device pixels.
const positionTolerance = 1;
// Matches the entry keyframe names in styles.css.
const entryAnimationPrefix = "transcript-entry";
// Following eases toward the growing bottom: each frame closes the remaining distance with this time constant, never
// faster than the speed cap, so a block that appears at once still scrolls in smoothly.
const followEaseMs = 100;
// Pixels per second.
const followSpeedCap = 1200;
// A frame after a long pause, such as a hidden tab, moves at most this many milliseconds' worth.
const followFrameCapMs = 50;
// A scroll animation stops once it is this many pixels from its target.
const settleDistance = 0.5;
// Jumping to the latest uses the same speed cap, but a long distance never takes longer than this.
const jumpDurationCapMs = 400;
// Keys whose default action scrolls the transcript up.
const upwardScrollKeys: Record<string, true> = { ArrowUp: true, PageUp: true, Home: true };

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
 * A block that appears inside a message after the message mounted, such as the assistant footer once a reply finishes
 * streaming. It enters with the transcript's entry motion when it mounts with `entering`, and renders in place
 * otherwise (history, re-renders).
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
  // The last scrollTop the transcript knows of: its own last write or the position at the last scroll event. The scroll
  // event a write causes reports this position, and a reader scroll is measured from it, even mid-chase.
  const knownTop = useRef(0);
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

  function setScrollTop(element: HTMLDivElement, top: number) {
    element.scrollTop = top;
    knownTop.current = element.scrollTop;
  }

  function setFollow(next: boolean) {
    follow.current = next;
    setFollowing(next);
  }

  function stepScroll(now: number) {
    const element = viewport.current;
    const motion = scroll.current;
    if (!element || !motion) return;
    if (!follow.current) {
      scroll.current = null;
      return;
    }
    // A reader scroll can land between a scroll event and this frame; it ends following before the chase writes over it.
    if (readerMovedUp(element)) {
      setFollow(false);
      scroll.current = null;
      return;
    }
    const target = element.scrollHeight - element.clientHeight;
    // A clamp or a reader scroll down; continue from where the viewport really is.
    if (Math.abs(element.scrollTop - motion.position) > positionTolerance)
      motion.position = element.scrollTop;
    // A frame's timestamp is when the frame began, which can precede the performance.now() an animation started at;
    // clamping keeps the first frame from moving backward.
    if (motion.jump) {
      const progress = Math.min(1, Math.max(0, (now - motion.jump.start) / motion.jump.duration));
      motion.position =
        motion.jump.from + (target - motion.jump.from) * easeOutCubic(progress);
      if (progress === 1) motion.jump = null;
    } else {
      const distance = target - motion.position;
      if (distance <= settleDistance) {
        setScrollTop(element, target);
        scroll.current = null;
        return;
      }
      const elapsed = Math.min(Math.max(0, now - motion.last), followFrameCapMs);
      motion.position += Math.min(
        distance * (1 - Math.exp(-elapsed / followEaseMs)),
        (followSpeedCap * elapsed) / 1000,
      );
    }
    motion.last = now;
    setScrollTop(element, motion.position);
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
    if (prefersReducedMotion()) setScrollTop(element, element.scrollHeight);
    else startScroll(element, null);
  }

  // Scrolls to the latest and follows from there.
  function jumpToLatest(element: HTMLDivElement) {
    setFollow(true);
    const distance = element.scrollHeight - element.clientHeight - element.scrollTop;
    if (prefersReducedMotion() || distance <= settleDistance) {
      setScrollTop(element, element.scrollHeight);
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
      if (follow.current) setScrollTop(element, element.scrollHeight);
    } else if (sent) {
      jumpToLatest(element);
    } else if (isPrepend(messages, previousMessages)) {
      setScrollTop(element, element.scrollTop + element.scrollHeight - last.scrollHeight);
    } else if (follow.current) {
      followBottom(element);
    }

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
      scroll.current = null;
    };
  }, []);

  // Every scroll is the reader's (wheel, touch, keys, a focus move, find in page, an anchor, a scrollbar drag) except
  // the transcript's own, which lands on the known position, and a clamp, which the browser applies when the content
  // or the viewport shrinks and which always lands on the bottom. Scroll anchoring is off (overflow-anchor: none), so
  // content changing size above the viewport never moves scrollTop.
  function isClamped(element: HTMLDivElement) {
    return element.scrollTop >= element.scrollHeight - element.clientHeight - positionTolerance;
  }

  function readerMovedUp(element: HTMLDivElement) {
    return !isClamped(element) && element.scrollTop < knownTop.current - positionTolerance;
  }

  // Any upward scroll by the reader ends following at once; scrolling down to near the bottom, or a clamp onto it,
  // resumes following.
  function handleScroll(element: HTMLDivElement) {
    const top = element.scrollTop;
    const upward = readerMovedUp(element);
    const resumable =
      (isClamped(element) || top > knownTop.current + positionTolerance) && isAtBottom(element);
    knownTop.current = top;
    if (follow.current) {
      if (upward) setFollow(false);
    } else if (resumable) {
      setFollow(true);
    }
  }

  // The attribute stays until every entry animation in the message has ended, so a later
  // re-render or a block that is still moving keeps its motion.
  function settleEntry(event: AnimationEvent<HTMLElement>, id: string) {
    if (entryMoving(event.currentTarget)) return;
    setEntering((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  // The chase sets scrollTop every frame, which cancels the browser's animated keyboard scroll before its first step,
  // so a key that scrolls up ends following before its scroll starts. A control that handles the key prevents its
  // default, a text field keeps the key for its caret, and Space on a control activates it instead of scrolling.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const scrollsUp =
      upwardScrollKeys[event.key] ||
      (event.key === " " && event.shiftKey && event.target === event.currentTarget);
    if (
      !follow.current ||
      event.defaultPrevented ||
      !scrollsUp ||
      event.currentTarget.scrollTop <= positionTolerance
    )
      return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest("input, textarea, select"))
    )
      return;
    setFollow(false);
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
          onKeyDown={handleKeyDown}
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
