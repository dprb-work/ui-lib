Author: gpt-6.1-sol · Reviewer: claude-opus-5-5 · Review-Tier: Single full read

## Inventory

Merge base `14391ad0d55ba2ad7cea89709ee198031db29a4d` → head `846e2ea27d3747e4a4bb2d6e4e6c8ed41736b330`.

**Frontend**

| Kind       | Files |  + | − | Net |
| ---------- | ----: | -: | -: | --: |
| Production |     1 |  4 |  0 |   4 |
| Tests      |     0 |  0 |  0 |   0 |

Ratio: 0 test lines per production line (unit test net 0 ÷ production net 4)

Stories are not counted in either row: `src/components/DialogFocus.stories.tsx` (+78) holds the independent Storybook checks. The production row covers `src/components/Interactions.tsx`.

**Docs**

| Kind | Files |  + |  − | Net |
| ---- | ----: | -: | -: | --: |
| Docs |     1 | 36 | 18 |  18 |

`README.md`: matching input/action heights, ui-lib appearance ownership with stated consumer exceptions (including role overrides), and concise UI text. The unjustified arbitrary-color override example is removed. No changelog exists.

Size: Two linked fixes close in this PR: ui-lib#108 (the callback restore, 4 production lines) and ui-lib#101 (documentation). Their Storybook check and docs ship together, and the production change is too small to stand as its own PR.

## Why

Consumer drawers need to cancel Dialog's default close focus and move focus to their own target. Usage guidance for shared UI is also missing from the README.

Closes dprb-work/ui-lib#108
Closes dprb-work/ui-lib#101

## Context

Reuse Dialog's Radix event type and existing close-focus handler. No new component, sheet/drawer API, dependency, persistent state or architectural owner is added. Existing unstyled Dialog composition covers drawers.

Consumers cancel default focus with `event.preventDefault()` before focusing their chosen target.

Scope sources: ui-lib#108 and ui-lib#101 with their narrowing comments; D-20261206-046/048 (matching height, page titles stay), D-20261206-058 (appearance ownership), D-20261206-068/075/076 (no explanatory helper text), D-20261206-083 (restore close autofocus).

## Change

- Restore Dialog's cancelable `onCloseAutoFocus` callback for consumer drawers. Default trigger focus and tooltip suppression are retained.
- Document matching input/action heights in `README.md`.
- Document ui-lib appearance ownership, with stated consumer exceptions including role overrides, in `README.md`.
- Remove the unjustified arbitrary-color override example and tighten UI text in `README.md`.

## Risk

Two-way door.
Fallout: `onCloseAutoFocus` is optional. Callers that omit it keep default trigger focus; callers that cancel it take over focus themselves.

## Not done

- No consumer migration is included.
- No sheet/drawer API, new component, dependency or persistent state is added.
- Page titles stay (D-20261206-046/048).
- Sizing implementation and stories belong to dprb-work/ui-lib#105, which owns them.
- Hover, selected, press feedback, disabled, busy and invalid styling are unchanged. They are not new states of this callback.

## Verification

Frozen tests: 11c990cc73067bd84e3f5ee178e2d9813157cb4e 3eb1b4e998b156b5234562e40c8e937bc37fffa0f6ced1e368fdc5bdbe3da69e

Independent Storybook checks are committed before implementation. They exercise button and Escape close, custom focus cancellation, non-cancelling default return, and reopening. Existing dialog tooltip-return coverage is retained. The test freeze uses governance and hash-based mutation detection, not host-enforced write isolation.

Before implementation, the independent owner's synchronous TypeScript semantic
diagnostic returned TS2322 for the missing `onCloseAutoFocus` prop on the frozen
story. The same request after restoration returns `success=true, body=[]`.
No runtime-red result is claimed.

The check owner confirmed all 15 protected input hashes match the freeze receipt.
Sonar's organization-default analyzer found no issues on changed production
lines and none in the new story. Three existing findings elsewhere in
`Interactions.tsx` remain outside scope; no suppressions were added.

Focused gated Chromium check: **3 passed** in 2 files (10 unrelated checks
excluded by the name filter). Custom close focus, non-cancelling default return
and existing tooltip suppression all pass. Static Storybook build also passes.

Actual Chromium inspection covered light/dark at 390×844 and 1440×900. Custom
close returns focus to **Search pages**; non-cancelling close returns to
**Open navigation**. The drawer reopens, button/Escape close work, and no
horizontal overflow or browser errors were observed. The owned QA tab and
static server were closed.

Changed executable-line/decision coverage estimate: 100% (callback present/absent,
cancellation true/false); this is an estimate, not a measured coverage report.

Different-family review approved exact head
`846e2ea27d3747e4a4bb2d6e4e6c8ed41736b330` (`claude-opus-5-5`).
The single gated HTTPS push passed the routed `verify` gate: dependency/dead-code
checks, ESLint (0 errors, 4 existing warnings), TypeScript, 74 unit tests,
library build, 203 Storybook tests and 9 browser/server/print checks.
Hosted CI is pending publication.

## Screenshots

Chromium captures from static Storybook: merge base `14391ad0d55ba2ad7cea89709ee198031db29a4d` → head `846e2ea27d3747e4a4bb2d6e4e6c8ed41736b330`. Mobile viewport 390×844; desktop 1440×900. Identical state and viewport on each side unless noted. Changed pixels count exact unequal RGBA pixels over the union of both image bounds; absent pixels count as changed. Animations disabled during capture.

The new head-only story render fixture is replayed unchanged against each revision’s components through a throwaway Storybook configuration. Production sources are unmodified; story assertion callbacks are omitted so the missing base feature can render. The ordinary existing story is also captured from each exact revision’s standard Storybook build.

Custom focus closes the same Navigation drawer on both sides: the merge base returns focus to Open navigation; the head returns focus to Search pages. Tab then Shift+Tab makes keyboard focus visible without replacing the application’s focus result. The ordinary Discard notes dialog checks unchanged default close focus.

**Dialog default close-focus regression**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-390-light-after.png?raw=true) | 0 / 329,160 (0.00%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-390-dark-after.png?raw=true) | 0 / 329,160 (0.00%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-1440-light-after.png?raw=true) | 41 / 1,296,000 (0.00%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/dialog-1440-dark-after.png?raw=true) | 0 / 1,296,000 (0.00%) |

**Dialog custom close focus**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-390-light-after.png?raw=true) | 1,062 / 329,160 (0.32%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-390-dark-after.png?raw=true) | 1,063 / 329,160 (0.32%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-1440-light-after.png?raw=true) | 1,062 / 1,296,000 (0.08%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-113-846e2ea2/custom-focus-1440-dark-after.png?raw=true) | 1,063 / 1,296,000 (0.08%) |

Focus and expanded/closed states are exercised. Hover, selected, press feedback,
disabled, busy and invalid styling are unchanged, not new states of this callback.
No component appearance changes; the screenshots show the restored focus target.
The paired custom-focus fixture renders against the merge base without the removed callback, then against the head with its restored callback.

<details><summary>Review-Tier: Single full read. Why: one recorded full reviewer; no risk box ticked</summary>

- [ ] T1 more than about 500 production lines, or adds a subsystem
- [ ] T2 authorization, credentials, persisted data or concurrency
- [ ] T3 can change a computed result without failing a test
- [ ] T4 changes what users' own files must follow (configuration grammar, schemas, authoring arguments)
- [ ] T5 touches a path the project names as always reviewed
- [ ] R1 renames and moves only

</details>
