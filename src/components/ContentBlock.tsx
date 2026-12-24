import { Maximize2, Scaling, X } from "lucide-react";
import {
  type ComponentPropsWithoutRef,
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import { cn } from "../cn";
import { ZoomControls, ZoomViewport } from "./ContentZoom";
import { IconButton } from "./IconButton";
import { CopyButton, Dialog } from "./Interactions";
import { fittedView, type ZoomView } from "./zoom-view";

export type ContentBlockAction =
  | { kind: "button"; label: string; icon: ReactNode; onSelect: () => void; pressed?: boolean; disabled?: boolean }
  | { kind: "copy"; label: string; text: string };

export type ContentBlockExpansion = "scroll" | "zoom" | "image";

export type ContentBlockProps = Omit<ComponentPropsWithoutRef<"section">, "title" | "children" | "aria-label"> & {
  label: string;
  title?: ReactNode;
  icon?: ReactNode;
  metadata?: readonly ReactNode[] | undefined;
  actions?: readonly ContentBlockAction[];
  /** Content-owned footer controls, optionally chosen for the current presentation. */
  controls?: ReactNode | ((mode: "inline" | "fullscreen") => ReactNode);
  expansion?: ContentBlockExpansion;
  children: ReactNode;
};

// Touch screens get 44px targets; the icons stay the same size.
const controlClassName = "pointer-coarse:size-11";

const maximumImageScale = 2;

type CaptionBarProps = {
  icon: ReactNode;
  title: ReactNode;
  metadata: readonly ReactNode[] | undefined;
  actions: readonly ContentBlockAction[];
  controls: ContentBlockProps["controls"];
  mode: "inline" | "fullscreen";
  zoom: ReactNode;
  toggle: ReactNode;
};

// Reserve the actual caption, including touch targets, consumer controls and safe-area padding.
function measureCaption(caption: HTMLDivElement | null) {
  const panel = caption?.parentElement;
  if (!caption || !panel) return;
  const measure = () => panel.style.setProperty("--ui-block-caption", `${caption.offsetHeight}px`);
  measure();
  const resize = new ResizeObserver(measure);
  resize.observe(caption, { box: "border-box" });
  return () => resize.disconnect();
}

function CaptionBar({ icon, title, metadata, actions, controls, mode, zoom, toggle }: CaptionBarProps) {
  const segments = metadata?.filter((segment) => segment != null && segment !== false) ?? [];
  const contentControls = typeof controls === "function" ? controls(mode) : controls;
  return (
    <div
      ref={mode === "fullscreen" ? measureCaption : undefined}
      data-content-block-caption
      className="flex min-h-10 shrink-0 items-center gap-2 border-t border-ui-border bg-ui-surface py-1 pr-2 pl-3 pb-[calc(0.25rem+env(safe-area-inset-bottom))] text-[.8125rem] text-ui-muted-foreground"
    >
      {zoom && <div className="flex shrink-0 items-center gap-0.5">{zoom}</div>}
      <div className="flex min-w-0 flex-1 items-center gap-ui-icon-text [&>svg]:size-4 [&>svg]:shrink-0">
        {icon}
        <span className="min-w-0 truncate">
          {title != null && <span className="font-medium text-ui-foreground">{title}</span>}
          {segments.map((segment, index) => (
            <Fragment key={index}>{/* NOSONAR(S6479): segments are positional and never reordered */}
              {(index > 0 || title != null) && <span aria-hidden="true" className="mx-1.5">·</span>}
              {segment}
            </Fragment>
          ))}
        </span>
      </div>
      <div data-content-block-controls className="flex shrink-0 items-center gap-0.5">
        {contentControls}
        {/* Keyed by position: a toggle may rename itself and must keep focus. */}
        {actions.map((action, index) =>
          action.kind === "copy" ? (
            <CopyButton key={index} text={action.text} label={action.label} className={controlClassName} /> // NOSONAR(S6479): actions are positional
          ) : (
            <IconButton
              key={index} // NOSONAR(S6479): actions are positional; a label change must keep the button and its focus
              label={action.label}
              className={controlClassName}
              aria-pressed={action.pressed}
              disabled={action.disabled}
              onClick={action.onSelect}
            >
              {action.icon}
            </IconButton>
          ),
        )}
        {toggle}
      </div>
    </div>
  );
}

type ExpandedBodyProps = Omit<CaptionBarProps, "mode" | "zoom" | "toggle"> & {
  expansion: ContentBlockExpansion;
  aspectRatio: number | undefined;
  onClose: () => void;
  children: ReactNode;
};

function ExpandedBody({ expansion, aspectRatio, onClose, children, ...caption }: ExpandedBodyProps) {
  const [view, setView] = useState<ZoomView>(fittedView);
  const [zoomDirection, setZoomDirection] = useState<"in" | "out" | null>(null);
  const [fitImages, setFitImages] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const zoomable = expansion !== "scroll";
  // Keep the chart's fitted size when its controls switch to a scrollable table.
  const size = aspectRatio === undefined ? undefined : {
    width: `min(var(--ui-block-width), var(--ui-block-height) * ${aspectRatio})`,
    height: `min(var(--ui-block-height), var(--ui-block-width) / ${aspectRatio})`,
  };

  useEffect(() => {
    const element = viewport.current;
    if (!fitImages || !element) return;
    // Native img descendants may be nested or load later; their natural sizes live in the DOM.
    const originalSizes = new Map<HTMLImageElement, { width: string; height: string }>();
    const fit = () => {
      for (const image of element.querySelectorAll("img")) {
        if (!image.naturalWidth || !image.naturalHeight) continue;
        if (!originalSizes.has(image)) {
          originalSizes.set(image, { width: image.style.width, height: image.style.height });
        }
        const ratio = image.naturalWidth / image.naturalHeight;
        image.style.width = `min(${maximumImageScale * image.naturalWidth}px, var(--ui-block-width), var(--ui-block-height) * ${ratio})`;
        image.style.height = "auto";
      }
    };
    element.addEventListener("load", fit, true);
    fit();
    return () => {
      element.removeEventListener("load", fit, true);
      for (const [image, size] of originalSizes) {
        image.style.width = size.width;
        image.style.height = size.height;
      }
    };
  }, [fitImages, children]);
  const close = (
    <IconButton label="Close" className={controlClassName} onClick={onClose}>
      <X aria-hidden="true" />
    </IconButton>
  );
  return (
    <>
      {zoomable ? (
        <ZoomViewport view={view} viewport={viewport} onViewChange={setView} zoomDirection={zoomDirection} style={size}>
          {children}
        </ZoomViewport>
      ) : (
        <div
          data-content-block-viewport="expanded"
          tabIndex={0} // NOSONAR(S6845): the expanded scroll area must be keyboard-focusable to scroll without a pointer
          style={size}
          className="flex min-h-0 flex-auto flex-col overflow-auto bg-ui-background outline-hidden focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-focus)]"
        >
          {children}
        </div>
      )}
      <CaptionBar
        {...caption}
        mode="fullscreen"
        zoom={zoomable && (
          <>
            <ZoomControls
              view={view}
              onViewChange={setView}
              zoomDirection={zoomDirection}
              onZoomDirectionChange={setZoomDirection}
              buttonClassName={controlClassName}
            />
            {expansion === "image" && (
              <IconButton
                label="Fit image"
                className={controlClassName}
                aria-pressed={fitImages}
                onClick={() => {
                  if (!fitImages) setView(fittedView);
                  setFitImages(!fitImages);
                }}
              >
                <Scaling aria-hidden="true" />
              </IconButton>
            )}
          </>
        )}
        toggle={close}
      />
    </>
  );
}

type InlineSize = { height: number; aspectRatio: number | undefined; zoomable: boolean };

function inlineSize(viewport: HTMLElement, zoomable: boolean): InlineSize {
  const { width, height } = viewport.getBoundingClientRect();
  return { height, aspectRatio: width && height ? width / height : undefined, zoomable };
}

const historyMarker = "ui-content-block-expanded";

function isExpandedEntry(state: unknown) {
  return state !== null && typeof state === "object" &&
    historyMarker in state && state[historyMarker] === true;
}

function nameSnapshot(surface: HTMLElement, name: string) {
  // Give the content its own box so it fits above the moving caption at every size.
  const viewport = surface.querySelector<HTMLElement>(":scope > [data-content-block-viewport]");
  const caption = surface.querySelector<HTMLElement>(":scope > [data-content-block-caption]");
  const previousName = surface.style.viewTransitionName;
  const previousViewportName = viewport?.style.viewTransitionName ?? "";
  const previousCaptionName = caption?.style.viewTransitionName ?? "";
  surface.style.viewTransitionName = name;
  if (viewport) viewport.style.viewTransitionName = `${name}-viewport`;
  if (caption) caption.style.viewTransitionName = `${name}-caption`;
  return () => {
    surface.style.viewTransitionName = previousName;
    if (viewport) viewport.style.viewTransitionName = previousViewportName;
    if (caption) caption.style.viewTransitionName = previousCaptionName;
  };
}

function morphBlock(source: HTMLElement, name: string, update: () => HTMLElement | null) {
  let cancelled = false;
  let clearNames = nameSnapshot(source, name);
  const clear = () => {
    clearNames();
    clearNames = () => {};
  };
  const transition = document.startViewTransition({
    types: ["ui-content-block", source.dataset.contentBlock !== undefined ? "ui-content-block-open" : "ui-content-block-close"],
    update: () => {
      clear();
      const target = update();
      if (!cancelled && target) clearNames = nameSnapshot(target, name);
    },
  });
  // The browser can skip the animation independently of skipTransition(); the DOM update still runs.
  void transition.ready.catch((error: unknown) => {
    if (error instanceof DOMException && (error.name === "AbortError" || error.name === "InvalidStateError")) return;
    throw error;
  });
  void transition.finished.then(clear, clear);
  return () => {
    cancelled = true;
    transition.skipTransition();
    clear();
  };
}

export function ContentBlock({
  label,
  title,
  icon,
  metadata,
  actions = [],
  controls,
  expansion,
  children,
  className,
  ...props
}: ContentBlockProps) {
  // While expanded, the inline viewport keeps its height so the page does not jump.
  const [expandedFrom, setExpandedFrom] = useState<InlineSize | null>(null);
  const [printing, setPrinting] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const expanded = expandedFrom !== null;
  const surface = useRef<HTMLElement | null>(null);
  const cancelMorph = useRef<(() => void) | null>(null);
  // Native snapshot capture defers the React commit; repeated input must not push history twice.
  const requestedExpanded = useRef(false);
  const transitionName = `ui-content-block-${useId().replaceAll(":", "")}`;

  const onExpandedChange = useCallback((open: boolean, cause: "control" | "history" = "control") => {
    if (open === requestedExpanded.current) return;
    requestedExpanded.current = open;
    cancelMorph.current?.();
    const inline = viewport.current?.parentElement ?? null;
    const source = expanded ? surface.current : inline;
    const size = open && viewport.current ? inlineSize(viewport.current, expansion === "zoom") : null;
    const update = () => {
      flushSync(() => setExpandedFrom(size));
      if (open) {
        // Keep the router's state; Close consumes only our own history entry.
        window.history.pushState({ ...window.history.state, [historyMarker]: true }, "");
      } else if (cause === "control" && isExpandedEntry(window.history.state)) {
        window.history.back();
      }
      return open ? surface.current : inline;
    };
    if (
      source && typeof document.startViewTransition === "function"
      && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      && CSS.supports("view-transition-class", "ui-content-block-frame")
      && CSS.supports("view-transition-name", "match-element")
      && CSS.supports("selector(:active-view-transition-type(ui-content-block))")
    ) {
      cancelMorph.current = morphBlock(source, transitionName, update);
    } else {
      update();
    }
  }, [expanded, expansion, transitionName]);

  useEffect(() => () => cancelMorph.current?.(), []);

  // The back gesture or button closes the expanded view instead of leaving the page.
  useEffect(() => {
    if (!expanded) return;
    const onPopState = () => onExpandedChange(false, "history");
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [expanded, onExpandedChange]);

  useEffect(() => {
    if (!expanded) return;
    // The browser snapshots the DOM immediately after beforeprint, before batched updates.
    const beforePrint = () => {
      cancelMorph.current?.();
      flushSync(() => setPrinting(true));
    };
    const afterPrint = () => setPrinting(false);
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, [expanded]);

  const caption = { icon, title, metadata, actions, controls };
  const expand = expansion && (
    <Dialog
      unstyled
      open={expanded && !printing}
      onOpenChange={onExpandedChange}
      title={label}
      titleClassName="sr-only"
      onOpenAutoFocus={(event) => {
        // Focus the surface, not the first control, so no tooltip covers the content on open
        // and one Escape closes the view.
        event.preventDefault();
        if (event.currentTarget instanceof HTMLElement) {
          surface.current = event.currentTarget;
          event.currentTarget.focus();
        }
      }}
      trigger={
        <IconButton label="Expand" className={controlClassName}>
          <Maximize2 aria-hidden="true" />
        </IconButton>
      }
      overlayClassName="ui-content-block-backdrop fixed inset-0 z-40 bg-black/90 print:hidden"
      contentClassName="ui-content-block-motion fixed inset-0 z-50 m-auto flex size-max flex-col overflow-hidden border border-ui-border bg-ui-background text-sm text-ui-foreground shadow-2xl outline-hidden sm:rounded-lg print:hidden"
    >
      <ExpandedBody
        {...caption}
        expansion={expansion}
        aspectRatio={expandedFrom?.zoomable || expansion === "zoom" ? expandedFrom?.aspectRatio : undefined}
        onClose={() => onExpandedChange(false)}
      >
        {children}
      </ExpandedBody>
    </Dialog>
  );

  return (
    <section
      {...props}
      aria-label={label}
      data-content-block
      className={cn(
        "flex max-h-[80dvh] min-w-0 flex-col overflow-hidden rounded-lg border border-ui-border bg-ui-background text-sm text-ui-foreground",
        expanded && !printing && "invisible",
        className,
      )}
    >
      {/* A flex column, so content with its own scroller (min-h-0 overflow-auto) shrinks to the cap and owns its scrollbars. */}
      <div ref={viewport} data-content-block-viewport="inline" className="flex min-h-0 min-w-0 flex-col overflow-auto bg-ui-background">
        {expandedFrom && !printing ? <div style={{ height: expandedFrom.height }} /> : children}
      </div>
      <CaptionBar {...caption} mode="inline" zoom={null} toggle={expand} />
    </section>
  );
}
