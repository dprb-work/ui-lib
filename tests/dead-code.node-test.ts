// Adapted from project-template PR #207's public CLI scenarios (merge af56bc0).
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import test from "node:test";
import type { TestContext } from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const fixtures = join(root, "tests/fixtures/dead-code");
const row: unknown = JSON.parse(readFileSync(join(fixtures, "knip-row.json"), "utf8"));
assert.ok(row !== null && typeof row === "object" && "file" in row);
const expected: unknown = JSON.parse(readFileSync(join(fixtures, "baseline.json"), "utf8"));

type CheckFixture = {
  baseline: string;
  report: (value: unknown) => void;
  change: () => void;
  invoke: (...args: string[]) => SpawnSyncReturns<string>;
};

function prepare(t: TestContext): CheckFixture {
  // An independent Git repository must not inherit the enclosing worktree's history.
  const repo = mkdtempSync("/tmp/ui-lib-dead-code-");
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  mkdirSync(join(repo, "node_modules/.bin"), { recursive: true });
  mkdirSync(join(repo, "src"));
  copyFileSync(join(fixtures, "knip.sh"), join(repo, "node_modules/.bin/knip"));
  copyFileSync(join(fixtures, "dead-code.json"), join(repo, "dead-code.json"));
  copyFileSync(join(fixtures, "empty.py.txt"), join(repo, "scan.py"));
  copyFileSync(join(fixtures, "empty.py.txt"), join(repo, "src/library.ts"));
  writeFileSync(join(repo, ".gitignore"), "node_modules/\n.scratch/\n");
  const baseline = join(repo, "dead-code-baseline.json");
  writeFileSync(baseline, "[]\n");
  const env = { ...process.env };
  delete env.DEAD_CODE_BASE;
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, env, encoding: "utf8" });
  git("init", "--quiet");
  git("add", ".");
  git("-c", "user.name=Guard Fixture", "-c", "user.email=fixture@example.invalid", "-c", "core.hooksPath=/dev/null", "commit", "--quiet", "-m", "Fixture snapshot");
  return {
    baseline,
    report(value: unknown) { writeFileSync(join(repo, "node_modules/report.json"), JSON.stringify(value)); },
    change() { writeFileSync(join(repo, "src/library.ts"), "\n"); },
    invoke(...args: string[]) {
      return spawnSync("uv", ["run", "--project", root, "--locked", "--no-sync", "python", join(root, "scripts/check_dead_code.py"), ...args], { cwd: repo, env, encoding: "utf8" });
    },
  };
}

function passes(result: SpawnSyncReturns<string>) {
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

function refused(fixture: CheckFixture, ...args: string[]) {
  const before = readFileSync(fixture.baseline);
  const result = fixture.invoke(...args);
  assert.equal(result.error, undefined);
  assert.ok(result.status !== null && result.status > 0, result.stdout + result.stderr);
  assert.deepEqual(readFileSync(fixture.baseline), before);
  return result;
}

for (const [label, report, count] of [
  ["older grouped report", { issues: [row] }, 1],
  ["report with empty suppressions", { issues: [row], suppressed: [] }, 1],
  ["both report sections without deduplication", { issues: [row], suppressed: [row] }, 2],
] satisfies [string, unknown, number][]) {
  await test(`baseline records ${label}`, (t) => {
    // GIVEN
    const fixture = prepare(t);
    fixture.report(report);
    // WHEN
    passes(fixture.invoke("--write-baseline"));
    // THEN
    assert.deepEqual(JSON.parse(readFileSync(fixture.baseline, "utf8")), Array(count).fill(expected));
  });
}

for (const section of ["issues", "suppressed"]) {
  await test(`${section} findings retain changed-path and baseline-count policy`, (t) => {
    // GIVEN an unchanged finding outside the selected paths
    const fixture = prepare(t);
    fixture.report({ issues: [], suppressed: [], [section]: [row] });
    passes(fixture.invoke("--base", "HEAD"));
    // WHEN that file changes, its unbaselined finding must fail
    fixture.change();
    const result = refused(fixture, "--base", "HEAD");
    // THEN a finding rejection, not an analyzer crash, is required
    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes("src/library.ts: knip exports 'abandoned' (1 new)"));
    passes(fixture.invoke("--write-baseline"));
    passes(fixture.invoke("--base", "HEAD"));
    fixture.report({ issues: [row], suppressed: [row] });
    const duplicate = refused(fixture, "--base", "HEAD");
    assert.equal(duplicate.status, 1);
    assert.ok(duplicate.stdout.includes("src/library.ts: knip exports 'abandoned' (1 new)"));
  });
}

await test("malformed reports cannot replace an admitted baseline", (t) => {
  // GIVEN an admitted older report as the control
  const fixture = prepare(t);
  fixture.report({ issues: [row] });
  passes(fixture.invoke("--write-baseline"));
  const malformedRows = [null, { ...row, file: 1 }, { file: row.file }, { ...row, exports: {} }, { ...row, exports: [{}] }, { ...row, exports: [{ name: 1 }] }];
  const reports: unknown[] = [[], { suppressed: [] }, { issues: [], unexpected: [] }, { issues: {} }, { issues: [], suppressed: null }, { issues: [], suppressed: {} }];
  for (const section of ["issues", "suppressed"]) {
    for (const invalid of malformedRows) reports.push({ issues: [], [section]: [invalid] });
  }
  for (const report of reports) {
    // WHEN
    fixture.report(report);
    // THEN
    refused(fixture, "--write-baseline");
  }
});
