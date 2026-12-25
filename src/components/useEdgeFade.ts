import { useEffect, type RefObject } from "react";

export type EdgeFadeAxis = "x" | "y";

// Overlay scrollbars take no layout space, so they measure 0 but still paint over the edge; this keeps their strip clear.
const overlayScrollbarPx = 12;

/**
 * Keeps the custom properties that `.ui-edge-fade-x` and `.ui-edge-fade-y` read current: which edges have content
 * scrolled out of view along `axis`, and the scrollbar sizes the fade must leave visible.
 *
 * Typing re-measures a field. `content` re-measures when content changes some other way without resizing a child,
 * such as a controlled textarea's value set from code.
 */
export function useEdgeFade(ref: RefObject<HTMLElement | null>, axis: EdgeFadeAxis, content?: unknown) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const scroll = () => markEdges(element, axis);
    const resize = () => {
      markScrollbars(element);
      markEdges(element, axis);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    element.addEventListener("input", scroll);
    element.addEventListener("scroll", scroll, { passive: true });
    resize();
    return () => {
      observer.disconnect();
      element.removeEventListener("input", scroll);
      element.removeEventListener("scroll", scroll);
    };
  }, [ref, axis]);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    markScrollbars(element);
    markEdges(element, axis);
  }, [ref, axis, content]);
}

function markEdges(element: HTMLElement, axis: EdgeFadeAxis) {
  const offset = axis === "x" ? element.scrollLeft : element.scrollTop;
  const range = axis === "x" ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
  element.style.setProperty("--ui-edge-fade-start", offset > 0 ? "1" : "0");
  // Fractional scroll positions can stop a pixel short of the end.
  element.style.setProperty("--ui-edge-fade-end", offset < range - 1 ? "1" : "0");
}

function markScrollbars(element: HTMLElement) {
  const style = getComputedStyle(element);
  const inline = element.offsetWidth - element.clientWidth - Number.parseFloat(style.borderLeftWidth) - Number.parseFloat(style.borderRightWidth);
  const block = element.offsetHeight - element.clientHeight - Number.parseFloat(style.borderTopWidth) - Number.parseFloat(style.borderBottomWidth);
  const scrollsY = element.scrollHeight > element.clientHeight;
  const scrollsX = element.scrollWidth > element.clientWidth;
  element.style.setProperty("--ui-edge-fade-scrollbar-inline", `${scrollsY ? Math.max(inline, overlayScrollbarPx) : 0}px`);
  element.style.setProperty("--ui-edge-fade-scrollbar-block", `${scrollsX ? Math.max(block, overlayScrollbarPx) : 0}px`);
}
