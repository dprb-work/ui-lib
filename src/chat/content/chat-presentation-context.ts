import { createContext, useContext } from "react";

export const ChatPresentationContext = createContext<{
  wrapText: boolean;
  density: "comfortable" | "compact";
}>({ wrapText: false, density: "comfortable" });

export function useChatPresentation() {
  return useContext(ChatPresentationContext);
}
