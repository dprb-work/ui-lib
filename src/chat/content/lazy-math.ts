import { useEffect, useState } from "react";
import type Katex from "katex";
import type RehypeKatex from "rehype-katex";

export type MathRenderers = { katex: typeof Katex; rehypeKatex: typeof RehypeKatex };

// One fetch per session; later mounts start from the loaded value and never show the TeX fallback.
let loading: Promise<MathRenderers> | undefined;
let loaded: MathRenderers | undefined;

function loadMath(): Promise<MathRenderers> {
  loading ??= Promise.all([import("katex"), import("rehype-katex")]).then(
    ([katex, rehypeKatex]) => {
      loaded = { katex: katex.default, rehypeKatex: rehypeKatex.default };
      return loaded;
    },
  );
  return loading;
}

/** Returns KaTeX once loaded; starts the load only while `needed`. */
export function useMath(needed: boolean): MathRenderers | undefined {
  const [math, setMath] = useState(loaded);
  useEffect(() => {
    if (!needed || math) return;
    let current = true;
    loadMath().then(
      (value) => {
        if (current) setMath(value);
      },
      (error: unknown) => {
        // Rethrow during render so the application's error boundary sees the failed chunk.
        if (current)
          setMath(() => {
            throw error;
          });
      },
    );
    return () => {
      current = false;
    };
  }, [needed, math]);
  return needed ? math : undefined;
}
