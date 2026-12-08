Author: gpt-6.1-sol · Reviewer: not recorded · Review-Tier: Single full read

## Inventory

Merge base `ad1bc8ce28964c9a09719f6e305fbaf76c8d4872` → head `22d499148135ff7d2d533296ebfa0a74b0ecf059`.

**Frontend**

| Kind       | Files |   + |   − | Net |
| ---------- | ----: | --: | --: | --: |
| Production |     5 | 177 | 121 |  56 |
| Tests      |     3 | 186 |  91 |  95 |

Ratio: 1.05 test lines per production line

**Stories**

| Kind                        | Files |   + |   − | Net |
| --------------------------- | ----: | --: | --: | --: |
| Examples and browser checks |     9 | 402 |  79 | 323 |

**Docs**

| Kind      | Files |   + |   − | Net |
| --------- | ----: | --: | --: | --: |
| README    |     1 |  43 |  21 |  22 |

Size: the accepted chart-controls change spans footer composition, range/view state, and marker behavior; 481 changed story lines cover those related chart cases.

## Why

Closes dprb-work/ui-lib#55

## Context

### Scope and ownership

D-20261124-041 selected the range menu; D-20261130-014/-015 accepted the controls slot; D-20261130-031 settled isolated values, hover and the Markdown flag. Existing icon-button/copy actions cannot host a labeled menu, so the single composition slot avoids putting chart policy in ContentBlock.

Existing ContentBlock, Button, MenuItem and Radix behavior own the interactions. Canvas charts reuse Chart.js index hover and one local isolated-point policy. The chat SVG keeps its existing renderer and native x-interval hover regions, without adding a Chart.js peer requirement to chat. No dependency, token, context hook or compatibility bridge is added. Pagination remains undecided and excluded; table consolidation and consumer propagation remain separately owned.

## Change

- Move chart/data, copy, expand, and the selected 1M / 1W / 1D range menu into the ContentBlock footer; remove the top Graph/Values tabs and separate range switch.
- Add the accepted optional `controls` slot: a node shared by both presentations, or a function receiving `inline` / `fullscreen`. The container keeps fixed actions and expansion; content compositions keep their state.
- Preserve shared graph/table filtering, controlled view APIs, independent plot renderers, and range/view state across expansion. Remove obsolete tab presentation props and migrate local callers.
- Keep connected lines marker-free at rest, reveal points by x-index hover, and always show isolated values.
- Markdown charts opt into all markers with `markers="true"` or bare `markers`; omitted or false preserves the default. Bar charts are unchanged.
- Place stacked legends below the plot and keep usable plot height when the optional legend is absent.
- Use foreground axis text in Cartesian, series and chat SVG charts. Histogram and density axis text remains muted.
- Update the existing README and examples.

## Risk

Two-way door.
Fallout: removes the top Graph/Values tabs and the separate range switch, and removes obsolete tab presentation props; consumers that pass those props or rely on the old footer layout must migrate to the `controls` slot.

## Not done

Pagination remains undecided and excluded. Table consolidation and consumer propagation remain separately owned. No follow-up links are recorded in the source body.

## Verification

Author model: openai-codex/gpt-6.1-sol

Frozen tests: d6da5206a741701d369375df1547b57fd809e7c2 5c1a6407faf24c3c820bc056bc9d8965802f323ac4ca5456e43562ea2ee5c8c6

- Independent marker baseline: 9 intended behavioral failures, no syntax or setup failures. Previous footer and optional-legend baselines remain recorded by the independent check owner.
- Exact-head focused checks: 33/33 units, 22/22 real-browser contracts, TypeScript and scoped ESLint pass. The existing fast-refresh warning remains. Frozen inputs were not edited by the implementer.
- Static Storybook build passes.
- Actual Chromium inspection covers light/dark at 390px and 1440px, isolated values, connected index hover, bottom legends, the bare Markdown flag, and mode-specific controls with state preserved on return.
- The 390px touch fullscreen footer keeps all controls inside the dialog throughout expansion, with settled 44px targets. Reduced motion and rapid expand/close reversal complete correctly; no page-level horizontal overflow was observed.
- Sonar default-profile snippet checks covered all 17 changed TypeScript, test and story files. Evidence is partial: no connected project or measured coverage. Sixteen deduplicated rule locations remain; the existing ChartOutput complexity finding increased from 17 to 18. No suppressions, server-side dispositions or credential/config changes. Estimated changed-line exercise is about 90%, not instrumented coverage.

**Visual approval (pending gate):** Daniel's exact-head visual approval is required before merge. Code review and CI do not grant it; the installed UI-path merge hold remains active.

## Screenshots

Chromium captures from static Storybook: merge base `ad1bc8ce28964c9a09719f6e305fbaf76c8d4872` → head `22d499148135ff7d2d533296ebfa0a74b0ecf059`. Mobile viewport 390×844; desktop 1440×900. Identical state and viewport on each side unless noted. Changed pixels count exact unequal RGBA pixels over the union of both image bounds; absent pixels count as changed. Animations disabled during capture.

**Line chart footer controls**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-390-light-after.png?raw=true) | 44,761 / 329,160 (13.60%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-390-dark-after.png?raw=true) | 44,764 / 329,160 (13.60%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-1440-light-after.png?raw=true) | 103,004 / 1,296,000 (7.95%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-footer-1440-dark-after.png?raw=true) | 103,001 / 1,296,000 (7.95%) |

**Time-range chart footer**

| Width/theme | Before | After | Changed pixels |
| --- | --- | --- | --- |
| 390/light | ![Before, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-390-light-before.png?raw=true) | ![After, 390 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-390-light-after.png?raw=true) | 72,007 / 329,160 (21.88%) |
| 390/dark | ![Before, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-390-dark-before.png?raw=true) | ![After, 390 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-390-dark-after.png?raw=true) | 72,020 / 329,160 (21.88%) |
| 1440/light | ![Before, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-1440-light-before.png?raw=true) | ![After, 1440 light](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-1440-light-after.png?raw=true) | 128,827 / 1,296,000 (9.94%) |
| 1440/dark | ![Before, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-1440-dark-before.png?raw=true) | ![After, 1440 dark](https://github.com/dprb-work/ui-lib/blob/pr-assets/ui-lib-74-22d49914/chart-range-1440-dark-after.png?raw=true) | 128,832 / 1,296,000 (9.94%) |

Before/after captures of the marked chart regions and the interactive static preview are delivered privately rather than attached to this public PR. The gallery discloses baseline revisions and viewport-height differences.

State coverage for the captures: hover/focus, current range, expanded controls, press feedback and disabled Reset are applicable. This change adds no busy or invalid state.

<details><summary>Review-Tier: Single full read. Why: no risk box ticked; reviewer and approval not recorded in the source description</summary>

- [ ] T1 more than about 500 production lines, or adds a subsystem
- [ ] T2 authorization, credentials, persisted data or concurrency
- [ ] T3 can change a computed result without failing a test
- [ ] T4 changes what users' own files must follow (configuration grammar, schemas, authoring arguments)
- [ ] T5 touches a path the project names as always reviewed
- [ ] R1 renames and moves only

</details>
