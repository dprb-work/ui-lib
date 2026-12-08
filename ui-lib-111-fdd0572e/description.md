Author: gpt-6.1-sol · Reviewer: claude-opus-5-5 · Review-Tier: Single full read

## Inventory

Merge base `14391ad0d55ba2ad7cea89709ee198031db29a4d` → head `fdd0572e1283039d7710908c265856ae23e11e72`.

**Frontend**

| Kind       | Files |   + |   − | Net |
| ---------- | ----: | --: | --: | --: |
| Production |     4 |  65 |  15 |  50 |
| Tests      |     1 | 102 |   0 | 102 |

Ratio: 2.04 test lines per production line (test net 102 ÷ production net 50)

Stories are not counted in either row: `src/components/InputTrailing.stories.tsx` (+162) and `src/chat/composer/Composer.stories.tsx` (+7). Production rows cover `src/chat/composer/ComposerInput.tsx`, `src/components/IconButton.tsx`, `src/components/Inputs.tsx` and `src/styles.css`. The test row covers `src/components/InputTrailing.test.tsx`.

**Docs**

| Kind | Files |   + |   − | Net |
| ---- | ----: | --: | --: | --: |
| Docs |     1 |  10 |   0 |  10 |

`README.md`: trailing-slot and input-height action composition. No separate documentation mechanism or changelog exists.

Size: One accepted feature slice with independently frozen behavior/geometry checks, unblocking CoEx#516; existing repository conventions keep tests-first features in their own PR.

## Why

The composer microphone and other trailing actions need a place beside native text inputs and textareas. This change adds that slot and unblocks CoEx#516.

Closes dprb-work/ui-lib#105

## Context

`trailing` reserves a separate editing/action region. The existing composer example logs its microphone callback through Storybook actions.

Consumers own labels, callbacks and disabled/busy states. CSS grid and container units carry geometry without JS measurement, listeners or another component.

Existing no-slot rendering, refs, controlled values, errors, keyboard completion and submission remain supported. No dependencies, palette roles or existing default sizes change.

## Change

- Add `trailing?: ReactNode` to `TextInput`, `TextareaInput` and `ComposerInput`, reserving a separate editing/action region.
- Add `IconButton size="input"`, a ghost button that fills the region's height and follows textarea growth.
- Scale the button's SVG proportionally and cap it to the available width.
- Document trailing-slot and input-height action composition in `README.md`.

## Risk

Two-way door.
Fallout: The new optional `trailing` slot and `IconButton size="input"` change nothing for callers that omit them; a consumer that adopts them depends on them.

## Not done

- No audio implementation. Consumers own the microphone or other action behavior.
- Usage rules stay with dprb-work/ui-lib#101, which owns the rules, not another size implementation or duplicate story.
- Selected/toggle and expanded states are not added. Busy keeps the existing `ButtonControl` spinner contract. No new disclosure or focus-return behavior is added.
- Existing composer lower-frame clipping remains before and after this change. No follow-up link is recorded.

## Verification

Frozen tests: 957a4f52a51f0e642e4509beee681f658d04855d 8bd877296157ae1ab5f4161fe22b9161151c0f3d5c74a26dd44422ac3cb752b

- Independent checks first: seven missing-trailing-control failures before implementation. The test owner independently amended one exact-result assertion for matcher type compatibility and refroze it before the unchanged implementation replay.
- Focused gated Vitest: **2 files, 7 tests passed** (3 unit cases; 4 Chromium stories at 390/1440 in light/dark, with Axe errors enforced). After the assertion amendment: **3 repaired unit cases and gated TypeScript check passed**. Final tree `9e207ce97f749f03a795d06639f481df1017a42f` exactly matches that verified amendment tree; story/config/production bytes are unchanged. Covers editing, refs/errors, non-submitting actions, completion, multiline/Enter, editing-space separation, height match, icon scaling, textarea growth and overflow.
- Before/after static Storybook builds passed through the shared gate. Actual browser geometry: field/button heights 28/56/64px; contained SVG heights 13/27/29.39px. Keyboard Tab, focus plate, hover, held press and explicitly disabled controls inspected. No composer overflow at either width/theme.
- Sonar native snippet scans of seven changed code files: **no changed-line findings**. Nine existing findings remain on untouched SelectInput/ComposerInput lines; confirmed in the baseline. This is snippet analysis, not a hosted project quality-gate claim.
- Added executable TSX-path coverage estimated above 80%; not instrumented coverage. CSS is checked by actual-browser geometry and state evidence.
- First routed push gate: base-dependency tests **5 passed**, dead-code **0 new findings**, ESLint **0 errors / 4 baseline warnings**. TypeScript then rejected the independently frozen test's RegExp matcher argument; the test owner replaced it with exact `textContent` equality. Later full-verifier stages did not run. A second push belongs to the orchestrator; the repaired head's full gate and hosted CI remain pending.
- Final repaired head `fdd0572e1283039d7710908c265856ae23e11e72` has fresh independent different-family approval from `claude-opus-5-5`; the earlier head's approval was not reused as approval of this revision. Full routed gate and hosted CI remain separate pending conditions.

Test scope: three distinct public paths need independent probes. `TextInput` and `TextareaInput` can separately lose native refs, error association, controlled editing or non-submitting callbacks. `ComposerInput` must retain completion, multiline input and Enter submission while its trailing callback remains independent. Test lines compose real controlled consumers and forms, with no implementation assertions, mocks or new test infrastructure.

## Screenshots

Chromium captures from static Storybook: merge base `14391ad0d55ba2ad7cea89709ee198031db29a4d` → head `fdd0572e1283039d7710908c265856ae23e11e72`. Mobile viewport 390×844; desktop 1440×900. Identical state and viewport on each side unless noted. Changed pixels count exact unequal RGBA pixels over the union of both image bounds; absent pixels count as changed. Animations disabled during capture.

The new head-only story render fixture is replayed unchanged against each revision’s components through a throwaway Storybook configuration. Production sources are unmodified; story assertion callbacks are omitted so the missing base feature can render. The ordinary existing story is also captured from each exact revision’s standard Storybook build.

**Composer microphone action**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-390-light-after.png?raw=true) | 294 / 329,160 (0.09%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-390-dark-after.png?raw=true) | 309 / 329,160 (0.09%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-1440-light-after.png?raw=true) | 294 / 1,296,000 (0.02%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/composer-1440-dark-after.png?raw=true) | 309 / 1,296,000 (0.02%) |

**Native text, textarea and composer input trailing actions**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-390-light-after.png?raw=true) | 1,054 / 329,160 (0.32%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-390-dark-after.png?raw=true) | 1,054 / 329,160 (0.32%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-1440-light-after.png?raw=true) | 1,054 / 1,296,000 (0.08%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-111-fdd0572e/native-trailing-1440-dark-after.png?raw=true) | 1,054 / 1,296,000 (0.08%) |

The Composer pairs use the story present at both revisions. The new native trailing-actions story is replayed as a render-only fixture against both revisions because it did not exist at the merge base. Existing composer lower-frame clipping is present before and after this change. Earlier keyboard-focus, hover and held-press inspection remains recorded under Verification; these new paired captures show the resting controls.

Selected/toggle and expanded states are not added by this feature. Busy retains the existing `ButtonControl` spinner contract; invalid/error association is covered by the native-field cases. No new disclosure or focus-return behavior.

<details><summary>Review-Tier: Single full read. Why: one recorded full reviewer; no risk box ticked</summary>

- [ ] T1 more than about 500 production lines, or adds a subsystem
- [ ] T2 authorization, credentials, persisted data or concurrency
- [ ] T3 can change a computed result without failing a test
- [ ] T4 changes what users' own files must follow (configuration grammar, schemas, authoring arguments)
- [ ] T5 touches a path the project names as always reviewed
- [ ] R1 renames and moves only

</details>
