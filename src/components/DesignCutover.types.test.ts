import { expectTypeOf, test } from "vitest";

import type { SelectInputProps, TextareaInputProps, TextInputProps } from "../index";

test("public field appearances exclude removed spellings", () => {
  // GIVEN the public component prop types
  // WHEN a consumer supplies appearance
  // THEN only the current spellings and omission are admitted
  expectTypeOf<TextInputProps["appearance"]>().toEqualTypeOf<"line" | "box" | undefined>();
  expectTypeOf<TextareaInputProps["appearance"]>().toEqualTypeOf<"line" | "box" | undefined>();
  expectTypeOf<SelectInputProps["appearance"]>().toEqualTypeOf<"line" | "box" | "button" | undefined>();
});
