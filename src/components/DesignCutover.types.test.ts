import { expectTypeOf, test } from "vitest";

import type { SelectInputProps, TextareaInputProps, TextInputProps } from "../index";

test("public field appearances admit only the current spellings", () => {
  // GIVEN the public component prop types
  // WHEN a consumer supplies appearance
  // THEN only the current spellings and omission are admitted; only the select adds the toolbar button appearance
  expectTypeOf<TextInputProps["appearance"]>().toEqualTypeOf<"line" | "box" | undefined>();
  expectTypeOf<TextareaInputProps["appearance"]>().toEqualTypeOf<"line" | "box" | undefined>();
  expectTypeOf<SelectInputProps["appearance"]>().toEqualTypeOf<"line" | "box" | "button" | undefined>();
});
