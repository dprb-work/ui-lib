import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { execPath } from "node:process";
import test from "node:test";

const hourMs = 3_600_000;
const usageError = 64;

for (const [decision, history, passes] of [
  ["accepts a success just inside 40 hours", [[39.9, "success"]], true],
  ["rejects a success just beyond 40 hours", [[40.1, "success"]], false],
  ["rejects a missing schedule", [], false],
  ["rejects a failed latest run despite a recent success", [[1, "failure"], [25, "success"]], false],
  ["accepts a recovery after a failed run", [[1, "success"], [25, "failure"]], true],
]) {
  test(`watch ${decision}`, () => {
    // GIVEN
    const now = Date.now();
    const runs = history.map(([hoursAgo, conclusion], index) => ({
      id: history.length - index,
      head_sha: "a".repeat(40),
      conclusion,
      created_at: new Date(now - hoursAgo * hourMs).toISOString(),
    }));
    // WHEN
    const { status, stderr } = spawnSync(execPath, ["scripts/ci-aggregate.mjs", "watch"], {
      input: JSON.stringify({ workflow_runs: runs }),
      encoding: "utf8",
    });
    // THEN
    assert.notEqual(status, null);
    assert.notEqual(status, usageError, stderr);
    assert.equal(status === 0, passes, stderr);
  });
}
