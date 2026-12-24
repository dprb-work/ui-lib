import { createContext, useContext } from "react";

export const PortalContainerContext = createContext<HTMLElement | DocumentFragment | undefined>(undefined);

export function usePortalContainer(): HTMLElement | DocumentFragment | undefined {
  return useContext(PortalContainerContext);
}
