import type { ReactNode } from "react";

import { ChatPresentationContext } from "./chat-presentation-context";

export type ChatPresentationProviderProps = {
  wrapText: boolean;
  density?: "comfortable" | "compact";
  children: ReactNode;
};

export function ChatPresentationProvider({
  wrapText,
  density = "comfortable",
  children,
}: ChatPresentationProviderProps) {
  return (
    <ChatPresentationContext value={{ wrapText, density }}>
      {children}
    </ChatPresentationContext>
  );
}
