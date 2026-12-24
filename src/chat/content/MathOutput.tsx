import { useMemo } from "react";
import { katexOptions } from "./katex-options";
import { useMath } from "./lazy-math";
export type MathOutputProps = {
  tex: string;
  displayMode?: boolean;
  label?: string;
};
export function MathOutput({
  tex,
  displayMode = true,
  label = "Mathematical expression",
}: MathOutputProps) {
  const math = useMath(true);
  const rendered = useMemo(() => {
    if (!math) return undefined;
    try {
      return {
        html: math.katex.renderToString(tex, {
          displayMode,
          throwOnError: true,
          ...katexOptions,
        }),
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "Invalid TeX." };
    }
  }, [math, tex, displayMode]);
  if (rendered && "error" in rendered)
    return (
      <p role="alert" className="text-sm text-ui-danger">
        Unable to render math: {rendered.error}
      </p>
    );
  // Until KaTeX arrives, the TeX source stays readable and selectable in the formula's place.
  const content = rendered
    ? { dangerouslySetInnerHTML: { __html: rendered.html } }
    : { children: tex };
  return displayMode ? (
    <div role="math" aria-label={label} className="overflow-x-auto" {...content} />
  ) : (
    <span role="math" aria-label={label} className="inline-block" {...content} />
  );
}
