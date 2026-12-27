import { useEffect, useState } from "react";

// Long enough that a fast load never paints a skeleton, short enough that a slow one shows it before the wait feels empty.
const skeletonDelayMs = 200;

// True once `loading` has lasted `delayMs`; false again the moment it ends, so ready content never waits on a hold.
export function useSkeletonDelay(loading: boolean, delayMs = skeletonDelayMs) {
  const [elapsed, setElapsed] = useState(false);
  // A finished load forgets the elapsed delay during render, so the next load waits again from zero.
  if (!loading && elapsed) setElapsed(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setElapsed(true), delayMs);
    return () => clearTimeout(timer);
  }, [loading, delayMs]);
  return loading && elapsed;
}
