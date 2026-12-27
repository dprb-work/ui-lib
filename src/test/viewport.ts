import { expect, waitFor } from "storybook/test";

// Gate runs share the host across parallel browser workers, so a resize can take seconds to reach the page.
const resizeWait = { timeout: 10_000 };

// Resize the browser test viewport and return the runner context once the page has dispatched its resize event.
// Radix Select closes on window resize: a Select opened after the new size is readable but before that event
// arrives closes again, which is how page-size and option-list stories flaked under load.
export async function resizeViewport(width: number, height: number) {
  // The platform module exists only in Vitest's browser runner, not in Storybook's ordinary runtime.
  const context = await import("@vitest/browser/context");
  await context.page.viewport(width, height);
  await waitFor(() => expect([window.innerWidth, window.innerHeight]).toEqual([width, height]), resizeWait);
  // A frame runs its resize steps before its animation frame callbacks, so any resize event still pending, from
  // this call or an earlier emulation change, has been dispatched once this callback runs.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  return context;
}
