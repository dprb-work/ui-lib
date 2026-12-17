import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { MathOutput } from "../../chat";

test("MathOutput renders missing glyphs in verbatim text but rejects unknown symbols", () => {
  // GIVEN
  const verbatim = String.raw`x = \text{\verb|α|}`;
  const unknown = String.raw`x = \text{α}`;
  // WHEN
  render(
    <>
      <MathOutput tex={verbatim} label="Variable" />
      <MathOutput tex={unknown} />
    </>,
  );
  // THEN
  const formula = screen.getByLabelText("Variable");
  // Check the displayed glyph, not the MathML or its TeX annotation.
  expect(within(formula).getByText("α", { ignore: "math *" })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeVisible();
});
