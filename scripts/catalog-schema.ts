import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { schemas } from "../src/catalog/schemas.ts";

const path = new URL("../schemas/catalog.json", import.meta.url);
const definitions = Object.entries(schemas).map(([name, schema]) => {
  const definition = z.toJSONSchema(schema);
  // Only the resource root declares the dialect, not its embedded definitions.
  delete definition.$schema;
  return [name, definition] as const;
});
const catalog = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $defs: Object.fromEntries(definitions),
  anyOf: Object.keys(schemas).map((name) => ({ $ref: `#/$defs/${name}` })),
};
const generated = `${JSON.stringify(catalog, null, 2)}\n`;
if (process.argv.includes("--write")) {
  writeFileSync(path, generated);
} else if (readFileSync(path, "utf8") !== generated) {
  throw new Error("Catalog schema is stale. Run corepack pnpm run generate:catalog.");
}
