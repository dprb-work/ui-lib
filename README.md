# ui-lib

Shared React and Tailwind CSS components for dprb-work products.

The library contains reusable controls, feedback and chat presentation. Product navigation, session lifecycle, service connections, model policy and screenshot capture remain in consuming applications. [CONTEXT.md](CONTEXT.md) defines the visual language used here.

## Components

The base entry point contains controls and interaction primitives:

- `Button`, `IconButton`, `CopyButton`
- `Checkbox`, `Switch`, `SegmentedControl`
- `TextInput`, `TextareaInput`, `NumberInput`, `SelectInput`, `NativeSelect`, `ColorPicker`, `ColorSelector`
- `Image`, `Breadcrumbs`
- `Badge`, `StatusPanel`, `StatusMessage`, `ContentBlock`
- `Dialog`, `Tabs`, `Tooltip`, `TooltipProvider`, `PortalProvider`
- `Popover`, `PopoverTrigger`, `PopoverContent`

Heavy components use separate entry points so consumers do not install or bundle
their dependencies unless they import those components:

| Entry point | Components | Required peer |
| --- | --- | --- |
| `@dprb-work/ui-lib/data-table` | `MatrixDataTable` | `@tanstack/react-table` |
| `@dprb-work/ui-lib/charts` | `CartesianChart`, `DistributionChart`, `MultiSeriesLineChart`, `MultiSeriesLinePlot`, `StackedBarChart`, `StackedBarPlot` | `chart.js` |
| `@dprb-work/ui-lib/chat` | Composer, transcript, model controls, Markdown, code, diff and tool renderers | See chat dependencies below |
| `@dprb-work/ui-lib/catalog` | Markdown directive mapping and live props schemas | `mdast-util-directive` for TypeScript |

## Markdown directive catalog

Install the directive types and Markdown parser plugins for the adapter:

```bash
corepack pnpm add mdast-util-directive remark-directive remark-gfm
```

Import `normalizeMdc`, `propsFromDirective` and `schemas` from
`@dprb-work/ui-lib/catalog` in Node or the browser. This entry loads no React
or CSS. Normalize the Markdown before parsing it with `remark-directive` and
`remark-gfm`. Pass each top-level directive and that same normalized string to
`propsFromDirective(node, source)` so tab bodies retain their Markdown.
`CatalogError` gives the reason and path for a rejected directive.

Only Markdown converts strings: `::metric[Latency]{value="2.4" as-of="2026-01-01"}`
maps to `{ label: "Latency", value: 2.4, asOf: "2026-01-01" }`. For live data,
use `schemas.metric.parse(value)` or the corresponding `chart`, `tabs` or `tab`
schema. `MetricProps`, `ChartProps`, `TabsProps` and `TabProps` come from these
schemas. The catalog leaves source IDs for the document owner to resolve.

A chart takes `id`, `title`, `x`, `y`, `source` and one Markdown table. Bar
and distribution charts use two columns and produce `records`. Line and
stacked-bar charts produce `labels` and ordered `series`; blank cells, `-`
and `—` become `null`. `time` names an ISO date or zoned date-time column
to convert to epoch milliseconds. `tabs` takes one or more labeled `tab`
containers. This catalog does not change the chat renderer.

Import `@dprb-work/ui-lib/catalog/schema.json` for the generated structural
schemas under `$defs`. Use Zod for cross-field rules such as series lengths
and bounds. Run `corepack pnpm run generate:catalog` after schema changes;
`verify:fast` checks for drift.

## Use

Install `@dprb-work/ui-lib` from your configured package source:

```bash
corepack pnpm add @dprb-work/ui-lib react react-dom
```

Import its stylesheet once, before product styles, at the application entry point:

```tsx
import "@dprb-work/ui-lib/styles.css";

import { Button, Checkbox } from "@dprb-work/ui-lib";
import "./product.css";
```

If your application builds Tailwind v4 utilities, reference the authored theme
from its CSS entry point:

```css
@import "tailwindcss";
@reference "@dprb-work/ui-lib/theme.css";
```

Keep the runtime `styles.css` import above. `@reference` supplies the token and
variant metadata without emitting another copy of the theme or Preflight.
Use complete utility names such as `bg-ui-surface`, `stroke-ui-series-3`
and `text-ui-accent`; no local role mapping is needed.

Install the matching peer before importing an optional entry point:

```bash
corepack pnpm add @tanstack/react-table
corepack pnpm add chart.js
```

Wrap the application once to apply and persist the canonical three-way theme:

```tsx
import { ThemeProvider, ThemeSwitch } from "@dprb-work/ui-lib";

createRoot(root).render(
  <ThemeProvider storageKey="my-product-theme">
    <App />
  </ThemeProvider>,
);

function Settings() {
  return <ThemeSwitch />;
}
```

Wrap the application with `TooltipProvider` when a product needs one tooltip
delay, placement, or visual treatment. The default delay is 500 ms, including
tooltips used without a provider. Tooltips fade in and out over 80 ms; that fade
is disabled when reduced motion is requested. When a `Dialog` closes and returns
focus to its trigger, the trigger's tooltip stays closed; hover, keyboard and
other focus moves still open it. `Tooltip` keeps its `label` API and
returns its child unchanged when `label` is omitted or `false`. Shared controls
accept `tooltip?: ReactNode | false`; `IconButton` and `CopyButton` use their
accessible label by default, while `false` opts out. Do not pass native `title`
to these controls.

```tsx
<TooltipProvider delayDuration={500} side="bottom" className="bg-ui-tooltip text-ui-tooltip-foreground">
  <App />
</TooltipProvider>
```

Tooltips are arrowless by default. Set `arrowClassName` on `Tooltip` to render
and style an optional arrow through a consumer-owned class.

`Image` requires `alt`. It uses a nonempty `alt` as its default tooltip, retains
that alt text for accessibility, and leaves decorative `alt=""` images
unwrapped. Pass `tooltip={false}` to opt out, or a React node to override the
fallback.

`Breadcrumbs` renders an accessible navigation list. Give it `"aria-label"` and
ordered `{ key, label, href?, onClick?, current? }` items. The final item defaults
to the noninteractive current page. Set `current: false` when the trail ends at
an ancestor that must remain navigable rather than the current page.

Tooltip owners are `TooltipProvider`, `Tooltip`, `IconButton`, `CopyButton`,
`Button`, `Checkbox`, `Switch`, `TextInput`, `TextareaInput`, `NumberInput`,
`SelectInput`, `NativeSelect`, and `Image`. When a shared interactive component
gains contextual help, add its `tooltip?: ReactNode | false` prop and compose
the canonical `Tooltip`; never add a native `title` or a second tooltip
renderer. Chart tooltips remain chart-owned because Chart.js positions them
against canvas data coordinates. They use the shared tooltip appearance tokens
but do not inherit `TooltipProvider` defaults.

`ThemeProvider` resolves `system` against `prefers-color-scheme` with `"dark"`
as the fallback when no system preference is available, applies the resolved
`data-theme` and selected `data-theme-mode` to the document root, sets
`color-scheme`, and owns persistence. Product code must not duplicate that
lifecycle. Storybook follows the same system preference with a dark fallback
while keeping explicit toolbar theme selections persisted across stories.

Use `Popover` compound parts for non-modal disclosed content. The trigger owns
its visible or ARIA label, and `PopoverContent` requires `aria-label` or
`aria-labelledby`. Use a menu component instead when choices require menu roles
and menu keyboard behavior.

`Dialog` exposes `onOpenAutoFocus` and `onCloseAutoFocus` with Radix's cancelable
focus events, including when composed as an unstyled sheet or drawer. To return
focus somewhere other than the trigger, call `event.preventDefault()` in
`onCloseAutoFocus` and focus the target. Without cancellation, Dialog returns
focus to its trigger without opening the trigger's tooltip.

`MatrixDataTable` keeps both its static matrix and opt-in interactive modes.
Consumers own domain formatting, captions, chart pairing, and surrounding
workflow.

The stylesheet ships Tailwind Preflight, the current light and dark palette, and
component utilities. Green is the accent and current success family. Warning
uses Amber, info uses Blue, and danger is an independent red used only for
status, not one of the ten palette families.
Pair every status with an icon and words; color alone does not communicate
status. Links use the readable Green link role and stay underlined. Danger
buttons are outlined at rest: danger border and text, no fill. Hover and held
press fill them with solid danger and switch the text to on-danger. Reserve a
button that is solid at rest for the confirming step; consumers can apply the
complete treatment through `className`:

```tsx
<Button
  variant="danger"
  className="bg-ui-danger text-ui-on-danger hover:bg-ui-danger-hover active:bg-[color-mix(in_srgb,var(--color-ui-danger-hover)_88%,black)] focus-visible:shadow-[inset_0_0_0_2px_var(--color-ui-on-danger)]"
>
  Confirm deletion
</Button>
```

The inside focus edge uses the filled button's on-danger color; the held-press
fill stays dark enough for its label. Do not copy only the resting fill.
The adopted anti-crowding rule is in [CONTEXT.md](CONTEXT.md#palette-roles):
allow at most one primary action per view region, show success with an icon and
words, and keep unrelated elements neutral. The ten-family selection and values
are final for this release: Pearl replaces Slate.
Add `.dark` to an ancestor or set `data-theme="dark"` on one.
Shared color roles use Tailwind's canonical `--color-ui-*` namespace:
`--color-ui-background`, `--color-ui-foreground`, `--color-ui-surface`,
`--color-ui-surface-foreground`, `--color-ui-muted`, `--color-ui-muted-foreground`,
`--color-ui-border`, `--color-ui-tooltip`, `--color-ui-tooltip-foreground`,
`--color-ui-accent`, `--color-ui-accent-hover`, `--color-ui-on-accent`,
`--color-ui-accent-link`, `--color-ui-success`,
`--color-ui-danger`, `--color-ui-danger-hover`, and `--color-ui-on-danger`.
Each status has `--color-ui-<status>-ink` and `--color-ui-<status>-fill`
for readable text and its tinted background. `--color-ui-success` remains
the readable success text color. `text-ui-danger` uses danger ink, not the solid
confirming fill. `text-ui-accent` uses the readable link role; action fills use
`--color-ui-accent`.

**CSS-variable migration:** the old role, palette, series and icon-gap names
are removed. Existing utility names do not change.

| Previous property | Canonical property |
| --- | --- |
| `--ui-<role>` | `--color-ui-<role>` |
| `--ui-palette-<family>-<stop>` | `--color-ui-palette-<family>-<stop>` |
| `--ui-series-<slot>` | `--color-ui-series-<slot>` |
| `--ui-icon-text-gap` | `--spacing-ui-icon-text` |

Migrate plain CSS, JavaScript readers and root overrides together. Remove copied
theme mappings that point to the retired properties, including the two readable
`--text-color-ui-accent` and `--text-color-ui-danger` mappings.
The `--ui-chart-*` runtime properties are retained; they are not color-role aliases
for generating utilities.

For a stated [appearance exception](#styling-and-composition), set canonical role
overrides in product CSS loaded after the library, at the application root or on
a local container. Utilities and plain CSS read the same properties.
Use `var(--color-ui-surface)` in plain CSS, not a separate token copy.

Override accent fill, hover, on-accent and link together and verify their contrast.
CSS variable references resolve where they are declared: replace palette stops
at the root, where shared roles reference them. On a local container, override the
role itself, or redeclare its relationship there. Dark theme values are scoped
to `.dark` or `[data-theme="dark"]`; override that scope's canonical roles when
customizing dark colors. Portalled content follows its portal container's scope.

Chart colors use `--ui-chart-accent`, `--ui-chart-muted` and
`--ui-chart-foreground` from the document root. Their defaults reference the
canonical accent, muted-foreground and foreground roles; the grid reads
`--color-ui-border`. `ChartPalette.surface` and `--ui-chart-surface` remain
accepted palette inputs, but chart point markers use the series color rather
than the surface color.
Keep chart palette overrides as named root properties passed through `palette`;
saved per-slot colors remain consumer-owned. This migration does not add
scoped chart theme resolution or change saved values.

To map external colors, run `node scripts/syntax-palettes.ts` in ui-lib for the
Default, Cool and Warm CSS, or call `mapPalette({ label: "#8f6732" })` from
`scripts/map-palette.ts` with your own role names and six-digit hex colors.
Pass `{ background: "#f8fafc", minimum: 4.5 }` as the second argument to
exclude low-contrast stops before matching. The mapper minimizes total OKLab
distance across distinct UI palette stops and fails if too few qualify.
Review `distances` by role and use only `tokens` in the app. For an existing
mapping, `checkMapping(tokens)` rejects raw colors, unknown stops and reuse.

Only palette stops used by roles ship: `650` for all ten families; `700` for
Blue, Amber, Violet, Rose, Magenta, Pearl and Copper in dark; `600` and `750`
for Green, Amber and Blue; and `50` and `950` for Green, Amber and Blue.
`--color-ui-series-1..10` follow this order: Blue, Amber, Green, Violet, Rose, Olive,
Cyan, Magenta, Copper and Pearl. Utilities include `bg-ui-series-1` and `stroke-ui-series-1`.
`MultiSeriesLineChart` uses `--color-ui-series-1..10` in order (wrapping modulo 10),
with a neutral-text legend. Connected lines have no resting point markers;
hovering an x position reveals its points without requiring a hit on a point.
Isolated values always show a dot, including single-value ranges and values
separated from their neighbors by null gaps.
It composes `ContentBlock`: the footer contains chart/data, copy, and expand actions.
`MultiSeriesLinePlot` provides the legend and canvas without a container or controls.
`StackedBarChart` and `StackedBarPlot` stack series per label and place the legend below the plot.
Both chart compositions expose exact values on hover and through the footer's data action.
Pass `timestamps` (epoch milliseconds, one per label) to enable a footer range menu:
`1M` (30 days), `1W` (7 days), `1D` (24 hours), then `All` when the data reaches further back.
The graph and table share the selected range, anchored at the latest timestamp rather than the wall clock.
`defaultTimeRange` picks the initial preset (default: the widest). Range and view state survive expansion.
`view`, `defaultView`, and `onViewChange` retain their controlled/uncontrolled behavior.
The former tab presentation props (`tabsAriaLabel`, `tabsClassName`, `tabListClassName`,
`tabTriggerClassName`, `tabPanelClassName`) are removed with the top tabs.
Custom ranges and pagination are out of scope.

Chat `ChartOutput` line charts follow the same resting and hover behavior.
Set `markers={true}` to show all their points. In an `AssistantMarkdown` chart
directive, use `markers="true"` (or a bare `markers` attribute) to opt in;
omit it or use `markers="false"` for the default:

```markdown
::chart{title="Latency" type="line" unit="ms" points='[{"label":"Mon","value":42},{"label":"Tue","value":18}]' markers="true"}
```

The marker setting does not change bar charts or the exact values table.
Use `StatusMessage` for icon-plus-text status feedback. `StatusPanel` owns the gap between its
optional icon and title, and input error messages own their decorative error
icon. These components use the shared `--spacing-ui-icon-text` theme token through
`gap-ui-icon-text`; callers provide content and do not add a second gap or a literal space.

`Badge` preserves caller-supplied letter case and uses untracked 12px text by
default. Its tone colors, status words and component-owned icon gap are unchanged.

`StatusPanel` has no `eyebrow` prop. Move useful operation or scope context into
`title` or `description`; the component retains its icon, status tone and recovery
actions, without a static elevation shadow. For example, replace an
`eyebrow="Analysis failed"` plus a generic title with
`title="Analysis failed: the base revision is unavailable"`. Do not pass the
removed prop or add a replacement preheading.

### Styling and composition

Use the existing UI component before writing replacement markup. Find controls
in the [component list](#components), then inspect their stories in `src/components`
or `src/chat`. Run the [Storybook catalog](#develop) to compare behavior and states.
Compose controls and hooks around product content rather than copying their markup
or adding a parallel primitive for a different visual treatment.

ui-lib owns appearance for every consumer, including Reporter, CoEx and Olaf:
focus, press feedback (`:active`), selected states, hover, disabled states and
cursors. Use the shared treatment rather than recreating it in product CSS.
When a consumer must override appearance, put a comment above the override's
block stating what changes, why ui-lib cannot carry it, and which ui-lib card
would remove the exception.

When a button belongs to an input (search, composer send or filter action),
match its height exactly to the input, using the smaller of the two sizes.
Keep this sizing in the shared controls rather than independent consumer values.
Composer recording actions use the same size as the normal Send button.

Keep page titles. Do not add explanatory subheadings under them, status or hint
text beside buttons, or option descriptions unless the option is ambiguous
without one. Let the label say it and the control show its state. Keep task
content, errors that say what failed, and one-line empty states.

Prefer Tailwind utilities for readable point-of-use layout, spacing, sizing and
typography. Use semantic roles such as `bg-ui-surface`, `text-ui-foreground` and
`border-ui-border`; do not substitute a hex value or a palette class such as
`bg-slate-100` for a role. Raw palette values belong to palette definitions or
explicit data-color contracts, not application emphasis or status.

Use plain CSS for shared token definitions, pseudo-elements, complex selectors,
structural geometry, keyframes and motion, or when one cohesive rule is clearer
than utilities. Do not express the same declarations in both places. Keep
utility names complete and statically detectable rather than assembling fragments.

`src/styles.css` imports `src/theme.css`, the authored theme published as
`@dprb-work/ui-lib/theme.css`. The runtime stylesheet uses CSS-first Tailwind v4
through `@tailwindcss/vite` (the lockfile resolves both to 4.3.3), with no
JavaScript theme config.
`@theme static` owns the `--color-ui-*` role values, used
`--color-ui-palette-*` stops, `--color-ui-series-1..10`, icon-text spacing and
font stacks. Static emission keeps colors available to CSS and canvas readers
even when a utility is not used. Dark selectors override those same properties.
Readable accent and danger text specializations and derived interaction fills use
`@theme inline`; they resolve canonical roles at the control so scoped overrides
work. Hover and press fills mix the existing accent with the control's base;
they do not introduce another authored palette or focus color. Filled accent
and outlined danger controls have their own derived press fills to preserve
their foreground contrast. An outlined danger button fills with solid
`danger-hover` on hover; its press fill moves that red toward the foreground,
away from the background in both themes.
The theme imports `src/palette.css` for the existing raw `--color-*` ramps;
both authored files ship with the package. Products reference the public theme
entry instead of copying either source.

The consuming component owns layout. Pass `className` at the usage site for
layout and documented composition; conflict-aware Tailwind merging replaces
component defaults without `!important`. Appearance overrides still require the
stated exception above.

Use parent layout gaps for space between sibling components. Internal content
padding belongs to the component; page gutters and safe areas belong to the
consumer's container. A component must not add external top/bottom spacing to
separate itself from its neighbors.

Keep navigation, domain models, workflow policy and dense technical grids in the
product. Local density must not shrink the library's phone-facing defaults.
Root semantic-variable overrides and point-of-use classes follow the same
appearance-ownership rule. Preserve accessible names, keyboard behavior, focus,
state semantics and theme contrast. Data-series colors remain distinct from
action emphasis, even when their hues overlap.

Shared controls own hover, held-press and keyboard-focus presentation. Fields
use a 2px underline and faint tint; ordinary buttons use a 2px inside edge,
and unfilled icon-only buttons use a tinted plate. Disabled controls fade.
`Button` renders a spinner for `aria-busy={true}` or `aria-busy="true"` without
implicitly disabling or fading the action; pass `disabled` separately when
invocation is unavailable. Use `IconButton` for icon-only actions; `Button`
accepts only `size="small"` or `size="default"`. `IconButton` keeps its content
mounted in an internal wrapper while busy. Consumer CSS must not assume the
action SVG is a direct button child.

Use `aria-pressed` for a secondary toggle. When on, it shows accent text on
the surface color. When off, it has a muted background and only the text
changes on hover. To make the choice clear without color, compose a check
with the label and hide it with `visibility: hidden` when off. This reserves
its space so the button stays the same width. See **Foundations / States**.

Fields (`TextInput`, `NumberInput`, `TextareaInput`, `NativeSelect` and the
`SelectInput` trigger) use 0.875rem text that sits close to the underline and
starts 8px from the field's left edge (4px in compact density), a 28px
single-line height and rounded top corners at rest and in focus. An
invalid field colors only its underline; its background and text keep the valid
field's paint. Pass `error` to show an explanation, or only `aria-invalid`
(`invalid` on `SelectInput`) when the application shows no message.

Open option lists (`SelectInput`, and `NativeSelect` where the browser supports
`appearance: base-select`) inset their options by 4px and round them. The
option under the pointer or keyboard takes a neutral highlight, not the accent;
keyboard focus adds a thin neutral inside edge.

In forced-colors mode, `Switch` uses a system-color thumb while its track and
focus remain system-adjusted. `ColorSelector` preserves authored data-color
paint and the contrasting inside focus edge only on each swatch; the picker
still follows forced colors.

Compose wrapped text with `CopyButton` when a value needs a copy action.

See [textarea auto-sizing](docs/research/textarea-auto-sizing.md) for a
comparison of growth techniques.

`TextareaInput` accepts native textarea props, including `ref`, and shares the
input appearance and accessible error contract. It grows with content where
the browser supports `field-sizing`; `rows` supplies the native fallback.
Consumers control maximum height and submission behavior. Manual resizing is
disabled by default; content-driven growth is unchanged.

`NativeSelect` styles a native HTML select with a decorative chevron. Use native
`option` children and select props, including `ref`, `name`, `value`,
`defaultValue`, and `onChange`. The browser owns its picker, keyboard interaction,
and form submission; in Chromium the open picker takes the shared option-list
styling through `appearance: base-select`, and other browsers show their own.
`density` accepts `standard` or `compact`; standard density
matches the 28px field height and uses 0.875rem selected text near the underline.
`className` styles the select, and `wrapperClassName` controls its surrounding
layout. Consumers own labels, options, and selection policy. Use `SelectInput`
instead when the existing Radix-backed picker and its `onValueChange` API is needed.

`ContentBlock` is the container for charts, images, diagrams, tables, code, logs,
and embedded pages. It draws a rounded box with the content viewport on top and
a caption bar at the bottom: the content-type `icon`, the optional `title`, and
`metadata` on the left, the content controls, actions and Expand/Close on the right.
`label` names the region and the expanded dialog. The container renders fixed
`actions` as icon buttons with tooltips (`kind: "button"` with `icon`, `onSelect`,
optional `pressed` and `disabled`, or `kind: "copy"` with `text`).
Use optional `controls` for content-specific footer UI before those actions.
Pass a node for identical controls in both presentations, or `(mode: "inline" | "fullscreen") => ReactNode`
when the controls differ. Keep content-specific state in the composition, outside the container.
Omitting `controls` preserves the existing footer.
Inline, the block is at most 80% of the viewport height and the content
owns its scrolling; the wheel never zooms. `expansion` adds an Expand control
that centers the same box in the window. It fits the content up to 90% of the
window in each dimension, or the whole window below 640px. The panel reserves
at least 20rem for controls when space permits. Zoomable charts grow at their
inline aspect ratio. Close replaces Expand; Escape, a click outside, Close, or the
browser's back action close it, and focus returns to Expand. The backdrop is
90% black; the inner viewport has its own opaque background and no container
padding. The frame and caption morph between the inline and expanded positions;
only the destination content and caption appear during the move. Each scales
to fit without stretching or overlapping the other.
The backdrop fades independently while the page stays still. Reduced motion or
missing native View Transition support switches immediately. With `expansion="zoom"` (charts, diagrams),
Zoom in, Zoom out, and Reset view appear at the left of the footer. Zoom in and
Zoom out are mutually exclusive toggles: select a direction, then click the
content to zoom at that point; select the active toggle again to turn click zoom
off. Selecting a toggle does not itself zoom. The wheel zooms around the pointer
from 25% to 800%, drag pans, `0` resets, and `+`/`-` step. With
`expansion="scroll"` (tables, code, pages) the expanded content scrolls.
For images, declare `expansion="image"` to add **Fit image** alongside the zoom
controls. Fit starts off. Turning it on resets zoom and scales each nested `img`
to the expanded viewport, preserving its aspect ratio and capping it at twice
its natural dimensions. Turning it off restores the image's authored size.
Fit updates when images load or the viewport resizes; manual zoom remains
available on top of the fitted size.
Content may style its expanded layout with the
`in-data-[content-block-viewport=expanded]:` variant. Links and domain behavior
remain in the consumer.

Printing uses the inline content and caption, even when the block is expanded.
The printed block has no viewport height cap, scroll clipping, or content controls.
Consumers do not need a separate print renderer or expansion state.

Chat `CodeText` renders highlighted code and owns its scroll viewport. It accepts
native `pre` props, including `ref`, and a `wrap` boolean (default `false`).
Use it without a `ContentBlock` when you only need the code view.

`CodeBlock` adds a caption, copy action, and expansion. Pass `code` for source
text or `data` for safely serialized JSON, not both. JSON handles circular
references and bigint values; `filename` overrides the caption.
For a file excerpt, pass `path`, optional `startLine`, `endLine`, and `revision`,
and either `href` or `onNavigate`. The callback receives the path, starting line,
and revision; the consumer owns navigation. Chat presentation controls wrapping.

`CodeBlock`, `CodeText`, and tool text show lower-contrast line numbers drawn by
CSS, outside selected and copied text. `startLine` changes the first number
(default `1`); the `lineNumbers` boolean is
removed. Chart/data actions retain their inline viewport height and show the
destination view's icon without a persistent pressed state. Chat chart tables
keep their headers above the vertically scrolling body; an outer horizontal
scroller moves the entire table, including its header. Rows and zebra backgrounds
span the table width, with an inset scrollbar and right padding on the last
column to protect text. Sorting shows a chevron only on the sorted column;
column rules distinguish cells without horizontal row rules.

`ColorPicker` is controlled by `value` and `onValueChange` using opaque
`#rrggbb` strings. Its first line shows the `label`, a format choice (Hex, RGB,
HSL or OKLCH) and one editable value field in that format. Below it, a single
swatch is the native color input, so clicking it opens the browser's color
picker, followed by RGB sliders. Invalid drafts stay in the field without
changing the selected color. Supply `label` for the controls' accessible names.
Compose it with `Popover` when selection should open on click; the consumer owns
persistence.

`ColorSelector` composes `Popover`, `ColorPicker`, and the shared `Tooltip` into
a controlled row of opaque `#rrggbb` color slots. Its public API is
`colors: readonly string[]`, `onValueChange(index, value)`, optional `label`,
`disabled`, and `className`. Slot buttons are named `${label} ${index + 1}`
(or `Color ${index + 1}` when no label is supplied), have 24px hit areas, and
open their picker with click, Enter, or Space. Escape closes the picker and
returns focus to its slot. The open slot is expanded, not selected.
Consumers may bind swatch presentation to existing CSS tokens with
`--ui-color-selector-1`, `--ui-color-selector-2`, and so on at the group.
The controlled hex values still supply the picker; the optional CSS slots let
charts, legends, and swatches inherit one palette without copying color values.
Consumers may map these slots to their existing `--series-N` variables and must
keep the painted colors consistent with the controlled hex values.

Set `Dialog`'s `unstyled` prop when a consumer supplies its complete overlay,
content, and title treatment through plain CSS.

`PortalProvider` redirects `Dialog`, `Tooltip`, and `PopoverContent` portals to
its required `HTMLElement` or `DocumentFragment` container. Put it around a
rendered subtree that must stay inside a shadow root or another host boundary.
For one `PopoverContent`, its `portalContainer` prop takes precedence over the
provider container.

### Chat presentation

Import chat separately from the base controls. Load both stylesheets before
product styles:

```tsx
import "@dprb-work/ui-lib/styles.css";
import "@dprb-work/ui-lib/chat/styles.css";
import { ChatPresentationProvider, ChatTranscript, ComposerFrame, ModelControls } from "@dprb-work/ui-lib/chat";
import "./product.css";
```

The chat entry requires these optional peers:

```bash
corepack pnpm add @icons-pack/react-simple-icons katex lowlight mdast-util-directive react-markdown rehype-katex remark-directive remark-gfm remark-math strip-ansi unist-util-visit
```

`ChatPresentationProvider` accepts a controlled `wrapText` boolean and an optional
`density` of `"comfortable"` or `"compact"`. Compact density reduces composer
spacing and gives rich blocks an inline header. The application owns preference
persistence.

`ChatTranscript` accepts application messages and a `renderMessage` callback.
It owns scrolling, not history fetching or DSH state. Change `followKey` when the
application wants to follow a new submission. Incoming messages and delayed
queue acknowledgments otherwise preserve manual scrollback.
Keep unchanged message objects and renderer callbacks stable so streaming updates
skip historical message rendering. Replace a message object when its content changes.
`ChatMessageContent` composes rich text, reasoning, attachments, and tool content.

`ComposerFrame`, `ComposerInput`, `ComposerRecordingBar`, `ComposerSubmitButton`,
and `ModelControls` accept controlled values and callbacks. `ModelControls` owns
its reasoning slider and shows model names in the dropdown, not on the trigger.
Open the list with Enter, Space, Up or Down before typing to match a model.
Press Enter to confirm or Escape to keep the current model.
Use nonempty model IDs and pass `value=""` when no model is selected.
The application owns drafts, submission, model options,
permission checks, audio capture, transcription, disposal, and session lifecycle.
The application container also owns width and page gutters.

`ComposerInput` starts at one line with `1rem` text, grows with its content up to
`min(14rem, 30dvh)`, then scrolls. Height changes animate briefly without
per-frame JavaScript; reduced motion skips or cancels that animation. Applications
own bottom docking so growth moves upward rather than moving the action row down.
Give the input an accessible label, which may be visually hidden. The action row
keeps `0.5rem` of space below the input divider.

Use `ComposerFrame.footer` to replace the normal controls/actions row with
`ComposerRecordingBar` during recording. The bar accepts `waveform` content,
`onDiscard`, `onTranscribe`, and optional `disabled` and `className` props.
Stop calls `onDiscard`; Send calls `onTranscribe`, not the form's submit handler.
The library never requests microphone access or calls a transcription provider.
Waveform content is scaled to half its height within the action height, giving
a full-height waveform `0.5rem` of clearance above and below. Its wrapper adds
`0.5rem` of left padding and grows to fill the recording row beside the
fixed-size Stop/Send group. The supplied waveform renderer owns its artwork
sizing; the bar does not modify SVG attributes. The sample renderer preserves
its phone proportions and stretches horizontally on desktop with fixed-width
strokes.

In the normal row, group a default-size ghost mic `IconButton` and
`ComposerSubmitButton` with `className="flex items-center gap-2"` in `actions`.
The normal row uses a two-column grid; the recording row uses flex layout.
Both keep top-aligned actions so mic/Stop and Send retain their positions when
the model controls wrap. Keep the input mounted and
set `submitOnEnter={false}` during recording. Append the returned transcript to
the draft without sending a message. The bar focuses Stop when it mounts;
after discard or transcription, return focus to the mounted message input
through `ComposerInput.inputRef`. The Composer stories use a fixed sample
transcript; they do not capture audio.

`ComposerSubmitButton` delegates its busy spinner to `Button`; it does not add
a second spinner. While running, hover or keyboard focus reveals the available
stop or queue action without fading or disabling the control.

Consuming applications use this entry independently; they are not dependencies
of the library or of one another.

## Develop

```bash
uv sync --locked
corepack pnpm install
corepack pnpm run dev
```

Storybook is the component catalog and browser verification surface.

When Storybook is reached through a reverse proxy, set `STORYBOOK_ALLOWED_HOSTS` to a comma-separated list of host names that the dev server accepts, and `STORYBOOK_HMR_CLIENT_PORT` to the external port the browser uses for the HMR socket. Unset, Storybook keeps Vite's loopback-only defaults.

The Tooltip reduced-motion story loads Vitest's browser context only when its
hidden play function runs. The static catalog does not require a Vitest runner.

The library build uses Vite 8 and `@vitejs/plugin-react` 6.
`vite.config.ts` preserves Vite 7's browser floor for consumers.

Unit and Storybook tests use Vitest 5.1.2. Browser tests run Chromium through
`@vitest/browser-playwright`; all Storybook packages are coordinated at 10.6.9.
Dependency resolution keeps the 72-hour cooldown in `pnpm-workspace.yaml`.

### Capture local review evidence

Run `corepack pnpm --silent run ui:capture` from the repository root with a
JSON array of planned jobs on standard input. Use trusted local commits,
synthetic stories and a credential-free environment. Install the locked
dependencies, Playwright Chromium, and FFmpeg with
H.264 support. The commits must use the installed lockfile.

Each job names `repository` (`dprb-work/ui-lib`), `revision` (full commit
ID), `scene` (Storybook ID), `theme` (`light` or `dark`), `width`, `height`,
`interaction` and `format`. Use `initial` with `png` for the untouched story.
For `components-contentblock--code`, `expand fullscreen` and `close fullscreen`
capture the resulting state as PNG or the action at normal speed as `mp4`.
Only request clips for motion changes. Closing starts with the dialog open.

Select each scene for a one-line reason and add variants only for distinct
risks. The caller supplies both jobs even for identical renders, uses the old
story ID for a replacement, and omits the base job only for a new scene.
Decode standard output with Node’s `v8.deserialize`: each job carries its
original fields plus `media` bytes. A missing story or failed render fails
the batch. The command neither compares nor publishes captures.

### Input, select and tab defaults

`TextInput`, `NativeSelect` and `Tabs` own these defaults; consumers do not need a stylesheet override.

`TextInput` accepts native input props and forwards its `ref` to the input. Its `type` accepts `"text"` or `"search"`. Search inputs retain native search semantics and show the shared small decorative leading magnifying-glass icon with the underlined appearance, focus, disabled and invalid-input treatment. Consumers own accessible labels, query state, routing and page layout.

`NativeSelect` accepts native select props and forwards its `ref` to the select. Its standard appearance is underlined and includes a decorative right-side chevron. Standard density matches the 28px text field, uses 0.875rem selected text, and places it close to the underline. The chevron does not receive pointer events, so the browser retains ownership of the picker, keyboard interaction and form submission. `density`, `className` and `wrapperClassName` retain the contracts described above. `SelectInput` remains the Radix-backed alternative with its own `onValueChange` contract.

`Tabs` accepts `renderTabList` for consumers that must place the tab list within a composed layout while retaining the component's keyboard navigation and selected-panel semantics.

`Tabs` fills its container. Tabs and `SegmentedControl` divide the track
equally and slide one neutral pill behind the selection. The label turns
accent without changing weight. Hover changes only unselected text. Keyboard
focus draws an inside edge. Reduced motion moves the pill immediately.

Keep the equal columns and transparent triggers when customizing these
controls. Gaps or fixed trigger widths misalign the pill, and opaque
backgrounds hide it. For a compact row, use `h-7` on the track (`listClassName`
on `Tabs`, `className` on `SegmentedControl`) with `Button size="small"`.

Preserve controlled and uncontrolled values, native form behavior, refs, labels, error descriptions, focus, disabled state, light/dark appearance and tab accessibility when changing these components. Do not add a parallel primitive for a style-only variation. Consumer migration follows the library slices.

## Verify

```bash
corepack pnpm run verify
corepack pnpm run build
soul-lfs install --repo . --hooks .githooks
```

`verify` runs the base dependency and dead-code checks, type-aware Oxlint, strict TypeScript 7, unit tests,
the library build, the catalog schema drift check and browser-backed Storybook tests. `verify:fast` omits the
Storybook tests; it is the hosted check for ready pull requests. The routed
pre-push hook runs `verify` for non-prose changes; [CI checks](docs/ci.md)
owns the routing.

Vitest and the configured Node test commands create the worktree's `.scratch/tmp`
and set its absolute path as `TMPDIR` before starting workers or child processes.
For standalone Node test runs, use
`node --import ./scripts/test-scratch.mjs --test <test-file>`.
Vitest browser screenshots go to `.scratch/playwright`. The optional
Playwright Test visual checks write results to `.scratch/playwright/states`.
Neither runner clears unrelated `.scratch` content or moves build caches.

The dead-code check needs uv and Python 3.12 or later; `uv sync --locked`
prepares its locked Vulture environment. The pnpm install prepares locked Knip.
Checks do not install dependencies. [Dead-code checks](docs/ci.md#dead-code-checks)
describes the allow list, baseline and explicit inventory command.
