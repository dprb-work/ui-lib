# Component inventory

Snapshot for [the final deduplication inventory](https://github.com/dprb-work/ui-lib/issues/225), observed December 28, 2026. Current source: `4ed4d3e87f0cdbbb54a2a72f021a33d75aebe18a`. This is an inventory, not approval to rename, merge, remove, or publish components.

## Layers and status

- **Primitive:** a focused control, renderer, or interaction boundary. A primitive can use Radix or another shared control internally.
- **Composed:** an assembly of controls for a reusable interaction or layout.
- **Content block:** the shared content frame, or a content renderer composed inside that frame.
- **Graph panel:** a plot assembled with a frame, legend, values, or controls. A standalone plot stays in the primitive layer.
- **Current:** exported by this snapshot's package entries. This does not claim that every consumer has upgraded.
- **Next:** retained design/comparison source, not a second published API. Parked proposals are identified separately.

Providers and hooks are listed explicitly rather than counted as extra visible controls. Story-local fixtures, prop/data types, and generated bundles are not separate UI components.

## Consumer evidence

The tables report direct source imports, not transitive rendering or runtime deployment. A component with no direct external import can still render through a parent such as `ChatMessageContent`. A dash means no direct import observed in the inspected sources, not proof of disuse or permission to remove it.

| Mark | Source snapshot | Evidence and limits |
| --- | --- | --- |
| C | CoEx `main`, `61c88346812c4fe3d60b60052a0bfde24bbd953a` | Product imports in `src/app`, `src/cordis`, `src/features`, `src/preferences`, and `src/interaction`. Manifest uses `vendor/dprb-work-ui-lib-0.2.4.tgz`; the version alone does not establish a ui-lib source revision. |
| C-e | Same CoEx snapshot | Stories, tests, and `sample-rich.tsx`, `sample-tools.tsx`, or `sample-workflow.tsx`; these are example references, not established product use. |
| O | Olaf `origin/release`, `1e92284dc03aacbc315bbf57b922d295b50c371a` | Product imports in `ui/src/NodeEditor.tsx`, `components/CallableParameterGrid.tsx`, `components/FunctionCardParts.tsx`, and `components/ui`. `ui/package.json` pins ui-lib `5157518e3f854252d78dff1cb9a3788763925de9`. The inspected `origin/main` predates the UI. |
| O-p | Same Olaf release snapshot | `ui/src/components/ParameterControlsPreview.tsx` and `components/ui/*.stories.tsx`; preview/story evidence is separate from product imports. |
| R | Reporter in Soul `main`, `43bf36d37c1e89a1a350c83907c7f20ce366159e` | `skills/render-html/src/{Charts,Content,InfoPopover,Navigation,Primitives,ReportDataTable,main}.tsx`. Its manifest and lockfile pin ui-lib `14e5eec2383d28920534c93bb3b71f7112e722f4`. |
| W | Workbench `main`, `bc078bdf2df10c1eb96688a9beb3b0dbe915c267` | Direct imports in `src/main.tsx`; manifest uses `vendor/dprb-work-ui-lib-0.2.0.tgz`. This is the inspected local snapshot, not a claim about latest remote state. |

OMP and Foreman had no direct package imports in the inspected source copies. This bounded survey is not an organization-wide absence history. The scheduled scan and admission/removal policy remain with [component admission](https://github.com/dprb-work/ui-lib/issues/154).

Consumer revisions expose older names too: CoEx imports `NativeSelect` and `CodeViewport`; Reporter imports `MatrixDataTable` and `PopoverArrow`. Those are not current exports here. Soul's root manifest also declares `file:.worktree/deps/ui-lib`, but that source path was absent in the inspected checkout; it is not evidence of another component consumer. Adoption and migration remain with [consumer propagation](https://github.com/dprb-work/ui-lib/issues/167).

## Current public components

### Base entry

All rows below are **Current**, exported by [`src/index.ts`](../src/index.ts). Provider rows have no independent visible surface.

| Component | Layer | Direct external consumers | Source |
| --- | --- | --- | --- |
| `Button` | Primitive | C, W | [Button](../src/components/Button.tsx) |
| `IconButton` | Primitive | C, O, W | [IconButton](../src/components/IconButton.tsx) |
| `CopyButton` | Composed | C, R | [Interactions](../src/components/Interactions.tsx) |
| `Checkbox` | Primitive | O-p | [BinaryControls](../src/components/BinaryControls.tsx) |
| `Switch` | Primitive | C, O, O-p | [BinaryControls](../src/components/BinaryControls.tsx) |
| `RadioGroup` | Primitive | — | [Radio](../src/components/Radio.tsx) |
| `SegmentedControl` | Primitive | — | [SegmentedControl](../src/components/SegmentedControl.tsx) |
| `Combobox` | Primitive | — | [Combobox](../src/components/Combobox.tsx) |
| `TextInput` | Primitive | C, O, O-p | [Inputs](../src/components/Inputs.tsx) |
| `TextareaInput` | Primitive | C | [Inputs](../src/components/Inputs.tsx) |
| `NumberInput` | Primitive | O, O-p | [Inputs](../src/components/Inputs.tsx) |
| `SelectInput` | Primitive | O-p | [Inputs](../src/components/Inputs.tsx) |
| `ColorPicker` | Primitive | C | [ColorPicker](../src/components/ColorPicker.tsx) |
| `ColorSelector` | Composed | — | [ColorSelector](../src/components/ColorSelector.tsx) |
| `Breadcrumbs` | Composed | C | [Breadcrumbs](../src/components/Breadcrumbs.tsx) |
| `Image` | Primitive | C | [Image](../src/components/Image.tsx) |
| `Badge` | Primitive | C | [Badge](../src/components/Badge.tsx) |
| `StatusMessage` | Primitive | — | [StatusMessage](../src/components/StatusMessage.tsx) |
| `StatusPanel` | Composed | — | [StatusPanel](../src/components/StatusPanel.tsx) |
| `Skeleton` | Primitive | — | [Skeleton](../src/components/Skeleton.tsx) |
| `SkeletonText` | Composed | — | [Skeleton](../src/components/Skeleton.tsx) |
| `SkeletonRegion` | Composed | — | [Skeleton](../src/components/Skeleton.tsx) |
| `Dialog` | Primitive | C, R | [Interactions](../src/components/Interactions.tsx) |
| `Tabs` | Primitive | C, R | [Interactions](../src/components/Interactions.tsx) |
| `Tooltip` | Primitive | C, R | [Interactions](../src/components/Interactions.tsx) |
| `TooltipProvider` | Primitive, provider | C, W | [Interactions](../src/components/Interactions.tsx) |
| `Popover` | Primitive, compound root | C, R, W | [Popover](../src/components/Popover.tsx) |
| `PopoverTrigger` | Primitive, compound part | C, R, W | [Popover](../src/components/Popover.tsx) |
| `PopoverContent` | Primitive, compound part | C, R, W | [Popover](../src/components/Popover.tsx) |
| `OverlayLayer` | Primitive, portal boundary | — | [OverlayLayer](../src/components/OverlayLayer.tsx) |
| `PortalProvider` | Primitive, provider | C, W | [OverlayLayer](../src/components/OverlayLayer.tsx) |
| `PaneLayout` | Composed | — | [PaneLayout](../src/components/PaneLayout.tsx) |
| `SignInLayout` | Composed | — | [SignInLayout](../src/components/SignInLayout.tsx) |
| `ThemeProvider` | Primitive, provider | C, R, W | [Theme](../src/components/Theme.tsx) |
| `ThemeSwitch` | Composed | C, R | [Theme](../src/components/Theme.tsx) |
| `ContentBlock` | Content block, shared frame | — | [ContentBlock](../src/components/ContentBlock.tsx) |

### Chat entry

All rows are **Current**, re-exported through [`src/chat.ts`](../src/chat.ts) from the [composer](../src/chat/composer.ts) and [content](../src/chat/content.ts) entries. Chat renderers can be consumed indirectly through the transcript; the consumer column still records only direct imports.

| Component | Layer | Direct external consumers | Source |
| --- | --- | --- | --- |
| `ComposerFrame` | Composed | C, W | [ComposerFrame](../src/chat/composer/ComposerFrame.tsx) |
| `ComposerInput` | Primitive | C, W | [ComposerInput](../src/chat/composer/ComposerInput.tsx) |
| `ComposerRecordingBar` | Composed | — | [ComposerRecordingBar](../src/chat/composer/ComposerRecordingBar.tsx) |
| `ComposerSubmitButton` | Composed | C, W | [ComposerSubmitButton](../src/chat/composer/ComposerSubmitButton.tsx) |
| `ModelControls` | Composed | C, W | [ModelControls](../src/chat/composer/ModelControls.tsx) |
| `ChatTranscript` | Composed | C, W | [ChatTranscript](../src/chat/composer/ChatTranscript.tsx) |
| `ChatMessageContent` | Composed | C, W | [ChatMessageContent](../src/chat/composer/ChatMessageContent.tsx) |
| `ChatPresentationProvider` | Primitive, provider | C, W | [ChatPresentation](../src/chat/content/ChatPresentation.tsx) |
| `AssistantMarkdown` | Composed renderer | C, C-e | [AssistantMarkdown](../src/chat/content/AssistantMarkdown.tsx) |
| `AttachmentViewer` | Content block | C, C-e | [AttachmentViewer](../src/chat/content/AttachmentViewer.tsx) |
| `ArtifactCard` | Content block | C-e | [ArtifactCard](../src/chat/content/ArtifactCard.tsx) |
| `ApprovalCard` | Content block | C-e | [ApprovalCard](../src/chat/content/ApprovalCard.tsx) |
| `ChatBlock` | Content block, chat frame | — | [ChatBlock](../src/chat/content/ChatBlock.tsx) |
| `ChartOutput` | Graph panel, chat renderer | C-e | [ChartOutput](../src/chat/content/ChartOutput.tsx) |
| `Citation` | Primitive | C-e | [Citation](../src/chat/content/Citation.tsx) |
| `CodeBlock` | Content block | C-e | [CodeBlock](../src/chat/content/CodeBlock.tsx) |
| `CodeText` | Primitive renderer | C | [CodeText](../src/chat/content/CodeText.tsx) |
| `DiffViewer` | Content block | C, C-e | [DiffViewer](../src/chat/content/DiffViewer.tsx) |
| `MathOutput` | Primitive renderer | C-e | [MathOutput](../src/chat/content/MathOutput.tsx) |
| `QuestionCard` | Content block | C-e | [QuestionCard](../src/chat/content/QuestionCard.tsx) |
| `RawRequest` | Content block | C | [RawRequest](../src/chat/content/RawRequest.tsx) |
| `TerminalOutput` | Content block | C, C-e | [TerminalOutput](../src/chat/content/TerminalOutput.tsx) |
| `ToolOperation` | Content block | C, W | [ToolOperation](../src/chat/content/ToolOperation.tsx) |
| `ActivityStatus` | Primitive | C | [ActivityStatus](../src/chat/content/ActivityStatus.tsx) |

### Table and charts entries

These are **Current** optional entries, not base-entry exports. The [README](../README.md#components) owns peer installation and composition guidance.

| Component | Layer | Direct external consumers | Source |
| --- | --- | --- | --- |
| `DataTable` | Content block, table composition | —; R imports the older `MatrixDataTable` | [data-table entry](../src/data-table.tsx) |
| `CartesianChart` | Primitive plot | R | [charts entry](../src/charts.tsx) |
| `DistributionChart` | Primitive plot selector | R | [charts entry](../src/charts.tsx) |
| `MultiSeriesLinePlot` | Primitive plot with legend | — | [charts entry](../src/charts.tsx) |
| `StackedBarPlot` | Primitive plot with legend | — | [charts entry](../src/charts.tsx) |
| `MultiSeriesLineChart` | Graph panel | — | [charts entry](../src/charts.tsx) |
| `StackedBarChart` | Graph panel | — | [charts entry](../src/charts.tsx) |

`MultiSeriesLineChart` and `StackedBarChart` add `ContentBlock`, graph/values switching, copy, and optional preset time ranges to their plots. `CartesianChart` and `DistributionChart` do not supply that panel. `ChartOutput` is a separate SVG-based chat path, not an alias for the Chart.js series panels.

### Nonvisual public support

| API | Status | Owner and observed consumers |
| --- | --- | --- |
| `useTheme` | Current | [Theme context](../src/components/theme-context.ts); C. |
| `useSkeletonDelay` | Current | [Skeleton delay](../src/components/skeleton-delay.ts); used inside `SkeletonRegion`, no direct external import observed. |
| `languageForPath` | Current | [Code language](../src/chat/content/code-language.ts); C in `src/features/chat/tool-presentation.ts`. |
| `nodeText` | Current | [HAST text](../src/chat/content/hast.ts); C in `src/features/files/FilePreview.tsx`. |
| `safeHref` | Current | [Chat links](../src/chat/content/chat-links.ts); C in `src/features/chat/SubagentList.tsx`. |

## Internal composition boundaries

These source exports and local renderers are not additional package entry points.

| Boundary | Layer | Current consumers and distinction |
| --- | --- | --- |
| `CaptionBar`, `ExpandedBody` in [ContentBlock](../src/components/ContentBlock.tsx) | Content block internals | Caption and expanded content belong to the same public `ContentBlock`. |
| `ZoomControls`, `ZoomViewport` in [ContentZoom](../src/components/ContentZoom.tsx) | Primitive interaction/rendering | Internal zoom pieces used by `ContentBlock`, not an independently published content frame. |
| [TableBlock](../src/components/TableBlock.tsx) | Content block adapter | The public `DataTable` entry delegates to it; Markdown tables also use it. It adds table framing to the shared table implementation. |
| `useDataTable`, `Boundary`, `SearchField` in [DataTable](../src/components/DataTable.tsx) and [DataTableParts](../src/components/DataTableParts.tsx) | Behavior and primitive renderers | Shared by the table, chart values, and chat chart values; not parallel public tables. |
| `HistogramChart`, `DensityChart`, `BoxPlot`, `ViolinPlot` in [charts](../src/charts.tsx) | Primitive plots | `DistributionChart` selects these implementations. |
| Private `SeriesPlot`, `SeriesChart` in [charts](../src/charts.tsx) | Plot and graph panel | Current line/stacked-bar exports select the kind internally. These private names are not the proposed public unified API. |
| `ChartReadoutLayer` in [charts](../src/charts.tsx) | Primitive renderer | Shared chart data readout; distinct anchoring from trigger tooltips. |
| `ReasoningStepper`, `TranscriptEntry` in [composer sources](../src/chat/composer/) | Composed internals | Used by model controls/transcript, not re-exported by the chat entry. |
| [TraceRow](../src/chat/content/TraceRow.tsx) | Primitive renderer | Shared light text/disclosure row for secondary chat content, not a second content-block frame. |
| `NewTabHint` in [Link](../src/components/Link.tsx) | Primitive accessibility renderer | Shared new-tab announcement, not a current public `Link` component. |
| `useChatPresentation`, `useMath` in [chat content](../src/chat/content/) | Nonvisual behavior | Context and lazy math support, not more visible components. |

## Retained Next and parked candidates

The effective design snapshot is branch `design/live-185-integrated`, revision `a0cd873c6aa66b7cb1a993979776e137d5a6163f`, with a clean worktree when inspected. Paths in the following tables belong to that snapshot, not the current source linked above. `BaseCompare.stories.tsx` is titled **Foundations / Base components current vs next**. Imports there demonstrate comparisons, not external product adoption.

The shipped groups of the design reset are already Current: base controls in pull request 242, composer/table changes in 248, table/accent follow-ups in 263, and content-block/transcript changes in 283. A retained `.next` file is therefore not evidence that the corresponding current component still needs its whole comparison implementation copied over.

### Control and content comparison implementations

All paths here are relative to the design snapshot's `src/`. Each row is **Next comparison source**, with no external consumer established. Supporting local renderers are included in parentheses.

| Candidate components | Layer | Source and observed consumer |
| --- | --- | --- |
| `Button` (`ButtonControl`), `IconButton`, `CopyButton` | Primitive actions | `components/{Button,IconButton,CopyButton}.next.tsx`; base comparison and candidate content/composer examples. |
| `Checkbox`, `Switch`, `RadioGroup`, `SegmentedControl` (`SelectionIndicator`) | Primitive choices | `components/{BinaryControls,Radio,SegmentedControl}.next.tsx`; base comparison and record choices. |
| `TextInput`, `TextareaInput`, `NumberInput`, `SelectInput` (`InputError`) | Primitive fields | `components/Inputs.next.tsx`; base comparison. |
| `ColorPicker`, `ColorSelector` | Primitive picker; composed slots | `components/{ColorPicker,ColorSelector}.next.tsx`; base comparison. The continuous-picker revival is a separate parked proposal below. |
| `Badge`, `StatusMessage`, `StatusPanel` | Primitive badge/feedback; composed panel | `components/{Badge,StatusMessage,StatusPanel}.next.tsx`; base comparison. |
| `Tabs`, `TooltipProvider`, `Tooltip`, `Dialog`, another `CopyButton` declaration | Primitive interactions/provider; composed copy action | `components/Interactions.next.tsx`; base comparison imports its copy action from `CopyButton.next.tsx` instead. |
| `Popover`, `PopoverTrigger`, `PopoverContent` | Primitive compound parts | `components/Popover.next.tsx`; base comparison. |
| `Link` (`NewTabHint`) | Primitive renderer | `components/Link.next.tsx`; base comparison's links, downloads, citations, and breadcrumbs. |
| `Card`, `ActionRecord`, `DecisionRecord` (`RecordContent`) | Composed surface and records | `components/{Card,ActionRecord,DecisionRecord,RecordContent}.next.tsx`; base comparison places records inside cards. |
| `ChatMessageContent` (`EventRow`, `AssistantActions`) | Composed chat renderer | `chat/composer/ChatMessageContent.next.tsx`; base comparison transcript. |
| `ActivityAction` (`StateDot`) | Composed activity controls | `chat/content/ActivityAction.next.tsx`; candidate tool-operation harness. |
| `ArtifactCard` (`LinkControl`), `AttachmentViewer`, `ToolOperation` | Content blocks | `chat/content/{ArtifactCard,AttachmentViewer,ToolOperation}.next.tsx`; base comparison and transcript examples. |

### Graph comparison implementations

These are **Next comparison source**, consumed by `BaseCompare.stories.tsx`, `src/components/GraphsNext*.stories.tsx`, or both, not current package graph exports. Source paths are relative to the same design snapshot's `src/`.

| Candidate components | Layer | Source |
| --- | --- | --- |
| `CartesianChart`, `HistogramChart`, `DensityChart`, `MultiSeriesLinePlot`, `StackedBarPlot` | Primitive plots | `charts.next.tsx` |
| `MultiSeriesLineChart`, `StackedBarChart` | Graph panels | `charts.next.tsx` |
| `ChartTooltipLayer`, `ChartLegend`, `ChartEmpty`, `PlotFrame` | Graph support renderers | `charts.next.tsx` |
| `BoxChart`, `ViolinChart`, `DistributionChart` | Distribution plots/composition | `charts.next.boxviolin.tsx` |
| `BurndownChart` | Graph panel | `charts.next.burndown.tsx` |
| `CumulativeChart` | Distribution graph | `charts.next.ecdf.tsx` |
| `GanttChart` | Timeline graph | `charts.next.gantt.tsx` |
| `CalendarHeatmap`, `MatrixHeatmap` | Graph panels | `charts.next.heatmap.tsx` |
| `ScatterChart` | Graph panel | `charts.next.scatter.tsx` |
| `Sparkline` | Primitive compact plot | `charts.next.sparkline.tsx` |

### Other retained source and proposals

| Component or boundary | Layer | Status and consumers |
| --- | --- | --- |
| `Calendar` | Primitive date selection | Source and dedicated stories at `src/components/Calendar.tsx` in the design snapshot; used by `TimeRangePicker`, not re-exported there. The current public API test records the old Calendar export as removed. |
| `TimeRangePicker` | Composed date/time range | Design snapshot source and dedicated stories at `src/components/TimeRangePicker.tsx`; dashboard stories compose it with a candidate series graph. Not a current export. |
| `Carousel`, `CarouselImage` | Composed sequence/presentation | Design snapshot source and dedicated stories at `src/components/Carousel.tsx`; unexported and [parked until needed](https://github.com/dprb-work/ui-lib/issues/218). |
| `SeriesChart`, `SeriesPlot` unified public API | Graph panel and primitive plot | Separate candidate branch `refactor/unified-series-93`; [chart consolidation](https://github.com/dprb-work/ui-lib/issues/93) owns it. Not the current private helpers or shipped wrappers. |
| `useExpandingPane` | Nonvisual content-block motion | Separate clean candidate `feat/ui185-content-block-pane` at `1e080395d38b514fe074ec705bea27d016ec8a05`, `src/components/expanding-pane.ts`, used by its `ContentBlock`. No public `ContentBlockPane` component exists in that candidate. |
| `ContentBlockPane` padded content | Content block composition | [Spacing proposal](https://github.com/dprb-work/ui-lib/issues/237), not an implemented/exported component at this snapshot. `ContentBlockPane.stories.tsx` tests the existing block's morph; its filename is not a public API. Neither this proposal nor the motion hook is `PaneLayout`. |
| Continuous `ColorPicker` and range `Slider` | Primitive inputs | [Parked revival](https://github.com/dprb-work/ui-lib/issues/236). The prior continuous picker is historical source; no Slider implementation was found in the current or effective design snapshot. [Time-series navigator](https://github.com/dprb-work/ui-lib/issues/210) is also conditional, not built. |

`NativeSelect` and `ReasoningSlider` are retired names, not retained current alternatives. The model control uses the internal `ReasoningStepper`. The [public API test](../src/public-api.test.tsx) and [input migration guidance](../README.md#input-select-and-tab-defaults) distinguish removed exports from current controls.

## Overlaps for the final deduplication review

These are observed relationships and existing work owners, not new implementation scope.

1. **Current versus retained Next copies:** the base/composer/content comparison files overlap already-shipped design-reset groups. Remaining deltas need comparison against Current, not wholesale replacement. [Naming](https://github.com/dprb-work/ui-lib/issues/224) owns public spellings; [Storybook restructuring](https://github.com/dprb-work/ui-lib/issues/77) owns catalog organization.
2. **Content framing:** `ContentBlock` is the shared frame; `ChatBlock` adapts it to chat density and links. `TableBlock` and the public `DataTable` entry adapt the same frame and table behavior. The [chat-content merge](https://github.com/dprb-work/ui-lib/issues/92) owns removal of `ChatBlock`, `TerminalOutput`, and the `nodeText` overlap. Composition alone is not a duplicate implementation.
3. **Graph plots versus graph panels:** bare plots remain useful without a table or caption. The current series wrappers, `CartesianChart`, and SVG `ChartOutput` overlap at chart rendering; [unified series charts](https://github.com/dprb-work/ui-lib/issues/93) already owns their consolidation. The Next specialty graphs are retained candidates, not additional shipped panels to delete.
4. **Color picking and selection:** Current `ColorSelector` already composes `ColorPicker`, `Popover`, and `Tooltip`. The old [merge card](https://github.com/dprb-work/ui-lib/issues/91) names `NativeSelect` as the survivor, whereas Current retired it in favor of `SelectInput`. That historical direction needs reconciliation before applying the old cut list; [continuous color/Slider revival](https://github.com/dprb-work/ui-lib/issues/236) is separate.
5. **Code and operations:** `CodeText` is the bare code renderer; `CodeBlock` supplies the frame. `TerminalOutput` and `ToolOperation` share operation presentation, tracked by [chat-content consolidation](https://github.com/dprb-work/ui-lib/issues/92). `ApprovalCard` versus `QuestionCard` remains with [grouped questions](https://github.com/dprb-work/ui-lib/issues/80).
6. **Tooltips:** Current trigger `Tooltip` and chart `ChartReadoutLayer` share treatment but have different anchoring and timing. The retained Next `ChartTooltipLayer` is comparison source, not a second current public tooltip. Current convergence is documented in the [README](../README.md#use).
7. **Extraction versus new surface:** internal `ContentZoom`, candidate `useExpandingPane`, proposed padded `ContentBlockPane`, and current `PaneLayout` have different responsibilities. A pane-like filename does not establish that they duplicate one another.
8. **Records and Markdown:** candidate `ActionRecord`, `DecisionRecord`, and `RecordContent` overlap future shared record rendering, owned by [shared content renderers](https://github.com/dprb-work/ui-lib/issues/174) and the [Markdown/catalog cutover](https://github.com/dprb-work/ui-lib/issues/175). The current package has no `./catalog` entry; its separate [catalog change](https://github.com/dprb-work/ui-lib/issues/173) is not part of this inventory's Current API.
9. **Consumers on old APIs:** imported retired names and pinned packages are migration evidence, not reasons to restore aliases here. [Consumer adoption](https://github.com/dprb-work/ui-lib/issues/214) owns downstream work; this inventory changes no consumer code or package pin.
