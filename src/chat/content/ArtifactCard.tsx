import { Button } from "../../components/Button";
import { NewTabHint } from "../../components/Link";
import { isSameOrigin, linkTarget } from "../../components/link-target";
import { Download, ExternalLink, FileText } from "lucide-react";
import { ChatBlock } from "./ChatBlock";
import { safeHref } from "./chat-links";
export type ArtifactCardProps = {
  name: string;
  kind?: string;
  size?: string;
  revision?: string;
  href?: string;
  downloadHref?: string;
  unavailableReason?: string;
  onOpen?: () => void;
  onDownload?: () => void;
};
const linkClassName =
  "inline-flex items-center gap-ui-icon-text rounded border border-ui-border px-3 py-2 text-sm text-ui-accent underline focus:outline-hidden focus:ring-2 focus:ring-ui-focus";
export function ArtifactCard({
  name,
  kind = "Artifact",
  size,
  revision,
  href,
  downloadHref,
  unavailableReason,
  onOpen,
  onDownload,
}: ArtifactCardProps) {
  const openHref = safeHref(href);
  const safeDownload = safeHref(downloadHref);
  const localDownload = safeDownload && isSameOrigin(safeDownload) ? safeDownload : undefined;
  const openTarget = openHref ? linkTarget(openHref) : undefined;
  const downloadTarget = safeDownload ? linkTarget(safeDownload) : undefined;
  const unavailable = Boolean(unavailableReason) || (!openHref && !onOpen && !safeDownload && !onDownload);
  return (
    <ChatBlock
      title={name}
      icon={
        <FileText className="text-ui-accent" aria-hidden="true" size={18} />
      }
    >
      <div className="p-3">
        <p className="text-sm text-ui-muted-foreground">
          {[kind, size, revision].filter(Boolean).join(" · ")}
        </p>
        {unavailable ? (
          <p role="status" className="mt-2 text-sm text-ui-muted-foreground">
            {unavailableReason ?? "Artifact is unavailable."}
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {openHref ? (
              <a href={openHref} {...openTarget} className={linkClassName}>
                <ExternalLink size={14} />
                Open
                {openTarget && <NewTabHint />}
              </a>
            ) : (
              onOpen && (
                <Button type="button" variant="secondary" onClick={onOpen}>
                  <ExternalLink size={14} />
                  Open
                </Button>
              )
            )}
            {localDownload ? (
              <a href={localDownload} download className={linkClassName}>
                <Download size={14} />
                Download
              </a>
            ) : safeDownload ? (
              <a href={safeDownload} {...downloadTarget} className={linkClassName}>
                <ExternalLink size={14} />
                Open artifact
                {downloadTarget && <NewTabHint />}
              </a>
            ) : (
              onDownload && (
                <Button type="button" variant="secondary" onClick={onDownload}>
                  <Download size={14} />
                  Download
                </Button>
              )
            )}
          </div>
        )}
      </div>
    </ChatBlock>
  );
}
