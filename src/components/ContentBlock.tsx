import { Maximize2, X } from "lucide-react";
import {
  type ComponentPropsWithoutRef,
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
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
// CopyButton marks focus with its own 1px border; in the caption the ring is 2px inside that border, like Button's.
// Forced colors drop the shadow, so there the border marks focus as before.
const copyControlClassName = `${controlClassName} focus-visible:border-transparent focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-focus)] forced-colors:focus-visible:border-ui-focus`;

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
    // The caption's controls and title link sit flush against the block's border, which would cut an outside focus ring,
    // so every focus ring in the caption is a 2px ring inside its control, in the focus color.
    <div
      ref={mode === "fullscreen" ? measureCaption : undefined}
      data-content-block-caption
      className="flex shrink-0 items-center gap-2 border-t border-ui-border bg-ui-surface p-0.5 pb-[calc(0.125rem+env(safe-area-inset-bottom))] text-xs text-ui-muted-foreground [--ui-focus-color:var(--color-ui-focus)] [--ui-focus-offset:0px] [&_:focus-visible]:-outline-offset-2"
    >
      {/* The row is 2rem tall from a control or, without controls, from this group's own minimum, so icon and text center
          in the same space either way. A leading 2rem slot (a state button or status icon) centers its icon in its own
          padding, so only a bare icon gets the group's inset. Text spans are trimmed to the x-height and baseline, so
          the row centers the mostly lowercase letters, not the line box. */}
      <div className="flex min-h-8 min-w-0 flex-1 items-center gap-ui-icon-text self-stretch ps-2 has-[>:first-child:is(button,[role=status])]:ps-0 [&>span]:[text-box:trim-both_ex_alphabetic] [&>svg]:size-4 [&>svg]:shrink-0">
        {icon}
        {/* Clipped only sideways: the trimmed box is shorter than the letters, so a vertical clip would cut them. */}
        <span className="min-w-0 overflow-x-clip text-ellipsis whitespace-nowrap">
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
        {zoom}
        {/* Keyed by position: a toggle may rename itself and must keep focus. */}
        {actions.map((action, index) =>
          action.kind === "copy" ? (
            <CopyButton key={index} text={action.text} label={action.label} className={copyControlClassName} /> // NOSONAR(S6479): actions are positional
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
  inlineWidth: number | undefined;
  onClose: () => void;
  children: ReactNode;
};

function ExpandedBody({ expansion, aspectRatio, inlineWidth, onClose, children, ...caption }: ExpandedBodyProps) {
  const [view, setView] = useState<ZoomView>(fittedView);
  const [zoomDirection, setZoomDirection] = useState<"in" | "out" | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const zoomable = expansion !== "scroll";
  // Keep the chart's fitted size when its controls switch to a scrollable table.
  const fitted = aspectRatio === undefined ? undefined : {
    width: `min(var(--ui-block-width), var(--ui-block-height) * ${aspectRatio})`,
    height: `min(var(--ui-block-height), var(--ui-block-width) / ${aspectRatio})`,
  };
  // The expanded view never gets narrower than the block it grew from in the chat.
  const size = { ...fitted, minWidth: inlineWidth === undefined ? undefined : `min(${inlineWidth}px, var(--ui-block-width))` };

  // Images open fitted to the screen; layout effect so the opening snapshot already has the fitted size.
  useLayoutEffect(() => {
    const element = viewport.current;
    if (expansion !== "image" || !element) return;
    // Native img and inline svg descendants may be nested or load later; their natural sizes live in the DOM.
    const fit = () => {
      for (const media of imageMedia(element)) {
        const natural = naturalSize(media);
        if (!natural) continue;
        const ratio = natural.width / natural.height;
        media.style.width = `min(${maximumImageScale * natural.width}px, var(--ui-block-width), var(--ui-block-height) * ${ratio})`;
        media.style.height = "auto";
        media.style.aspectRatio = String(ratio);
        // The width above already keeps the picture on screen; inline caps such as a chat max-height would distort it.
        media.style.maxWidth = "none";
        media.style.maxHeight = "none";
      }
    };
    element.addEventListener("load", fit, true);
    fit();
    return () => element.removeEventListener("load", fit, true);
  }, [expansion, children]);

  // Square corners only when the expanded view fills the whole window; a smaller view keeps its rounded frame at every
  // width. Layout effect after the fit, so the opening snapshot already has the fitted size and its corners.
  useLayoutEffect(() => {
    const panel = viewport.current?.parentElement;
    if (!panel) return;
    const mark = () => {
      const { width, height } = panel.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      panel.toggleAttribute("data-full-screen", width >= clientWidth - 1 && height >= clientHeight - 1);
    };
    mark();
    const resize = new ResizeObserver(mark);
    resize.observe(panel);
    window.addEventListener("resize", mark);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", mark);
    };
  }, []);
  const close = (
    <IconButton label="Close" className={controlClassName} onClick={onClose}>
      <X aria-hidden="true" />
    </IconButton>
  );
  return (
    <>
      {zoomable ? (
        <ZoomViewport view={view} viewport={viewport} onViewChange={setView} zoomDirection={zoomDirection} centered={expansion === "image"} style={size}>
          {children}
        </ZoomViewport>
      ) : (
        <div
          ref={viewport}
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
          <ZoomControls
            view={view}
            onViewChange={setView}
            zoomDirection={zoomDirection}
            onZoomDirectionChange={setZoomDirection}
            buttonClassName={controlClassName}
          />
        )}
        toggle={close}
      />
    </>
  );
}

type InlineSize = { width: number; height: number; aspectRatio: number | undefined; zoomable: boolean };

function inlineSize(viewport: HTMLElement, zoomable: boolean): InlineSize {
  const { width, height } = viewport.getBoundingClientRect();
  return { width, height, aspectRatio: width && height ? width / height : undefined, zoomable };
}

const historyMarker = "ui-content-block-expanded";

function isExpandedEntry(state: unknown) {
  return state !== null && typeof state === "object" &&
    historyMarker in state && state[historyMarker] === true;
}

// Top-level pictures only: an icon drawn inside an svg is part of that picture.
function imageMedia(viewport: Element) {
  return viewport.querySelectorAll<HTMLImageElement | SVGSVGElement>("img, svg:not(svg svg)");
}

function naturalSize(media: HTMLImageElement | SVGSVGElement) {
  if (media instanceof HTMLImageElement) {
    return media.naturalWidth && media.naturalHeight ? { width: media.naturalWidth, height: media.naturalHeight } : null;
  }
  const box = media.viewBox.baseVal;
  const width = media.hasAttribute("width") ? media.width.baseVal.value : box?.width;
  const height = media.hasAttribute("height") ? media.height.baseVal.value : box?.height;
  return width && height ? { width, height } : null;
}

// A lone picture moves between its own inline and expanded boxes, so the space around it never squeezes it.
function lonePicture(viewport: Element | null) {
  const pictures = viewport ? imageMedia(viewport) : [];
  return pictures.length === 1 ? pictures[0] : null;
}

function nameSnapshot(surface: HTMLElement, name: string, image: boolean) {
  // Give the content its own box so it fits above the moving caption at every size.
  const viewport = surface.querySelector<HTMLElement>(":scope > [data-content-block-viewport]");
  const caption = surface.querySelector<HTMLElement>(":scope > [data-content-block-caption]");
  // The buttons ride the caption's end edge instead of being cropped with the caption pane.
  const controls = caption?.querySelector<HTMLElement>(":scope > [data-content-block-controls]") ?? null;
  const picture = image ? lonePicture(viewport) : null;
  const named = [
    [surface, name], [viewport, `${name}-viewport`], [caption, `${name}-caption`], [controls, `${name}-controls`], [picture, `${name}-image`],
  ] as const;
  const previous = named.map(([element]) => element?.style.viewTransitionName ?? "");
  for (const [element, value] of named) if (element) element.style.viewTransitionName = value;
  return () => {
    named.forEach(([element], index) => {
      if (element) element.style.viewTransitionName = previous[index];
    });
  };
}

type PicturePlacement = { picture: DOMRect; visible: DOMRect; corners: readonly [number, number] };

// Sub-pixel layout puts edges that touch a fraction apart.
const edgeTolerance = 1;

function innerRadius(style: CSSStyleDeclaration) {
  return Math.max(0, Number.parseFloat(style.borderTopLeftRadius) - Number.parseFloat(style.borderTopWidth));
}

// The part of the picture its viewport shows: a tall picture can run past the inline block's height cap.
function visiblePart(picture: DOMRect, viewport: Element) {
  const box = viewport.getBoundingClientRect();
  const left = Math.max(picture.left, box.left + viewport.clientLeft);
  const top = Math.max(picture.top, box.top + viewport.clientTop);
  const right = Math.min(picture.right, box.left + viewport.clientLeft + viewport.clientWidth);
  const bottom = Math.min(picture.bottom, box.top + viewport.clientTop + viewport.clientHeight);
  return new DOMRect(left, top, right - left, bottom - top);
}

// A top corner of the picture that sits in the frame's inner top corner follows that corner's radius; a centered picture
// narrower than its block has square corners, as the resting frame shows it.
function pictureCorners(surface: HTMLElement, visible: DOMRect): readonly [number, number] {
  const style = getComputedStyle(surface);
  const frame = surface.getBoundingClientRect();
  const radius = innerRadius(style);
  const top = Math.abs(visible.top - frame.top - Number.parseFloat(style.borderTopWidth)) <= edgeTolerance;
  const left = Math.abs(visible.left - frame.left - Number.parseFloat(style.borderLeftWidth)) <= edgeTolerance;
  const right = Math.abs(frame.right - Number.parseFloat(style.borderRightWidth) - visible.right) <= edgeTolerance;
  return [top && left ? radius : 0, top && right ? radius : 0];
}

function picturePlacement(surface: HTMLElement, viewport: Element | null): PicturePlacement | undefined {
  const picture = lonePicture(viewport)?.getBoundingClientRect();
  // A picture that has not loaded, or is scrolled out of view, has no box to move from or to; the browser's own resize
  // then runs instead.
  if (!viewport || !picture?.width || !picture.height) return undefined;
  const visible = visiblePart(picture, viewport);
  if (visible.width <= 0 || visible.height <= 0) return undefined;
  return { picture, visible, corners: pictureCorners(surface, visible) };
}

function isWhole({ picture, visible }: PicturePlacement) {
  return [visible.left - picture.left, visible.top - picture.top, picture.right - visible.right, picture.bottom - visible.bottom]
    .every((crop) => crop <= edgeTolerance);
}

// The frame's inner rounded box as an inset() of the caption controls' box: the only area a control may paint in.
function controlsClip(surface: HTMLElement) {
  const controls = surface.querySelector(":scope > [data-content-block-caption] > [data-content-block-controls]");
  if (!controls) return undefined;
  const style = getComputedStyle(surface);
  const frame = surface.getBoundingClientRect();
  const box = controls.getBoundingClientRect();
  const inset = [
    frame.top + Number.parseFloat(style.borderTopWidth) - box.top,
    box.right - frame.right + Number.parseFloat(style.borderRightWidth),
    box.bottom - frame.bottom + Number.parseFloat(style.borderBottomWidth),
    frame.left + Number.parseFloat(style.borderLeftWidth) - box.left,
  ].map((length) => `${length}px`);
  return `inset(${inset.join(" ")} round ${innerRadius(style)}px)`;
}

// A View Transition group's own animation; its duration and easing drive the animations added beside it.
function groupAnimation(pseudoElement: string) {
  const animation = document.getAnimations().find((candidate) => candidate.effect instanceof KeyframeEffect && candidate.effect.pseudoElement === pseudoElement);
  if (!(animation?.effect instanceof KeyframeEffect)) return undefined;
  const timing = animation.effect.getTiming();
  // A CSS animation's timing function sits on its keyframes, not its timing; without it an added animation runs linear and leaves its frame.
  const easing = animation.effect.getKeyframes()[0]?.easing ?? timing.easing;
  return { animation, timing: { ...timing, easing } };
}

// The default group animation resizes width and height, which waits on the main thread and steps on a busy page; scaling a
// group held at its final size runs off the main thread like the movement does.
function scalePicture(name: string, from: PicturePlacement, to: PicturePlacement, timing: EffectTiming) {
  const root = document.documentElement;
  const scaleX = from.picture.width / to.picture.width;
  const scaleY = from.picture.height / to.picture.height;
  root.animate({
    transform: [
      `matrix(${scaleX}, 0, 0, ${scaleY}, ${from.picture.left}, ${from.picture.top})`,
      `matrix(1, 0, 0, 1, ${to.picture.left}, ${to.picture.top})`,
    ],
  }, { ...timing, pseudoElement: `::view-transition-group(${name}-image)` });
  // The scale also scales the corners, so the starting radius is divided by it to look like the source block's.
  const corner = (index: 0 | 1) => [`${from.corners[index] / scaleX}px ${from.corners[index] / scaleY}px`, `${to.corners[index]}px`];
  root.animate({ borderTopLeftRadius: corner(0), borderTopRightRadius: corner(1) }, {
    ...timing, pseudoElement: `::view-transition-image-pair(${name}-image)`,
  });
}

// A picture its viewport crops cannot scale as a whole without drawing outside the moving content pane. Its group is the
// visible part instead and resizes; the snapshot inside keeps the whole picture's size and offset, so the group crops it
// without stretching, and both ends match the resting views.
function cropPicture(name: string, from: PicturePlacement, to: PicturePlacement, timing: EffectTiming) {
  const root = document.documentElement;
  const ends = (read: (placement: PicturePlacement) => number) => [`${read(from)}px`, `${read(to)}px`];
  root.animate({
    transform: [`matrix(1, 0, 0, 1, ${from.visible.left}, ${from.visible.top})`, `matrix(1, 0, 0, 1, ${to.visible.left}, ${to.visible.top})`],
    width: ends(({ visible }) => visible.width),
    height: ends(({ visible }) => visible.height),
  }, { ...timing, pseudoElement: `::view-transition-group(${name}-image)` });
  root.animate({
    left: ends(({ picture, visible }) => picture.left - visible.left),
    top: ends(({ picture, visible }) => picture.top - visible.top),
    width: ends(({ picture }) => picture.width),
    height: ends(({ picture }) => picture.height),
  }, { ...timing, pseudoElement: `::view-transition-new(${name}-image)` });
  root.animate({ borderTopLeftRadius: ends(({ corners }) => corners[0]), borderTopRightRadius: ends(({ corners }) => corners[1]) }, {
    ...timing, pseudoElement: `::view-transition-image-pair(${name}-image)`,
  });
}

function movePicture(name: string, from: PicturePlacement, to: PicturePlacement) {
  const resize = groupAnimation(`::view-transition-group(${name}-image)`);
  if (!resize) return;
  resize.animation.cancel();
  if (isWhole(from) && isWhole(to)) scalePicture(name, from, to, resize.timing);
  else cropPicture(name, from, to, resize.timing);
}

// Buttons in the caption draw their focus ring inside, but another control a consumer puts there can still paint past
// the frame's inner box, such as a field's outside focus ring. At rest the frame's overflow cuts it at the border; the
// moving controls snapshot would draw it across the border. The frame and the controls move on the same easing, so
// interpolating the clip between its two ends keeps it on the frame's inner box at every frame.
function clipControls(name: string, from: string, to: string) {
  const move = groupAnimation(`::view-transition-group(${name}-controls)`);
  if (!move) return;
  document.documentElement.animate({ clipPath: [from, to] }, {
    ...move.timing, pseudoElement: `::view-transition-image-pair(${name}-controls)`,
  });
}

const morphTokens = ["background", "border", "surface"] as const;

// Transition pseudo-elements inherit from the root, not from the block's theme scope, so the frame copies the block's colors
// and, once the update shows the expanded view's shape, the corner animation that shape calls for.
function lendThemeToRoot(source: HTMLElement) {
  const root = document.documentElement.style;
  const theme = getComputedStyle(source);
  for (const token of morphTokens) root.setProperty(`--ui-block-morph-${token}`, theme.getPropertyValue(`--color-ui-${token}`));
  return () => {
    for (const token of morphTokens) root.removeProperty(`--ui-block-morph-${token}`);
    root.removeProperty("--ui-block-morph-corners");
  };
}

function morphBlock(source: HTMLElement, name: string, image: boolean, update: () => HTMLElement | null) {
  let cancelled = false;
  const opening = source.dataset.contentBlock !== undefined;
  const viewportOf = (surface: HTMLElement) => surface.querySelector(":scope > [data-content-block-viewport]");
  const from = image ? picturePlacement(source, viewportOf(source)) : undefined;
  const fromControls = controlsClip(source);
  let to: PicturePlacement | undefined;
  let toControls: string | undefined;
  let clearNames = nameSnapshot(source, name, image);
  const lent = lendThemeToRoot(source);
  // Skipping clears the theme at once; the later settlement of the same transition must not clear a successor's theme.
  let clearTheme = () => {
    lent();
    clearTheme = () => {};
  };
  const clear = () => {
    clearNames();
    clearNames = () => {};
  };
  const transition = document.startViewTransition({
    types: ["ui-content-block", opening ? "ui-content-block-open" : "ui-content-block-close"],
    update: () => {
      clear();
      const target = update();
      if (cancelled || !target) return;
      clearNames = nameSnapshot(target, name, image);
      to = image ? picturePlacement(target, viewportOf(target)) : undefined;
      toControls = controlsClip(target);
      // Only an expanded view that fills the window has square corners, so only then do the moving panes square theirs.
      if ((opening ? target : source).dataset.fullScreen !== undefined) {
        document.documentElement.style.setProperty("--ui-block-morph-corners", "ui-content-block-square-corners");
      }
    },
  });
  // The browser can skip the animation independently of skipTransition(); the DOM update still runs.
  void transition.ready.then(() => {
    if (from && to) movePicture(name, from, to);
    if (fromControls && toControls) clipControls(name, fromControls, toControls);
  }, (error: unknown) => {
    if (error instanceof DOMException && (error.name === "AbortError" || error.name === "InvalidStateError")) return;
    throw error;
  });
  const finished = transition.finished.then(clear, clear).finally(() => clearTheme());
  const cancel = () => {
    cancelled = true;
    transition.skipTransition();
    clear();
    clearTheme();
  };
  return { cancel, finished };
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
  // Expanded state; the inline copy stays mounted and drawn (hidden by the section's visibility) so the page keeps its
  // place and closing returns to finished content instead of a canvas that has to draw again.
  const [expandedFrom, setExpandedFrom] = useState<InlineSize | null>(null);
  const [printing, setPrinting] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const expanded = expandedFrom !== null;
  const surface = useRef<HTMLElement | null>(null);
  const morph = useRef<{ cancel: () => void; finished: Promise<void> } | null>(null);
  // A request during a morph waits for it: snapshots cannot start from a half-moved frame, and skipping jumps to its end.
  const queue = useRef<Promise<void>>(Promise.resolve());
  // Native snapshot capture defers the React commit; repeated input must not push history twice.
  const requestedExpanded = useRef(false);
  // A change queued behind a morph must not run once the block is gone: it would push or pop history for a removed view.
  const disposed = useRef(false);
  const transitionName = `ui-content-block-${useId().replaceAll(":", "")}`;

  const onExpandedChange = useCallback((open: boolean, cause: "control" | "history" = "control") => {
    if (open === requestedExpanded.current) return;
    requestedExpanded.current = open;
    const run = () => {
      if (disposed.current) return;
      const inline = viewport.current?.parentElement ?? null;
      const source = open ? inline : surface.current;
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
        const current = morphBlock(source, transitionName, expansion === "image", update);
        morph.current = current;
        return current.finished.then(() => {
          if (morph.current === current) morph.current = null;
        });
      }
      update();
    };
    queue.current = (morph.current ? queue.current.then(run) : run()) ?? Promise.resolve();
  }, [expansion, transitionName]);

  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      morph.current?.cancel();
    };
  }, []);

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
      morph.current?.cancel();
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
      contentClassName={cn(
        "ui-content-block-motion fixed inset-0 z-50 m-auto flex size-max flex-col overflow-hidden rounded-lg border border-ui-border bg-ui-background text-sm text-ui-foreground shadow-2xl outline-hidden data-full-screen:rounded-none print:hidden",
        expansion === "zoom" && "ui-content-block-zoom",
      )}
    >
      <ExpandedBody
        {...caption}
        expansion={expansion}
        aspectRatio={expandedFrom?.zoomable || expansion === "zoom" ? expandedFrom?.aspectRatio : undefined}
        inlineWidth={expandedFrom?.width}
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
        // The parent sets a picture block's width and the block centers its picture inside it, inline and expanded; the
        // caption truncates instead of widening the block.
        expansion === "image" && "[&>[data-content-block-caption]]:[contain:inline-size]",
        expansion === "zoom" && "ui-content-block-zoom",
        expanded && !printing && "invisible",
        className,
      )}
    >
      {/* A flex column, so content with its own scroller (min-h-0 overflow-auto) shrinks to the cap and owns its scrollbars. */}
      <div
        ref={viewport}
        data-content-block-viewport="inline"
        inert={expanded && !printing}
        className={cn("flex min-h-0 min-w-0 flex-col overflow-auto bg-ui-background", expansion === "image" && "items-center-safe")}
      >
        {children}
      </div>
      <CaptionBar {...caption} mode="inline" zoom={null} toggle={expand} />
    </section>
  );
}
