import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2] ?? "src";
const renderer = join("components", "DataTable.tsx");

// Oxlint's built-in restrictions cover imports and properties, not JSX elements or CSS.
for (const path of globSync("**/*.{tsx,ts,jsx,js,css}", { cwd: source })) {
  const file = join(source, path);
  const content = readFileSync(file, "utf8");
  if ((path !== renderer && /<table(?=[\s/>])/.test(content)) || /\bui-content-data-table\b/.test(content)) {
    console.error(`${file}: use DataTable instead of local table markup or the retired table class`);
    process.exitCode = 1;
  }
}
