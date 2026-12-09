import { ArrowUp, Square } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";

import { cn } from "../../cn";
import { IconButton } from "../../components/IconButton";

export type ComposerRecordingBarProps = {
  waveform: ReactNode;
  onDiscard: () => void;
  onTranscribe: () => void;
  disabled?: boolean;
  className?: string;
};

export function ComposerRecordingBar({
  waveform,
  onDiscard,
  onTranscribe,
  disabled = false,
  className,
}: ComposerRecordingBarProps) {
  const waveformContainer = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const svg = waveformContainer.current?.querySelector("svg");
    if (!svg) return;
    const original = svg.getAttribute("preserveAspectRatio");
    // SVG's default aspect-ratio preservation letterboxes even a full-width viewport.
    svg.setAttribute("preserveAspectRatio", "none");
    return () => {
      if (original === null) svg.removeAttribute("preserveAspectRatio");
      else svg.setAttribute("preserveAspectRatio", original);
    };
  }, [waveform]);

  return (
    <div className={cn("composer-actions", className)}>
      <div ref={waveformContainer} className="flex h-8 min-w-0 items-center overflow-hidden pl-2 *:max-h-full *:scale-y-50 md:*:w-full">
        {waveform}
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          type="button"
          label="Stop recording"
          autoFocus
          disabled={disabled}
          onClick={onDiscard}
        >
          <Square aria-hidden="true" />
        </IconButton>
        <IconButton
          type="button"
          variant="primary"
          label="Send"
          disabled={disabled}
          onClick={onTranscribe}
        >
          <ArrowUp aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  );
}
