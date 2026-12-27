import { render, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { MathOutput } from "../../chat";

// This file holds one case so no earlier render in the module graph has loaded KaTeX.
test("MathOutput shows its TeX as text until KaTeX arrives and renders later mounts at once", async () => {
  // GIVEN
  const tex = String.raw`A = \pi r^2`;
  // WHEN
  const first = render(<MathOutput tex={tex} label="Circle area" />);
  // THEN
  const pending = screen.getByLabelText("Circle area");
  expect(pending).toHaveAttribute("role", "math");
  expect(pending.textContent).toBe(tex);
  expect(pending.querySelector(".katex")).toBeNull();
  await waitFor(() => {
    const formula = screen.getByLabelText("Circle area");
    expect(formula.querySelector(".katex-display")).not.toBeNull();
  });
  // WHEN
  first.unmount();
  render(<MathOutput tex={tex} displayMode={false} label="Inline area" />);
  // THEN
  const later = screen.getByLabelText("Inline area");
  expect(later.querySelector(".katex")).not.toBeNull();
});
