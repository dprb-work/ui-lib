import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { cn } from "../cn";
import { SegmentedControl } from "./SegmentedControl";

export type PaneLayoutProps = {
  menu: ReactNode;
  main: ReactNode;
  sidebar: ReactNode;
  storageKey: string;
  className?: string;
};

type Widths = { menu: number; sidebar: number };
type Side = keyof Widths;
type Pane = Side | "main";

// Minimum usable column widths in CSS pixels, independent of the last resize.
const minimum = { menu: 256, main: 480, sidebar: 320 };
const initial = { menu: 256, sidebar: 352 };
const keyboardStep = 16;
const pages = [
  { value: "menu", label: "Menu" },
  { value: "main", label: "Main" },
  { value: "sidebar", label: "Sidebar" },
] as const;
const pairedPages = pages.slice(1);

function columns(width: number) {
  const pair = minimum.menu + minimum.main;
  if (width < pair) return 1;
  return width < pair + minimum.sidebar ? 2 : 3;
}

function loadWidths(key: string): Widths {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return initial;
    const data: unknown = JSON.parse(stored);
    if (data && typeof data === "object" && "menu" in data && "sidebar" in data &&
      typeof data.menu === "number" && Number.isSafeInteger(data.menu) && data.menu >= minimum.menu &&
      typeof data.sidebar === "number" && Number.isSafeInteger(data.sidebar) && data.sidebar >= minimum.sidebar) {
      return { menu: data.menu, sidebar: data.sidebar };
    }
  } catch {
    // Restricted storage and malformed preferences must not block the panels.
  }
  return initial;
}

function Splitter({ side, id, width, max, resize }: {
  side: Side;
  id: string;
  width: number;
  max: number;
  resize: (width: number, commit: boolean) => void;
}) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  const direction = side === "menu" ? 1 : -1;
  const clamp = (value: number) => Math.max(minimum[side], Math.min(max, Math.round(value)));
  return (
    <span // NOSONAR(S6847,S6819): this is a keyboard-operated window splitter, not a thematic break
      role="separator"
      aria-controls={id}
      aria-orientation="vertical"
      aria-label={`Resize ${side}`}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      aria-valuemin={minimum[side]}
      aria-valuemax={max}
      tabIndex={0} // NOSONAR(S6845): keyboard users resize adjacent columns with the arrow keys
      className={cn(
        "absolute inset-y-0 z-10 w-3 cursor-col-resize touch-none select-none border-l border-ui-border hover:border-ui-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui-focus active:border-ui-accent",
        // The menu divider sits over Main's leading edge so it never covers the menu's scrollbar.
        side === "menu" ? "left-full" : "left-0",
      )}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start && event.currentTarget.hasPointerCapture(event.pointerId)) {
          resize(clamp(start.width + direction * (event.clientX - start.x)), false);
        }
      }}
      onLostPointerCapture={() => {
        if (drag.current && width !== drag.current.width) resize(width, true);
        drag.current = null;
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const delta = event.key === "ArrowLeft" ? -keyboardStep : keyboardStep;
        resize(clamp(width + direction * delta), true);
      }}
    />
  );
}

function stopMove(track: HTMLElement, frame: { current: number | undefined }) {
  if (frame.current === undefined) return;
  cancelAnimationFrame(frame.current);
  frame.current = undefined;
  track.style.scrollSnapType = "";
}

// Like the parked carousel, release snap during a programmatic move so the browser
// doesn't pull intermediate frames back to the nearest page.
function moveTo(track: HTMLElement, target: number, frame: { current: number | undefined }) {
  if (frame.current !== undefined) cancelAnimationFrame(frame.current);
  const from = track.scrollLeft;
  const style = getComputedStyle(track);
  const duration = Number(style.getPropertyValue("--ui-pane-duration-ms") || 250);
  const intensity = Number(style.getPropertyValue("--ui-motion-intensity") || 1);
  const power = Number(style.getPropertyValue("--ui-pane-easing-power") || 3);
  const time = duration * intensity;
  const finish = () => {
    frame.current = undefined;
    track.scrollLeft = target;
    track.style.scrollSnapType = "";
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !Number.isFinite(time) || time <= 0 || from === target) {
    finish();
    return;
  }
  track.style.scrollSnapType = "none";
  const start = performance.now();
  const tick = (now: number) => {
    const progress = Math.max(0, (now - start) / time);
    if (progress >= 1) {
      finish();
      return;
    }
    track.scrollLeft = from + (target - from) * (1 - (1 - progress) ** power);
    frame.current = requestAnimationFrame(tick);
  };
  frame.current = requestAnimationFrame(tick);
}

export function PaneLayout({ menu, main, sidebar, storageKey, className }: PaneLayoutProps) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const frame = useRef<number | undefined>(undefined);
  const aligned = useRef("");
  // Counts loaded panel sets; each new storage key starts a fresh placement on main.
  const [placement, place] = useState(0);
  const [width, setWidth] = useState(0);
  const [preferred, setPreferred] = useState(initial);
  const [page, select] = useState<Pane>("main");
  const count = columns(width);
  const options = count === 1 ? pages : pairedPages;
  const available = width - minimum.main;
  const menuWidth = Math.min(preferred.menu, available - (count === 3 ? minimum.sidebar : 0));
  const sidebarWidth = Math.min(preferred.sidebar, available - menuWidth);
  const besideMain = count === 3 ? sidebarWidth : 0;

  useLayoutEffect(() => {
    const element = track.current;
    if (!element) return;
    const container = element.parentElement;
    if (!container) return;
    let previous: number | undefined;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.floor(entry.contentRect.width);
      if (next === previous) return;
      // Apply the new page grouping before the browser paints the resized frame.
      flushSync(() => {
        if (previous === undefined) {
          setPreferred(loadWidths(storageKey));
          place((current) => current + 1);
        }
        if (previous === undefined || columns(previous) !== columns(next)) select("main");
        setWidth(next);
      });
      previous = next;
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [storageKey]);

  const interrupt = () => {
    if (track.current) stopMove(track.current, frame);
  };

  useLayoutEffect(() => {
    const element = track.current;
    if (!element) return;
    // Realign only for a new width or panel set; a native swipe changes selection halfway through, so let snap finish it.
    const layout = `${width}/${placement}`;
    if (aligned.current !== layout) {
      aligned.current = layout;
      element.scrollLeft = options.findIndex((option) => option.value === page) * element.clientWidth;
    }
    if (element.contains(document.activeElement) && document.activeElement?.closest("[inert]")) {
      element.previousElementSibling?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  }, [width, page, options, placement]);

  useLayoutEffect(() => {
    const element = track.current;
    return () => {
      if (element) stopMove(element, frame);
    };
  }, [width, placement]);

  const resize = (side: Side, size: number, commit: boolean) => {
    const next = { ...preferred, [side]: size };
    setPreferred(next);
    if (commit) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Keep the new size for this session even if persistence is unavailable.
      }
    }
  };

  const choose = (next: Pane) => {
    const element = track.current;
    if (!element) return;
    select(next);
    moveTo(element, options.findIndex((option) => option.value === next) * element.clientWidth, frame);
  };

  return (
    <div className={cn("flex h-full min-h-0 min-w-0 flex-col", className)}>
      {count < 3 && (
        <SegmentedControl<Pane>
          ariaLabel="Pages"
          className="m-2 shrink-0 pointer-coarse:h-11"
          options={options}
          value={page}
          onValueChange={choose}
        />
      )}
      <div
        ref={track}
        className="isolate flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={interrupt}
        onWheel={interrupt}
        onScroll={(event) => {
          const element = event.currentTarget;
          if (frame.current !== undefined || count === 3 || !element.clientWidth) return;
          const index = Math.round(element.scrollLeft / element.clientWidth);
          const option = options[index];
          if (option && option.value !== page) select(option.value);
        }}
      >
        <section
          aria-label="Menu"
          inert={count === 1 ? page !== "menu" : page === "sidebar"}
          className="relative w-full shrink-0 snap-start snap-always"
          style={{ width: count > 1 ? menuWidth : undefined }}
        >
          <div id={`${id}-menu`} className="h-full overflow-auto">{menu}</div>
          {count > 1 && <Splitter side="menu" id={`${id}-menu`} width={menuWidth}
            max={available - besideMain} resize={(size, commit) => resize("menu", size, commit)} />}
        </section>
        <section
          aria-label="Main"
          inert={page !== "main"}
          className={cn("w-full shrink-0 overflow-auto", count === 1 && "snap-start snap-always")}
          style={{ width: count > 1 ? `calc(100% - ${menuWidth + besideMain}px)` : undefined }}
        >
          {main}
        </section>
        <section
          aria-label="Sidebar"
          inert={count < 3 && page !== "sidebar"}
          className="relative w-full shrink-0 snap-start snap-always"
          style={{ width: count === 3 ? sidebarWidth : undefined }}
        >
          <div id={`${id}-sidebar`} className="h-full overflow-auto">{sidebar}</div>
          {count === 3 && <Splitter side="sidebar" id={`${id}-sidebar`} width={sidebarWidth}
            max={available - menuWidth} resize={(size, commit) => resize("sidebar", size, commit)} />}
        </section>
      </div>
    </div>
  );
}
