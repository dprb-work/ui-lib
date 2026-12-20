import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

function checkTable(root: string) {
  return spawnSync(process.execPath, ["scripts/check-table.ts", `tests/fixtures/table-guard/${root}`], { encoding: "utf8" });
}

test("the shared table can render native markup alongside ordinary consumers", () => {
  const result = checkTable("allowed");
  expect(result.status, result.stderr).toBe(0);
});

test.each([
  ["nested", "DataTable.tsx"],
  ["class", "Preview.tsx"],
  ["selector", "preview.css"],
])("the table guard identifies a bypass in %s", (root, file) => {
  const result = checkTable(root);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(file);
});
