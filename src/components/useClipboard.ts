import { useEffect, useRef, useState } from "react";

export type ClipboardStatus = "idle" | "copied" | "failed";

export type UseClipboardOptions = {
  resetAfter?: number;
};

export type Clipboard = {
  status: ClipboardStatus;
  copy: (text: string) => Promise<void>;
};

async function writeText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Insecure origins and some embedded browsers lack the async clipboard; the legacy command still works there.
    const activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    const input = document.createElement("textarea");
    input.value = text;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    try {
      input.select();
      if (!document.execCommand("copy")) throw new Error("The browser rejected the clipboard operation.");
    } finally {
      input.remove();
      activeElement?.focus();
    }
  }
}

export function useClipboard({ resetAfter = 1600 }: UseClipboardOptions = {}): Clipboard {
  const [status, setStatus] = useState<ClipboardStatus>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(text: string) {
    try {
      await writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), resetAfter);
  }

  return { status, copy };
}
