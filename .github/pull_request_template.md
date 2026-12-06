Author: <model> · Reviewer: <model> · Review-Tier: <layer>

<!--
Start every pull request description from this file. `gh pr create --body` and
`--body-file` skip it: copy it into the body file, then fill in each section.
Keep the byline as the first line. Write model names in plain form, without a
provider or family note.

Review-Tier layers:
- Single full read: one reviewer reads the whole diff, plus the push checks.
- Single summary read: one reviewer, short risk summary, low-risk changes.
- Double read: plus a second reviewer from another model family and an
  independent test owner.
- Owner read: waits for the owner's answer, red until then.
-->

## Inventory

<!--
One table per language or category, with an empty line between tables. List
binary files on one line below the tables, only when present.
Under each code table, add `Ratio: <n> test lines per production line`. Add ⚠
when production changed lines are about 10 or more and added test lines exceed
2x. No ratio for docs (Markdown excluded) or test-only changes.
Under a flagged ratio, add `Reason:`, copied from the `Ratio reason:` line in
Verification. A flag without that line fails the process check.
-->

Merge base `<sha>` → head `<sha>`.

**<Language>**

| Kind       | Files |   + |   − | Net |
| ---------- | ----: | --: | --: | --: |
| Production |   <n> | <n> | <n> | <n> |
| Tests      |   <n> | <n> | <n> | <n> |

Ratio: <n> test lines per production line

## Why

<!-- The cause or request. Closes #<issue> -->

## Context

<!-- Optional, short: a catch-up on the code around the change. Delete when not needed. -->

## Change

<!-- What changes, one line per behavior. -->

## Risk

<!-- Exactly two lines: keep `One-way door.` or `Two-way door.`, then `Fallout: …` -->

One-way door. or Two-way door.
Fallout: …

## Not done

<!-- What this change leaves out on purpose, each with its follow-up link. -->

## Verification

<!--
What ran on which head and the frozen-test provenance. Link logs; do not paste
them. When the ratio is flagged, add a `Ratio reason: <why>` line.
-->

Frozen tests: <commit sha> <sha256>

## Screenshots

<!--
The UI section of the project's conventions owns screenshot applicability and capture
requirements. Attach the required before/after captures of changed components
or pages. For its Storybook structure/trim-only exception, link the published
Storybook of this exact PR head and send the link to the owner.
Delete this section only for non-UI changes.
-->

<!-- Tick every box that applies. A ticked T box calls for Double read. -->
<details><summary>Review-Tier: <layer>. Why: <boxes ticked or "no risk box ticked"></summary>

- [ ] T1 more than about 500 production lines, or adds a subsystem
- [ ] T2 authorization, credentials, persisted data or concurrency
- [ ] T3 can change a computed result without failing a test
- [ ] T4 changes what users' own files must follow (configuration grammar, schemas, authoring arguments)
- [ ] T5 touches a path the project names as always reviewed
- [ ] R1 renames and moves only

</details>
