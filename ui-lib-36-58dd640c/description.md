Author: gpt-6.1-sol · Reviewer: Claude Opus 5.5 · Review-Tier: Single full read

## Inventory

Merge base `ad1bc8ce28964c9a09719f6e305fbaf76c8d4872` → head `58dd640c3b147720de73246b625059b285d60f2c`.

**Frontend**

| Kind       | Files |   + |   − | Net |
| ---------- | ----: | --: | --: | --: |
| Production |    11 | 375 | 116 | 259 |
| Tests      |     1 |  15 |   0 |  15 |

Ratio: 0.04 test lines per production line

**Stories**

| Kind                        | Files |     + |   − |     Net |
| --------------------------- | ----: | ----: | --: | ------: |
| Examples and browser checks |     5 | 1,563 | 139 |   1,424 |

**Docs**

| Kind | Files |   + |   − | Net |
| ---- | ----: | --: | --: | --: |
| Docs |     3 | 178 |  19 | 159 |

**Tooling**

| Kind   | Files |   + |   − | Net |
| ------ | ----: | --: | --: | --: |
| Config |     4 |  34 |   0 |  34 |

Binary: `tests/visual/states.spec.mjs-snapshots/shared-controls-1440-linux.png`, `tests/visual/states.spec.mjs-snapshots/shared-controls-390-linux.png`

Size: shared-control feedback spans fields, selections, overlays and danger controls; most changed code is Storybook coverage for those cases.

## Why

Daniel's 22 Nov walkthrough of Foundations and States, round 1 and round 2, on shared-control states. Work is tracked as ui-lib#32 (method) and ui-lib#72 (refresh).

Round 1 points:

| # | His words |
| - | --- |
| 1 | "rounded corners on the input box when selected" |
| 2 | "text a tad larger and slightly closer to the line (maybe tighter overall?)" |
| 3 | "remove the resize handle on the text area" |
| 4 | "also consider auto-sizing text area … research first" |
| 5 | "choice: input box certainly too big" |
| 6 | "drop down i want to see an alternative for no padding around the option (when hover for example)" |
| 7 | "error state: dont recolor the background, line and message is fine (maybe not even message …)" |
| 8 | "keep this choice: toggle state not clear. i assume here its a toggle butotn" |
| 9 | "visual glitch on tab switch" |
| 10 | "make the active selection (both small and big version) the accent color, text stays normal (prob white)" |
| 11 | "toggle switch looks again out of center (it somehow always does)" |
| 12 | "color picker does not respect theme" |
| 13 | "dont like the way the hover on the delete button works" |

Round 2 points:

| # | His words |
| - | --- |
| 1 | "a bit more padding on input box and drop down to the left of the text" |
| 2 | "native choice it is on drop down, but the rounding of the items is a bit too sharp" |
| 3 | "add 2 other color values to the color picker [hex, rgb, hsl, oklch], make it a field on the right of the name (hex value here), so same line. the hex value is twice and i dont get the point of the 2 volor field. remove the left, [c]lick on the bigger one opens the native color picker. and it feels a bit too tight to the top" |
| 4 | "the toggle is still not centered, find the image i sent, i added red pixel dots" |
| 5 | "option list: alternative it is, tho not sure i like it with the accent. i liked the calmer option more from the main page" |
| 6 | "delete: the border and text is red on non-hover, and the bg turns red and the font changes on hover (or active or whatever)" |

Not in this PR, recorded for later: swiping calendar pane animation that respects content height; dialogs.

## Context

- Toggle centering (round 2, point 4): Chrome applies Windows display scaling as layout zoom. The 2px track inset became 2.5 device px at 125%, and the separately drawn knob snapped to 3 px above and 2 px below. The earlier test passed because it measured layout boxes; Playwright device-scale emulation scales after layout. The knob is now an SVG circle drawn in the track's own box, and the new test measures painted pixels at 1, 1.25, 1.5, 1.75 and 2 zoom (gaps 2.60/2.54 px above/below at 125%, end gap 2.51).
- Tab-switch glitch (round 1, point 9): the tab under the pointer painted a nearly opaque hover fill above the sliding selected indicator, so the indicator vanished mid-slide.
- Toggle (round 1, point 11): the knob box was exactly centered, but a downward `0 1px 3px` shadow moved its painted center about 1px down.
- Recommendation on textarea auto-sizing (round 1, point 4, research only): keep the CSS `field-sizing: content` ui-lib already uses; no script. See [docs/research/textarea-auto-sizing.md](docs/research/textarea-auto-sizing.md).

## Change

- Text in `TextInput`, `NumberInput`, `TextareaInput`, `NativeSelect` and the `SelectInput` trigger starts 8px from the left edge (was 4px); compact density keeps 4px; the search icon moves with the text.
- Field text is 0.875rem (was 0.75rem), including disabled text, and its line box ends 2px above the underline; single-line fields stay 28px high.
- Fields have rounded top corners at rest and in focus; the 2px underline stays straight.
- `TextareaInput` has `resize: none`.
- `NativeSelect` standard height is 28px (was 44px); its chevron moves to the new center. The shared choice trigger uses the same text size and spacing.
- In Chromium, `NativeSelect` uses `appearance: base-select`, so the open list is drawn in the page: 4px inset, options with 6px corners, a neutral highlight. Other browsers keep their own picker.
- The inset list is the default for `SelectInput` and the native list. Its highlight is a neutral tint, not accent green; the green pointer edge is gone. Keyboard focus shows a thin gray inside edge; in `SelectInput` the pointer also moves focus, so the edge follows the pointer there too.
- Invalid fields color only the underline; background and text keep the valid field's paint. A focused invalid field keeps the normal faint focus tint.
- The error message is optional: pass `error` for an explanation, or only `aria-invalid` (`invalid` on `SelectInput`). A new example, "Order number / 12-AB", shows an invalid field without a message.
- The toggle is `aria-pressed`. "On" is an accent edge on an accent-tinted fill with ordinary text; "off" is the plain secondary button; the size never changes.
- Selected tab and segment use the accent fill with the on-accent ink (about 5.0:1 in light and dark). White on the Green accent was about 3.6:1 and is not used.
- Hovering a selected tab or segment lightens its green fill; holding the press lightens it more. Hovering an unselected tab is unchanged.
- Hover and press tints on tabs and segments are translucent, so the indicator stays visible and slides into place during a tab switch.
- The switch knob is an SVG circle inside the track box, with no downward shadow.
- The color picker has a name, a format choice (Hex, RGB, HSL, OKLCH) and one value field on the first line; the hex text appears once. The full-width native color swatch opens the browser picker. The popover padding is 16px (was 12px).
- A color field accepts bare values or the CSS function (for example `rgb(18, 52, 86)`) and keeps what you typed. A long OKLCH value wraps a long name onto two lines.
- The picker's focus goes to the format choice when it opens.
- In the dark section the color picker and choice list open dark (surface, text, borders, slider tracks), because each themed section hosts its overlays through `PortalProvider`.
- `Button` and `IconButton` with `variant="danger"` are red-outlined at rest with no fill; on hover they are solid `danger-hover` with white text; on press a further, darker red (lighter in dark). White text contrast is at least 4.5:1 in both themes (light about 6.7/7.8, dark 5.4/4.6).
- The introduction text explains optional invalid messages, accent selection and the toggle.
- New comparison stories under Foundations / States: **Option List Padding** and **Danger Hover**. The current defaults remain until the owner chooses. Each comparison story is removed when the choice is made.

## Risk

Two-way door.
Fallout: breaking for consumers. `NativeSelect` standard height goes 44px → 28px; field text goes 0.75rem → 0.875rem; selected tabs and segments are accent-filled; Reporter's tab-list overrides (see README) still need removing during its migration. `--color-ui-danger-press-fill` (public, derived) now means the solid press fill of the outlined danger button; it was the faint press tint. Native select defaults sit in a components CSS layer below utilities, so a consumer `className` (including `appearance-*`) still replaces them. The open-list styling needs Chromium with `appearance: base-select`; Firefox and Safari show their own list.

## Not done

- Option list (round 1, point 6) and delete hover (round 1, point 13): the current defaults are unchanged until the owner chooses between them.
- Focus edge in `SelectInput` (round 2, point 5): the pointer-following edge is kept there; say if it should be removed.
- Swiping calendar pane animation that respects content height; dialogs.

## Verification

Frozen tests: 085596830f1a826837411fcbac1e9d78bbec2d50 000a405efd9384fd499c54cf1463ed312becfc56a6638769f1427387ed513cc3

Alone: admitted lane-pump-ui-lib-72-r2

Round 2 method:

- Tests first, by an independent test owner, frozen by commit and SHA256: 7d5e333 (contract), feca394 and b32915f (switch knob found from paint, a slot transition wait, persistent selection split per theme, unchecked switch knob read from paint), then 9975c6e and d6ce052 (regressions for the review findings). Final `src/components/StateRules.stories.tsx` SHA256 `be54473190d2d481683dfc6163f29c5d750abadea2a3265af82672d6287ddd48`. All six points were red on f0ca65a.
- Implementation: 0ddc01d, plus review repairs 65ec5af and dd6e89a.
- Independent reviewer, two repair rounds. Findings and fixes, each with a regression test: the focused-and-hovered danger icon losing its red fill (1.18:1); the danger focus edge during a keyboard press; typed picker entries being lost; the native keyboard cue hidden while the pointer rested; list focus contrast; the unlayered CSS beating consumer utilities; an overflowing OKLCH entry producing `#NaNNaNNaN`. Approved on dd6e89a.
- Sonar: no issues on the changed files. Visual baselines were regenerated and match.

Round 1 method (ui-lib#32):

- Tests first, by an independent test owner, frozen by commit and SHA256: 1a8bb77 (contract), a6640dd (pins `@playwright/test` 1.62.1), 56027d9 and d3ce37d (probe corrections after the first red/green run), c7be1f5 (screenshot server on port 6191, never reusing a foreign server), b8b60b4 and f3ad5f4 (selected-state feedback after review), f0ca65a (the multi-series chart contract now expects the on-accent focus edge on the selected Graph tab).
- Final SHA256: `src/components/StateRules.stories.tsx` `73dbef227c1670319e1f05a5dcb9ebcc039dadc21eeb1279e19fe1f40c3fea66`; `src/components/MultiSeriesLineChartContract.stories.tsx` `10dc90494d6828427cdab5157dad191962d2238f6a68b6acd16e0badc435bcef`; `playwright.config.mjs` `26c506f79db44d05e62ec70ec3ae0c46b87c19c751d24e81bb2290d5c406578d`; `tests/visual/states.spec.mjs` `1d0d26a00a5c632e0a0074e7e9ee5b19cf1cf7429f21bda6bb0ae49ee188d717`.
- The first run of the frozen contract on the implementation was 29/38. The 9 failures were test defects, each fixed by the test owner without changing the tests' intent: color values normalized twice (contrast always 1), leftover on-accent expectations for the pressed toggle, a pointer left over an opaque consumer hover, and a missing wait for a hover fade-out.
- Geometry tests in the Storybook browser suite (part of `verify`) cover points 1, 5, 10 and 11 at 390 and 1440 px, light and dark; behavior tests cover points 7, 8, 9 and 12.
- The behavioral contract is Storybook stories (`*.stories.tsx`), counted under Stories, so the Frontend ratio above does not measure check coverage.
- Local-only screenshot baselines: `pnpm run build:storybook && pnpm run test:visual` (Playwright, port 6191); not part of hosted CI. Baselines committed in 4019be0.
- Sonar rules on the changed files: no new issues. Pre-existing findings sit on unchanged lines: S3923 in `SelectInput`, S1874/S3358 in `CopyButton`, S6819 in `SegmentedControl`.
- Independent reviewer, one P2: selected tabs and segments lost hover and press feedback, because an accent tint over the accent fill is invisible. Fixed in dda6314 with a white translucent tint over the selected fill, covered by tests (b8b60b4, f3ad5f4), and approved on re-review.

Round 1 gate result:

- `pnpm run verify` on f0ca65a: base dependencies, ESLint (0 errors; 5 warnings on unchanged files), `tsc -b`, 48 unit tests, 148 Storybook browser tests, library build: all passed.
- `pnpm run build:storybook && pnpm exec playwright test`: both screenshot baselines (390 and 1440 px) match.
- Busy spinners differ between captures only by animation timing.

Refresh for ui-lib#72:

- Merged main `ad1bc8ce28964c9a09719f6e305fbaf76c8d4872`; published history preserved. No new API or architectural ownership. The SVG thumb retains scaled geometry and main's forced-color system fill.
- The independent test owner adapted the visibility probe to the painted circle. The earlier frozen hashes above are historical, not the current check identity.
- On 085596830f1a826837411fcbac1e9d78bbec2d50: frozen-lockfile install and prepare build passed; `tsc -b` passed; focused StateRules and ForcedColors browser run passed 56 tests. Sonar scoped analyses on BinaryControls, StateRules and ForcedColors report zero issues. Merge-resolution coverage estimate: the substantive forced-color line is exercised by both palettes, themes and widths; no numeric instrumentation was collected.
- Independent exact-head review: anthropic/claude-opus-5-5, APPROVE 085596830f1a826837411fcbac1e9d78bbec2d50.
- Static Storybook build passed; local Playwright screenshots matched both committed baselines at 390px and 1440px (2 tests), with both themes in the shared-controls surface.
- Routed push attempt failed before the network update: main's new dead-code gate found an unused `ColorFormatId` export. Repair 58dd640c3b147720de73246b625059b285d60f2c makes that existing type module-local; LSP found no external references. Runtime code is unchanged. The focused dead-code repair check passed (2 baseline findings, 0 new); runtime checks remain applicable from the parent for this type-only change.
- Full Required checks remain pending; the orchestrator owns the next push attempt under the retry rule. Full routed push verification must pass before this branch is updated.
- Daniel's walkthrough remains pending.

## Screenshots

Chromium captures from static Storybook: merge base `ad1bc8ce28964c9a09719f6e305fbaf76c8d4872` → head `58dd640c3b147720de73246b625059b285d60f2c`. Mobile viewport 390×844; desktop 1440×900. Identical state and viewport on each side unless noted. Changed pixels count exact unequal RGBA pixels over the union of both image bounds; absent pixels count as changed. Animations disabled during capture.

Overview, field-focus and hover images crop the story’s explicitly themed shared-controls region (desktop uses two columns). Open-list and color-picker images capture the full viewport after the page scrolls the target control into view, so portaled content is not cut off by a region crop; the desktop story intentionally shows both theme regions. Different crop heights count in the changed-pixel denominator. Busy spinner phase may contribute small incidental differences.

**Shared control states**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-390-light-after.png?raw=true) | 111,437 / 571,368 (19.50%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-390-dark-after.png?raw=true) | 111,408 / 571,368 (19.50%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-1440-light-after.png?raw=true) | 143,763 / 864,048 (16.64%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/shared-controls-1440-dark-after.png?raw=true) | 143,730 / 864,048 (16.63%) |

**Fields — keyboard focus**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-390-light-after.png?raw=true) | 111,657 / 571,368 (19.54%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-390-dark-after.png?raw=true) | 111,628 / 571,368 (19.54%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-1440-light-after.png?raw=true) | 143,983 / 864,048 (16.66%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/field-focus-1440-dark-after.png?raw=true) | 143,950 / 864,048 (16.66%) |

**Delete action — hover**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-390-light-after.png?raw=true) | 119,787 / 571,368 (20.96%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-390-dark-after.png?raw=true) | 111,436 / 571,368 (19.50%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-1440-light-after.png?raw=true) | 157,172 / 864,048 (18.19%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/danger-hover-1440-dark-after.png?raw=true) | 157,139 / 864,048 (18.19%) |

**Shared choice — open option list**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-390-light-after.png?raw=true) | 84,062 / 329,160 (25.54%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-390-dark-after.png?raw=true) | 85,686 / 329,160 (26.03%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-1440-light-after.png?raw=true) | 167,901 / 1,296,000 (12.96%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/choice-open-1440-dark-after.png?raw=true) | 170,161 / 1,296,000 (13.13%) |

**Color picker — open popover**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-390-light-after.png?raw=true) | 49,510 / 329,160 (15.04%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-390-dark-after.png?raw=true) | 92,152 / 329,160 (28.00%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-1440-light-after.png?raw=true) | 103,218 / 1,296,000 (7.96%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-36-58dd640c/color-picker-1440-dark-after.png?raw=true) | 134,761 / 1,296,000 (10.40%) |

The refresh captures the shared-control overview, keyboard-focused field, open shared-choice list, color-picker popover, and hovered Delete action. Earlier private walkthrough evidence also covered native picker styling, invalid focus, tab-transition video frames, switch paint at 125%/175%, and the superseded option-list/delete-hover proposals; those historical captures are not represented as new screenshots here.

<details><summary>Review-Tier: Single full read. Why: one recorded full reviewer; no risk box ticked</summary>

- [ ] T1 more than about 500 production lines, or adds a subsystem
- [ ] T2 authorization, credentials, persisted data or concurrency
- [ ] T3 can change a computed result without failing a test
- [ ] T4 changes what users' own files must follow (configuration grammar, schemas, authoring arguments)
- [ ] T5 touches a path the project names as always reviewed
- [ ] R1 renames and moves only

</details>
