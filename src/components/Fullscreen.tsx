import { X } from "lucide-react";
import {
  type RefObject,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "../cn";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { Dialog, TooltipProvider } from "./Interactions";

export type FullscreenProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  trigger: ReactElement;
  children: ReactNode;
  closeLabel: string;
  className?: string | undefined;
  overlayClassName?: string | undefined;
  zoomable?: boolean | undefined;
};

// The zoom contract: scale 1 is the fitted view; the wheel multiplies the scale
// by exp(-deltaY * wheelRate), so one 100px wheel notch is about 16 percent.
const zoom = {
  minimum: 1,
  maximum: 8,
  wheelRate: 0.0015,
  keyStep: 1.25,
  wheelLinePixels: 16,
} as const;

type ZoomView = { scale: number; x: number; y: number };
type ViewportSize = { width: number; height: number };
type Point = { x: number; y: number };

const fittedView: ZoomView = { scale: 1, x: 0, y: 0 };

// Keep the zoomed layer covering the viewport so panning never reveals empty space.
function clampedView(view: ZoomView, size: ViewportSize): ZoomView {
  const scale = Math.min(zoom.maximum, Math.max(zoom.minimum, view.scale));
  return {
    scale,
    x: Math.min(0, Math.max(size.width - size.width * scale, view.x)),
    y: Math.min(0, Math.max(size.height - size.height * scale, view.y)),
  };
}

// Scale around a viewport point so the content under the pointer stays in place.
function zoomedAt(view: ZoomView, factor: number, anchor: Point, size: ViewportSize): ZoomView {
  const scale = Math.min(zoom.maximum, Math.max(zoom.minimum, view.scale * factor));
  const ratio = scale / view.scale;
  return clampedView({ scale, x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio }, size);
}

type Gesture =
  | { kind: "pan"; origin: Point; view: ZoomView }
  | { kind: "pinch"; distance: number; midpoint: Point; view: ZoomView };

// Pointer-downs on these keep their normal click behavior; they never start a pan or pinch.
const interactiveSelector = "a, button, input, select, textarea, label, [role='button'], [role='tab'], [contenteditable='true']";

function ZoomViewport({ children, view, viewport, onViewChange }: { children: ReactNode; view: ZoomView; viewport: RefObject<HTMLDivElement | null>; onViewChange: (change: (view: ZoomView) => ZoomView) => void }) {
  const content = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);

  useEffect(() => {
    const element = viewport.current;
    const scroller = content.current;
    if (!element || !scroller) return;
    // React registers wheel listeners as passive; zooming must cancel the page scroll.
    const onWheel = (event: WheelEvent) => {
      // Content taller than the screen keeps wheel scrolling; Ctrl+wheel (and trackpad pinch) still zooms.
      if (!event.ctrlKey && scroller.scrollHeight > scroller.clientHeight) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * zoom.wheelLinePixels : event.deltaY;
      onViewChange((current) => zoomedAt(current, Math.exp(-delta * zoom.wheelRate), { x: event.clientX - box.left, y: event.clientY - box.top }, box));
    };
    // A smaller viewport (window resize, phone rotation) must not leave the zoomed layer off screen.
    const resize = new ResizeObserver(() => onViewChange((current) => clampedView(current, element.getBoundingClientRect())));
    element.addEventListener("wheel", onWheel, { passive: false });
    resize.observe(element);
    return () => {
      element.removeEventListener("wheel", onWheel);
      resize.disconnect();
    };
  }, [viewport, onViewChange]);

  function local(event: PointerEvent<HTMLDivElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function startGesture() {
    const points = [...pointers.current.values()];
    if (points.length >= 2) {
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      gesture.current = { kind: "pinch", distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y), midpoint, view };
    } else if (points.length === 1 && view.scale > zoom.minimum) gesture.current = { kind: "pan", origin: points[0], view };
    else gesture.current = null;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(interactiveSelector)) return;
    pointers.current.set(event.pointerId, local(event));
    startGesture();
    if (gesture.current) event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, local(event));
    const active = gesture.current;
    if (!active) return;
    const box = event.currentTarget.getBoundingClientRect();
    const points = [...pointers.current.values()];
    if (active.kind === "pinch" && points.length >= 2) {
      // Move the starting view with the fingers' midpoint, then scale around the current midpoint.
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const moved = { ...active.view, x: active.view.x + midpoint.x - active.midpoint.x, y: active.view.y + midpoint.y - active.midpoint.y };
      onViewChange(() => zoomedAt(moved, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) / active.distance, midpoint, box));
    } else if (active.kind === "pan") {
      const point = points[0];
      onViewChange(() => clampedView({ ...active.view, x: active.view.x + point.x - active.origin.x, y: active.view.y + point.y - active.origin.y }, box));
    }
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    startGesture();
  }

  return (
    <div
      ref={viewport}
      data-ui-fullscreen-viewport=""
      className={cn(
        "relative col-span-2 row-start-2 min-h-0 touch-none select-none overflow-hidden bg-ui-background",
        view.scale > zoom.minimum && "cursor-grab active:cursor-grabbing",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={() => onViewChange(() => fittedView)}
    >
      <div
        className="size-full origin-top-left"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
      >
        <div ref={content} className="grid size-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-auto p-4 [place-items:safe_center]">{children}</div>
      </div>
    </div>
  );
}

function FullscreenBody({ children, closeLabel, zoomable, onClose }: { children: ReactNode; closeLabel: string; zoomable: boolean; onClose: () => void }) {
  const [view, setView] = useState(fittedView);
  const viewport = useRef<HTMLDivElement>(null);

  // The body mounts only while the dialog is open, so the listener lives exactly as long as fullscreen.
  useEffect(() => {
    if (!zoomable) return;
    function onKeyDown(event: KeyboardEvent) {
      const box = viewport.current?.getBoundingClientRect();
      if (!box || event.ctrlKey || event.metaKey || event.altKey) return;
      const center = { x: box.width / 2, y: box.height / 2 };
      if (event.key === "+" || event.key === "=") setView((current) => zoomedAt(current, zoom.keyStep, center, box));
      else if (event.key === "-") setView((current) => zoomedAt(current, 1 / zoom.keyStep, center, box));
      else if (event.key === "0") setView(fittedView);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomable]);

  return (
    <>
      <div className="col-start-2 row-start-1 flex items-center gap-1 border-b border-ui-border bg-ui-surface px-2">
        {/* Tooltips open to the left so they stay in the header row, never over the content. */}
        <TooltipProvider side="left">
          {zoomable && (view.scale === zoom.minimum ? (
            <span className="px-2 text-xs text-ui-muted-foreground">
              <span className="pointer-coarse:hidden">Scroll to zoom</span>
              <span className="hidden pointer-coarse:inline">Pinch to zoom</span>
            </span>
          ) : (
            <Button
              variant="ghost"
              size="small"
              className="min-w-16 tabular-nums"
              aria-label={`Reset zoom, now ${Math.round(view.scale * 100)} percent`}
              tooltip="Reset zoom (0 or double-click)"
              onClick={() => setView(fittedView)}
            >
              {Math.round(view.scale * 100)}%
            </Button>
          ))}
          <IconButton label={closeLabel} onClick={onClose}><X aria-hidden="true" /></IconButton>
        </TooltipProvider>
      </div>
      {zoomable ? (
        <ZoomViewport view={view} viewport={viewport} onViewChange={setView}>{children}</ZoomViewport>
      ) : (
        <div className="col-span-2 row-start-2 grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-auto bg-ui-background p-4">{children}</div>
      )}
    </>
  );
}

export function Fullscreen({ open, onOpenChange, title, trigger, children, closeLabel, className, overlayClassName, zoomable = false }: FullscreenProps) {
  return (
    <Dialog
      unstyled
      open={open}
      onOpenChange={onOpenChange}
      onOpenAutoFocus={(event) => {
        // Focus the surface, not the close button, so its tooltip does not cover the content
        // on open and a single Escape closes fullscreen.
        event.preventDefault();
        if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
      }}
      title={title}
      trigger={trigger}
      overlayClassName={cn("ui-fullscreen-motion fixed inset-0 z-40 bg-ui-background", overlayClassName)}
      contentClassName={cn(
        "ui-fullscreen-motion fixed inset-0 z-50 grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] bg-ui-background text-ui-foreground outline-hidden",
        className,
      )}
      titleClassName="col-start-1 row-start-1 m-0 min-w-0 truncate border-b border-ui-border bg-ui-surface px-4 py-3 text-sm font-semibold text-ui-surface-foreground"
    >
      <FullscreenBody closeLabel={closeLabel} zoomable={zoomable} onClose={() => onOpenChange(false)}>{children}</FullscreenBody>
    </Dialog>
  );
}
