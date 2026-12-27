import { NewTabHint } from "../../components/Link";
import { linkTarget } from "../../components/link-target";
import { safeHref } from "./chat-links";
export type CitationProps = { label: string; href?: string };
export function Citation({ label, href }: CitationProps) {
  const safe = safeHref(href);
  const className =
    "inline-flex max-w-full items-center rounded border border-ui-border bg-ui-muted px-2 py-0.5 text-xs text-ui-accent";
  if (!safe) return <span className={className}>{label}</span>;
  const target = linkTarget(safe);
  return (
    <a href={safe} {...target} className={className}>
      {label}
      {target && <NewTabHint />}
    </a>
  );
}
