import type { ComponentPropsWithRef } from "react";

import { cn } from "../cn";

// One text-link style for prose and titles; markdown renderers apply the same classes through `linkClassName`.
export const linkClassName =
  "rounded-xs text-ui-accent-link underline underline-offset-2 decoration-1 outline-hidden hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ui-focus";

const newTabProps = { target: "_blank", rel: "noopener noreferrer" } as const;

// Appended to the accessible name of a link that opens a new tab.
export const newTabHint = "(opens in a new tab)";

function webUrl(href: string) {
  // Without a page (server rendering) a relative href resolves to nothing, which counts as staying in place.
  const base = typeof window === "undefined" ? undefined : window.location.href;
  if (!URL.canParse(href, base)) return undefined;
  const url = new URL(href, base);
  return url.protocol === "http:" || url.protocol === "https:" ? url : undefined;
}

/** Whether `href` is an http(s) address on the page's own origin, so the browser may download or embed it. */
export function isSameOrigin(href: string) {
  return typeof window !== "undefined" && webUrl(href)?.origin === window.location.origin;
}

/**
 * The link rule: a cross-origin http(s) open gets a new tab, without an opener or referrer. A same-origin link stays in
 * place, and a download never opens a tab. Spread the result on the anchor; when it is defined, also give the link
 * `newTabHint` (`NewTabHint` inside text links, or the end of an `aria-label`).
 */
export function linkTarget(href: string, download = false) {
  if (download) return undefined;
  const url = webUrl(href);
  if (!url) return undefined;
  return typeof window !== "undefined" && url.origin === window.location.origin ? undefined : newTabProps;
}

export function NewTabHint() {
  return <span className="sr-only"> {newTabHint}</span>;
}

export type LinkProps = ComponentPropsWithRef<"a">;

export function Link({ className, href, download, children, ...linkProps }: LinkProps) {
  const target = href === undefined ? undefined : linkTarget(href, download !== undefined);
  return (
    <a {...target} {...linkProps} href={href} download={download} className={cn(linkClassName, className)}>
      {children}
      {target && <NewTabHint />}
    </a>
  );
}
