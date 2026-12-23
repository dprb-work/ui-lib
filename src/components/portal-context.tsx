import { createContext, type ReactNode, useContext, useState } from "react";

const PortalContainerContext = createContext<HTMLElement | DocumentFragment | undefined>(undefined);

export function PortalProvider({
  container,
  children,
}: {
  container: HTMLElement | DocumentFragment;
  children?: ReactNode;
}) {
  return <PortalContainerContext.Provider value={container}>{children}</PortalContainerContext.Provider>;
}

// One viewport-sized layer above the application. Every portaled popover, menu, tooltip and dialog renders into it, so
// opening one never changes the page's own layout; the last one opened stacks on top.
export function OverlayLayer({ children }: { children?: ReactNode }) {
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  return (
    <PortalContainerContext.Provider value={layer ?? undefined}>
      {children}
      <div ref={setLayer} className="ui-overlay-layer" />
    </PortalContainerContext.Provider>
  );
}

export function usePortalContainer(): HTMLElement | DocumentFragment | undefined {
  return useContext(PortalContainerContext);
}
