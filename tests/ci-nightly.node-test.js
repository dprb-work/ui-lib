import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execPath } from "node:process";
import test from "node:test";
import { parseEnv } from "node:util";

const aggregate = "scripts/ci-aggregate.mjs";
const head = "a".repeat(40);
const otherHead = "b".repeat(40);
const current = { id: 3, head_sha: head, conclusion: null, created_at: "2026-12-03T03:00:00Z" };
const prior = { id: 2, head_sha: head, conclusion: "success", created_at: "2026-12-02T03:00:00Z" };
const older = { ...prior, id: 1, created_at: "2026-12-01T03:00:00Z" };

function nightlyPlan(t, runs) {
  const dir = mkdtempSync(join(tmpdir(), "ci-nightly-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = {
    EVENT_NAME: "schedule",
    EVENT_SHA: head,
    GITHUB_RUN_ID: String(current.id),
    GITHUB_EVENT_PATH: join(dir, "event.json"),
    GITHUB_OUTPUT: join(dir, "output"),
  };
  writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify({ schedule: "0 3 * * *" }));
  execFileSync(execPath, [aggregate, "plan"], { env, input: JSON.stringify({ workflow_runs: runs }) });
  return parseEnv(readFileSync(env.GITHUB_OUTPUT, "utf8"));
}

for (const [scenario, runs, verify] of [
  ["skips verify after success on the same head, ignoring the current run", [current, prior], false],
  ["verifies the first run", [current], true],
  ["verifies a changed head", [current, { ...prior, head_sha: otherHead }, older], true],
  ["retries a failed run despite an older success", [current, { ...prior, conclusion: "failure" }, older], true],
]) {
  test(`nightly plan ${scenario}`, (t) => {
    // GIVEN the scheduled runs above, newest first
    // WHEN
    const plan = nightlyPlan(t, runs);
    // THEN
    const checks = JSON.parse(plan.checks);
    assert.ok(Array.isArray(checks));
    assert.equal(checks.includes("verify"), verify);
  });
}

test("reusing a successful nightly still requires the current head", (t) => {
  // GIVEN the provider has not listed the current run yet
  const plan = nightlyPlan(t, [prior]);
  const checks = JSON.parse(plan.checks);
  const env = {
    TIER: plan.tier, CHECKS: plan.checks, EXPECTED_HEAD: plan.head, EXPECTED_BASE: plan.base,
    DOCS_RESULT: checks.includes("docs") ? "success" : "skipped",
    FAST_RESULT: checks.includes("fast") ? "success" : "skipped",
    VERIFY_RESULT: "skipped",
  };
  // WHEN
  const requireHead = (actual) => spawnSync(execPath, [aggregate, "require"], {
    env: { ...env, ACTUAL_HEAD: actual }, encoding: "utf8",
  });
  const fresh = requireHead(head);
  const stale = requireHead(otherHead);
  // THEN
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.ok(stale.status > 0);
});
