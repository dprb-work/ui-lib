# CI checks

`scripts/ci-plan.mjs` selects the checks for the hosted workflow and the local
push hook.

| Event | Prose only | Anything else |
|---|---|---|
| Ready pull request | `docs`: `git diff --check` | `fast`: `pnpm run verify:fast` |
| Local push hook | `docs`: `git diff --check` | `verify`: `pnpm run verify` |
| Nightly on `main` | `verify` unless unchanged | `verify` unless unchanged |
| `workflow_dispatch` | `docs` and `verify` | `docs` and `verify` |

The hosted workflow runs these as steps of the single `aggregate` job, which
also provides the required aggregate check. The step ids match the table names.

Both Linux workflows use the repository or organization variable `CI_RUNNER`
as their base label. `ubicloud-standard-2` selects Ubicloud x64; an unset
variable restores GitHub `ubuntu-latest`.

Prose is `README.md`, `AGENTS.md`, `CONTEXT.md` and Markdown under `docs/`.
`verify:fast` runs the base dependency check, dead-code check, type-aware Oxlint,
strict TypeScript 7, unit tests and the library build. `verify` adds the browser-backed Storybook tests
and starts `pnpm run dev` to check that the Storybook dev server listens only
on loopback and refuses framing by foreign sites, and to print ContentBlock
documents through headless Chromium's real PDF path.

`pnpm run lint` rejects native table markup outside DataTable and the retired
table class, then runs Oxlint with `.oxlintrc.json` and the `oxlint-tsgolint` backend.
The configuration preserves the previous lint rules except the two React Compiler
configuration guards documented beside their exemption. It enforces all 23
additional type-aware rules from `recommendedTypeChecked` as errors in TypeScript
files, including unit tests and Storybook stories.

A ready pull request never runs the browser-backed `verify` on the hosted
runner. Unknown, malformed or empty change sets select `fast` there and the full
`verify` in the local push hook. Pushes to `main` start no hosted workflow.
Draft pull requests start no hosted jobs. Their skipped
`aggregate` status is metadata, not verification of the selected checks.

## Nightly verification

CI is scheduled for 03:17 UTC. It skips `verify` only when the previous scheduled
run on `main` succeeded on the same commit. A first run, changed commit, failed
run or cancellation requires full verification. Manual runs do not count.
The aggregate reads `main` again before accepting either result.

The separate Nightly watch workflow runs at 20:37 UTC. It fails if the latest
scheduled CI run on `main` has not passed or no run started in the past 40 hours.
The window allows for delayed GitHub schedules. GitHub sends [scheduled workflow
notifications](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
to the last person who edited each cron expression. If GitHub stops scheduling
both workflows, neither can report the outage.

## ContentBlock print checks

The Node browser check requires the locked pnpm dependencies, Playwright's
Chromium (`pnpm exec playwright install chromium`), and Poppler's `pdftotext`
and `pdftoppm` executables (`poppler-utils` on Ubuntu). Missing tools fail the
check rather than skipping PDF verification. PDF, PNG, and RGB PPM evidence
is retained in a unique `.scratch/playwright/content-block-print-*` directory.
The assertions locate rendered image/chart pixels between the surrounding
document text, require each caption and every tall-content row once in order,
and exclude the fixture's action marker from the PDF. Expanded tall content
is printed with both reduced and default motion. No assertion prescribes
expansion state after printing.

Focused verification from the worktree:

```bash
mkdir -p .scratch/tmp .scratch/playwright
TMPDIR="$PWD/.scratch/tmp" \
  node --test --test-name-pattern='ContentBlock prints' tests/storybook-dev-server.test.mjs
```

## Dead-code checks

`pnpm run check:dead-code` runs the CLI regression checks, locked Vulture 2.16
and Knip 6.57.0. The checker was adopted from project-template#38, revision
`8668acb30bf90b11cbb647072c76705c9b107090`, with the Knip 6.56 report repair
from project-template#205, revision `af56bc0c8ce3980f784bf2e9f38507655a3bd3c5`.
Its default comparison branch is `origin/main` rather than `origin/release`.
The existing `verify:fast` owns this check for local pushes and hosted checks;
there is no separate workflow or hook.

`dead-code.json` is the native analyzer configuration and allow list.
Vulture scans repository Python scripts; its ignored names are Knip enum
members consumed by iteration. Knip scans the library, scripts, tests and
configuration with its installed Storybook, Vitest, Vite and Playwright plugins.
The four authored package entry points preserve the public library exports.
The hook's Node entry point and the TypeScript compile-only public API fixtures
are explicit entries because they are invoked outside the import graph.
Knip itself is launched from Python; Tailwind is imported from CSS. Those two
dependencies are explicitly admitted rather than mistaken for unused packages.

`dead-code-baseline.json` records pre-existing findings without removing code.
Identity is analyzer, path, kind and name, including repeated occurrence counts;
line-number movement does not create new debt. Both analyzers scan the full
configured project before selecting new findings in changed files. Baseline
findings remain visible in inventory, but only new findings in changed files
fail. Referenced optional peers are not unused code and are excluded.

The decoder accepts older reports and the optional `suppressed` array added in
Knip 6.56. Suppressed findings use the same baseline counts and changed-file
selection as ordinary findings; Knip's suppressions file alone cannot hide new
dead code. Both report sections must be well-formed.

```bash
corepack pnpm run check:dead-code
corepack pnpm run check:dead-code --base origin/main
uv run --locked --no-sync python scripts/check_dead_code.py --write-baseline
```

The last command explicitly replaces the baseline for review; normal checks
never refresh it. Missing/malformed configuration, baseline or analyzer output,
and analyzer failures fail verification. Local changes include staged,
unstaged and nonignored untracked files. Missing default history checks all
files conservatively. Hosted checks fetch history and pass the planner's base
SHA through `DEAD_CODE_BASE`; an invalid explicit base fails rather than
silently broadening. Python tooling setup is `uv sync --locked`; pnpm and uv
both enforce the 72-hour admission cooldown for dependency resolution.

## Dependency updates

`.github/dependabot.yml` checks the root pnpm and uv graphs and GitHub Actions
weekly. Each ecosystem has a three-day version cooldown, one minor/patch group,
and one major group. The configuration adapts the
[project-template baseline](https://github.com/dprb-work/project-template/issues/33)
with the newer [grouped-major policy](https://github.com/dprb-work/coex/issues/492).
It omits `target-branch`, so updates target the default branch, currently `main`,
matching this repository's CI rather than the template's `release` branch.

`radix-ui` stays outside the minor/patch group so tooltip accessibility changes
are verified in a standalone update. It is still eligible for updates, not
ignored. The current 1.6.7 pin preserves a single accessible filter description;
newer tooltip composition must preserve that contract before adoption.
Remove the grouping exception after the standalone upgrade proves the contract.

Major groups are for triage, never automatic merging: record each upgrade as a
card with its migration, or skip it with a reason, then close the bot PR.
Grouped minor/patch updates may use the shared automatic merge route when green;
CoEx #492 owns that automation and the bot admission exemption. This configuration
does not install either mechanism or change verification requirements.
Dependency changes still need full verification of their exact head before merge.

There are no owner-pin ignores in this repository. An exact version is not an
update hold; the completed [Vitest/Storybook upgrade](https://github.com/dprb-work/ui-lib/issues/43)
does not justify a continuing ignore. Keep Storybook packages coordinated and
check their Vitest peer requirements when reviewing a group.
If an owner later holds a dependency, document the reason and the condition for
lifting the hold beside its `ignore` entry. Remove that entry when the condition
is met rather than leaving an unexplained permanent exclusion.

These groups apply only to version updates. Dependabot security updates bypass
the version cooldown and still target the default branch. The pnpm and uv
resolution cooldowns remain in force; an urgent security exception needs its own
advisory and fixed-version evidence. Existing advisory handling and the separate
[lockfile-scanner adoption](https://github.com/dprb-work/ui-lib/issues/63) are
unchanged. No provider security settings or CI budgets are changed here.
See the [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference)
for cooldown, grouping, and default-branch behavior.

## Local push hook

Enable the routed hook once per clone:

```bash
soul-lfs install --repo . --hooks .githooks
```

`soul-lfs install` chains the Git LFS `pre-push` dispatcher into the hook path, so the LFS hook runs alongside the routed check.

`.githooks/pre-push` runs `scripts/ci-local.mjs`. It plans the commit's changes
against `origin/main` and runs the selected check on `HEAD`. It refuses a push
whose outgoing commit is not `HEAD` or whose checkout has uncommitted changes.
Without `origin/main` it runs the full `verify`.

Before either tier, the hook runs the destination-scoped private-information
scan. The hosted `aggregate` job provisions the same pinned scanner for its
guard tests and scans PR titles and descriptions on pull-request events.
See [private-information scanning](security.md) for setup, rules, and limits.

## Aggregate

Pull-request title and description edits do not trigger verification: a newer
skipped run can shadow the required check for the same head and block merging.
Marking a pull request ready runs the selected checks on its current head.
Converting it to draft skips the job before runner allocation.
After correcting a title or retargeting a base branch, push a new commit to
refresh verification; edits alone do not re-evaluate the previous result.

For a ready pull request, the aggregate requires the selected check to succeed
for the current head and base. Scheduled runs require the current `main` head.
Skipped or stale selected checks do not count as successful verification.
