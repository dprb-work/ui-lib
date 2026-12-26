// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { dirname, join, relative } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

// This file always lives inside the ui-lib package, so its nearest package.json exists.
const repoRoot = dirname(findPackageJSON(import.meta.url)!);
const probeName = `collection-probe-${randomUUID()}`;
// Every directory root .gitignore names: lane scratch, environments, installed packages and build output.
const ignoredRoots = [".scratch", ".venv", "coverage", "dist", "node_modules", "storybook-static"] as const;
// One listing loads every project's plugins; under shared gate load that alone can take tens of seconds.
const listTimeout = 120_000;

type ListedFile = { file: string; projectName: string };

const createdPaths: string[] = [];
let listed: ListedFile[] = [];

// Discovery matches file names only, so empty files stand in for a test and a story.
function createProbeSource(directory: string) {
  mkdirSync(join(repoRoot, directory), { recursive: true });
  writeFileSync(join(repoRoot, directory, "Probe.test.ts"), "");
  writeFileSync(join(repoRoot, directory, "Probe.stories.tsx"), "");
}

function ownProbeDirectory(root: string) {
  createdPaths.push(existsSync(join(repoRoot, root)) ? join(root, probeName) : root);
  return join(root, probeName);
}

beforeAll(() => {
  // GIVEN an empty test and story both under src/ and inside each ignored root
  createProbeSource(ownProbeDirectory("src"));
  for (const root of ignoredRoots) createProbeSource(join(ownProbeDirectory(root), "src"));
  const listing = join(".scratch", probeName, "listing.json");

  // WHEN Vitest discovers the test files of every configured project
  const result = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", "list", "--filesOnly", `--json=${listing}`], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: listTimeout,
  });
  expect(result.error).toBeUndefined();
  expect(result.status, result.stderr).toBe(0);
  const entries = JSON.parse(readFileSync(join(repoRoot, listing), "utf8")) as ListedFile[];
  listed = entries.map(({ file, projectName }) => ({ file: relative(repoRoot, file), projectName }));
}, listTimeout);

afterAll(() => {
  for (const path of createdPaths) rmSync(join(repoRoot, path), { recursive: true, force: true });
});

// THEN the source copy is collected and nothing under an ignored root is
test.each(["Probe.test.ts", "Probe.stories.tsx"])("Vitest collects %s placed under src", (name) => {
  expect(listed.map(({ file }) => file)).toContain(`src/${probeName}/${name}`);
});

test.each(ignoredRoots)("no Vitest project collects a file under the ignored %s root", (root) => {
  expect(listed.filter(({ file }) => file.startsWith(`${root}/`))).toEqual([]);
});
