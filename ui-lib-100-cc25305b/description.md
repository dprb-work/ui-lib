Author: Sol 6.1 · Reviewer: Claude Opus 5.5 · Review-Tier: Single full read

## Inventory

Merge base `5416f34e14b96dc45936a5eec68a6457529eff50` → head `cc25305b077065d3590c9c75f80ea7a7d36a67b4`.

**Frontend**

| Kind       | Files |   + |   − | Net |
| ---------- | ----: | --: | --: | --: |
| Production |     2 |  59 |  11 |  48 |
| Tests      |     1 |  60 |   0 |  60 |

Ratio: 1.02 test lines per production line

**Stories**

| Kind                        | Files |   + |   − | Net |
| --------------------------- | ----: | --: | --: | --: |
| Examples and browser checks |     2 | 153 |   1 | 152 |

**Docs**

| Kind                | Files |   + |   − | Net |
| ------------------- | ----: | --: | --: | --: |
| README and PR template |     2 |  99 |   1 |  98 |

## Why

Closes dprb-work/ui-lib#50
Closes dprb-work/ui-lib#96

The owner requested capped image fitting and adoption of the existing project-template PR description form.

## Context

The claimed three-card bundle was authorized on #75. The scanner port alone has 149 nonblank, noncomment lines, before rules and integration, exceeding the approximately 100-production-line bundle cap. #75 was returned to Ready with Estimate=175 and its Lane cleared under the owner-lane removal rule. This reduced bundle contains only #50 and #96.

## Change

- #50: `expansion="image"` declares image fit capability, adds the icon-only **Fit image** toggle with tooltip, preserves aspect ratio, caps fitting at 2x natural dimensions, resets zoom when enabled, and restores authored dimensions when disabled. Migrate attachment images and document the capability.
- #96: copy project-template release `3bd72ed92b4ad0c5c7b10f309ae6b88f323a83b5`'s current PR template, changing only the accepted ratio flag from 3x to 2x. Its pending Size line has not yet landed upstream.

## Risk

Two-way door.
Fallout: image-mode fitting temporarily owns descendant image width and height in the expanded viewport; ordinary zoom/scroll behavior stays unchanged.

## Not done

Private-information scanner adoption remains on #75, outside this reduced bundle.

## Verification

Author model: openai-codex/gpt-6.1-sol

Initial independently owned freeze preceded implementation:
Frozen tests: cc7c26d2cff93380a6da20da511856eda9747a5b f8f100892357b446a5ff251d09dbd5b678c8ea4c073d2acea5124d3a0a661498

The test owner amended modal-pointer interaction and opening-animation synchronization without changing assertions or tolerances. Current freeze: `cc25305b077065d3590c9c75f80ea7a7d36a67b4`, aggregate SHA256 `d83a79b4b6454ce072cd5a80f71f1ce52d8b0b4c97abf7ae5ac9da4118244e90`. The aggregate hashes the ordered sha256sum manifest for the unit and Storybook check files. The initial freeze above preceded implementation; amendments are retained rather than rewriting the independent provenance.

- Focused Vitest unit selection: 4 passed. The attempted preimplementation run waited in the shared queue until after implementation; no red evidence is claimed.
- Focused Chromium Storybook selection: 4 passed on the final head. Two earlier runs exposed test-only interaction/synchronization errors: unhover entered Radix-disabled BODY, and an original-size baseline was sampled during the dialog opening animation. The independent owner fixed both without changing assertions.
- Sonar snippet analysis: no findings on changed lines. Existing findings outside the change remain: ContentBlock S4782; AttachmentViewer S3776, S6819, S3358. No ui-lib Sonar project is configured; analysis used default profiles, not another project's key.
- Changed-line coverage estimate: approximately 85% of added executable lines exercised by the focused unit/browser paths; not measured branch coverage. The repository has no changed-line coverage gate.
- Different-family full review: `VERDICT: APPROVE cc25305b077065d3590c9c75f80ea7a7d36a67b4 anthropic/claude-opus-5-5`. No blocking findings. Load/resize are not covered by automated checks; actual browser resizing while fit was on exercised the resize path. Load-after-toggle remains unexercised.
- Gated HTTPS push passed on `cc25305b077065d3590c9c75f80ea7a7d36a67b4`: full routed `pnpm run verify`, including base/dead-code checks, ESLint (0 errors, 4 existing warnings), TypeScript, unit tests (78 passed), library build, Storybook Chromium checks (205 passed), and dev-server/print checks (9 passed). No separate full suite or push rerun.

## Screenshots

Chromium captures from static Storybook: merge base `5416f34e14b96dc45936a5eec68a6457529eff50` → head `cc25305b077065d3590c9c75f80ea7a7d36a67b4`. Mobile viewport 390×844; desktop 1440×900. Identical state and viewport on each side unless noted. Changed pixels count exact unequal RGBA pixels over the union of both image bounds; absent pixels count as changed. Animations disabled during capture.

Both sides use the existing Image story and expand it through the page. After also activates the newly available Fit image control; the base has no fit toggle.

**Expanded image — fit enabled after; original expansion before**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-390-light-after.png?raw=true) | 1,345 / 329,160 (0.41%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-390-dark-after.png?raw=true) | 1,339 / 329,160 (0.41%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-1440-light-after.png?raw=true) | 388,123 / 1,296,000 (29.95%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-100-cc25305b/image-fit-1440-dark-after.png?raw=true) | 388,117 / 1,296,000 (29.95%) |

Earlier contract-fixture inspection, distinct from the existing Image story captured above: at 1440×900 and 390×844 in light/dark, the natural 480×240 image fitted to 960×480 on desktop and 390×195 at narrow width; disabling fit restored authored 120×60. Close restored focus to Expand.

Fit has normal hover/focus, off/on toggle, and expanded states. Reset view is disabled at the reset view. Busy and invalid states are not applicable. Necessary controls remain in the caption without a second heading.

<details><summary>Review-Tier: Single full read. Why: independent review of the complete reduced bundle</summary>

- [ ] T1 more than about 500 production lines, or adds a subsystem
- [ ] T2 authorization, credentials, persisted data or concurrency
- [ ] T3 can change a computed result without failing a test
- [ ] T4 changes what users' own files must follow (configuration grammar, schemas, authoring arguments)
- [ ] T5 touches a path the project names as always reviewed
- [ ] R1 renames and moves only

</details>
