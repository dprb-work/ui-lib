import { ArrowUp, Square } from "lucide-react";
import type { ReactNode } from "react";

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
  return (
    <div className={cn("composer-actions composer-actions--recording", className)}>
      <div className="flex h-8 min-w-0 flex-1 items-center overflow-hidden pl-2 *:max-h-full *:scale-y-50">
        {waveform}
      </div>
      <div className="flex shrink-0 items-center gap-2">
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
