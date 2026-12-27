// The text-link style the markdown renderer applies to its links.
export const linkClassName =
  "rounded-xs text-ui-accent-link underline underline-offset-2 decoration-1 outline-hidden hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ui-focus";

// Appended to the accessible name of a link that opens a new tab.
export function NewTabHint() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}
