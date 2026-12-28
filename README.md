# ui-lib

Shared React and Tailwind CSS components for dprb-work products.

The library contains reusable controls, feedback and chat presentation. Product navigation, session lifecycle, service connections, model policy and screenshot capture remain in consuming applications. [CONTEXT.md](CONTEXT.md) defines the visual language used here.

## Components

See the [component inventory](docs/component-inventory.md) for layers, current versus
retained Next status, observed consumers, and overlaps for deduplication.

The base entry point contains controls and interaction primitives:

- `Button`, `IconButton`, `CopyButton`
- `Checkbox`, `Switch`, `RadioGroup`, `SegmentedControl`
- `TextInput`, `TextareaInput`, `NumberInput`, `SelectInput`, `Combobox`, `ColorPicker`, `ColorSelector`
- `Image`, `Breadcrumbs`
- `Badge`, `StatusPanel`, `StatusMessage`, `ContentBlock`, `Skeleton`, `SkeletonText`, `SkeletonRegion`
- `Dialog`, `Tabs`, `Tooltip`, `TooltipProvider`, `OverlayLayer`, `PortalProvider`
- `PaneLayout`, `SignInLayout`
- `Popover`, `PopoverTrigger`, `PopoverContent`

Heavy components use separate entry points so consumers do not install or bundle
their dependencies unless they import those components:

| Entry point | Components | Required peer |
| --- | --- | --- |
| `@dprb-work/ui-lib/data-table` | `DataTable` | `@tanstack/react-table` 9.1.2 or 9.3.1 |
| `@dprb-work/ui-lib/charts` | `CartesianChart`, `DistributionChart`, `MultiSeriesLineChart`, `MultiSeriesLinePlot`, `StackedBarChart`, `StackedBarPlot` | `chart.js`, `@tanstack/react-table` 9.1.2 or 9.3.1 |
| `@dprb-work/ui-lib/chat` | Composer, transcript, model controls, Markdown, code, diff and tool renderers | See chat dependencies below |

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
corepack pnpm add @tanstack/react-table@9.3.1
corepack pnpm add chart.js @tanstack/react-table@9.3.1
```

An application that shows an optional entry only on some screens can keep it
out of its first download with `React.lazy`. The entries export named
components, so map the one you need to `default`:

```tsx
import { lazy, Suspense } from "react";

const MultiSeriesLineChart = lazy(() =>
  import("@dprb-work/ui-lib/charts").then((entry) => ({ default: entry.MultiSeriesLineChart })),
);

<Suspense fallback={null}>
  <MultiSeriesLineChart {...chartProps} />
</Suspense>;
```

What each entry adds to a bundle, measured as the whole entry with its peers,
minified and gzipped, React excluded (24 Dec 2026). Importing fewer components
costs less; the entries share the base controls, so their costs overlap:

| Entry point | Whole entry with peers | Main contributors | Loaded on demand inside the entry |
| --- | --- | --- | --- |
| `@dprb-work/ui-lib` | about 66 KB | `radix-ui`, `lucide-react` | Nothing |
| `@dprb-work/ui-lib/data-table` | about 69 KB | `@tanstack/react-table` (33 KB) | Nothing |
| `@dprb-work/ui-lib/charts` | about 134 KB | `chart.js` (74 KB), `@tanstack/react-table` | Nothing |
| `@dprb-work/ui-lib/chat` | about 200 KB before math | Markdown parsing (57 KB), `lowlight` (52 KB), `@tanstack/react-table` | KaTeX and `rehype-katex` (about 80 KB), on the first message that contains `$` or a `math` code block, or the first `MathOutput` |

KaTeX's fonts load only when a formula uses them. Until KaTeX arrives, the TeX
source shows as plain, selectable text in the formula's place.

Wrap the application once to apply and persist the canonical three-way theme,
and to give every popover, menu, tooltip and dialog one viewport-sized layer on
top of the page:

```tsx
import { OverlayLayer, ThemeProvider, ThemeSwitch } from "@dprb-work/ui-lib";

createRoot(root).render(
  <ThemeProvider storageKey="my-product-theme">
    <OverlayLayer>
      <App />
    </OverlayLayer>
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

`size` describes the content, not what opens the tooltip. The default
`"label"` is brief help; `size="data"` presents a readout, a heading followed by
formatted values with aligned numbers, on the same surface. A control's data
readout keeps the control's delay, keyboard focus and placement.

```tsx
<Tooltip size="data" label={<WeekdaySummary day="Thu" />}>
  <Button>Thursday summary</Button>
</Tooltip>
```

`Image` requires `alt`. It uses a nonempty `alt` as its default tooltip, retains
that alt text for accessibility, and leaves decorative `alt=""` images
unwrapped. Pass `tooltip={false}` to opt out, or a React node to override the
fallback.

`Breadcrumbs` renders an accessible navigation list. Give it `"aria-label"` and
ordered `{ key, label, href?, onClick?, current? }` items. The final item defaults
to the noninteractive current page. Set `current: false` when the trail ends at
an ancestor that must remain navigable rather than the current page.

`RadioGroup` renders plain, mutually exclusive choices. Pass an accessible
`label` and `options` with `{ value, label, disabled? }`. Use `value` and
`onValueChange` for controlled selection, or `defaultValue` for an uncontrolled
group. `disabled` disables the whole group; `name` includes its selection in
form submission. Arrow keys move and select among enabled options.

`Combobox` is a searchable, single-choice field. Pass an accessible `label`,
`options` with `{ value, label, detail? }`, controlled `value`, and
`onValueChange`. It filters option labels as you type. Arrow keys move the
highlight; Enter or a click selects. Escape or leaving the field discards the
query without changing the selection. `placeholder` and `emptyText` customize
the unselected field and empty list. Use `detail` only to distinguish ambiguous
options. Long labels truncate inside the list.

Tooltip owners are `TooltipProvider`, `Tooltip`, `IconButton`, `CopyButton`,
`Button`, `Checkbox`, `Switch`, `TextInput`, `TextareaInput`, `NumberInput`,
`SelectInput`, and `Image`. When a shared interactive component
gains contextual help, add its `tooltip?: ReactNode | false` prop and compose
the canonical `Tooltip`; never add a native `title` or a second tooltip
renderer. Charts show the same data readout at their active marks instead of
a trigger: immediately, without `TooltipProvider` delays, centered 10 px above
the highest active mark with an arrow, flipped below the lowest mark when there
is no room above, and kept 6 px inside the viewport. The readout stays put while
the pointer moves within one category. Leaving the chart, Escape, scrolling or
resizing clears it until the next pointer move. Compact charts show none.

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

Import `DataTable`, `DataTableProps` and `DataTableLabels` from
`@dprb-work/ui-lib/data-table` without the former `Matrix` prefix. Pass a
`caption`, column `headers` and formatted string `rows`. The table supplies
its own ContentBlock and a one-based ID column. Sort by ID to restore input order.

Search and sort start at 10 rows. Set `interactive` to override either way.
Tables have no pager: every row renders, and the body scrolls inside the height
its parent gives the block. The caption shows the row count, such as `40 rows`,
or `12 of 40` while a filter hides rows; override it with `labels.count`. Open
search in the caption bar. Escape or the search toggle closes the field without
clearing the filter; reopen the field and erase its text to restore all rows. A
dot marks an applied filter even while the field is closed. Drag a header
boundary or focus it and use the arrow keys to trade width between adjacent
columns, even on static tables. A column narrowed below its starting share
shows its cells on one line, cut off with an ellipsis.

To migrate from the pager, delete the `pageSizes`, `initialPageSize`,
`pageSizeClassName` and `paginationClassName` props and the `rowsPerPage`,
`pages`, `previous` and `next` labels. A custom `labels.count` now receives
`(shown, total)` instead of `(start, end, filtered, total)`.

When upgrading chat or charts, install the table peer too. Verify the consuming
app builds from a clean install and open both a Markdown table and chart values
where applicable. The base entry does not require the table peer.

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
  className="bg-ui-danger text-ui-on-danger hover:bg-ui-danger-hover active:bg-ui-danger-press-fill"
>
  Confirm deletion
</Button>
```

Keyboard focus uses the shared focus color outside the button; the held-press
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
`--color-ui-accent-link`, `--color-ui-success`, `--color-ui-focus`,
`--color-ui-primary`, `--color-ui-primary-deep`, `--color-ui-on-primary`,
`--color-ui-primary-hover`, `--color-ui-primary-press`,
`--color-ui-danger`, `--color-ui-danger-hover`, and `--color-ui-on-danger`.
Each status has `--color-ui-<status>-ink` and `--color-ui-<status>-fill`
for readable text and its tinted background. `--color-ui-success` remains
the readable success text color. `text-ui-danger` uses danger ink, not the solid
confirming fill. `text-ui-accent` uses the readable link role; action fills use
`--color-ui-accent`.
`--color-ui-focus` is the single colored focus role, derived from the accent for each theme.
Neutral focus edges remain neutral. Primary buttons pair `--color-ui-primary`
with `--color-ui-on-primary`; hover and press mix toward
`--color-ui-primary-deep`. If you override these roles directly, check the group's contrast.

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

Set `--color-ui-accent` at the document root; hover, link, focus and primary-action
roles derive from it. Success and chart series keep their independent colors.
Verify text and focus contrast when choosing an accent.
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
Use `StatusMessage` for icon-plus-text status feedback. Pass
`kind="note" | "important" | "warning" | "caution"` for that kind's icon in its
role color; these are the callout kinds Reporter uses. Pass `icon` instead for
any other marker, or together with `kind` to replace the kind's icon. `StatusPanel` owns the gap between its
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

Fields accept `appearance="line" | "box"`:

- **line** is the light-touch choice inside content or dense rows, where a frame
  would add noise: rename in place, a toolbar filter, or a settings row. It also
  suits a select inside running text: “Show activity from the [last 30 days ▾]
  for all projects.”
- **box** is for fields in forms and any standalone field that opens a list,
  including `SelectInput` and `Combobox`. Its solid border
  separates it from its surroundings.

`TextInput`, `TextareaInput`, and `NumberInput` default to `line`;
`SelectInput` defaults to `box`, and `Combobox` always uses `box`.
`SelectInput` also accepts `appearance="button"` for a compact picker in a
toolbar: the trigger is a ghost button showing the selected label, without a
chevron, and its menu matches the line select. `ModelControls` uses it as an
icon picker: the `label` names the trigger, the selected model stays in it as
visually hidden text, and the open menu marks the selected option.
The former `default` and `subtle` appearance values are removed. Choose the
replacement by context rather than preserving the old value mechanically.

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

Space shows grouping. Padding and plain gaps between elements follow 4px steps,
usually 8px. A separator glyph such as `·` or `/` already marks the break, so it
takes 6px on each side; 8px plus the glyph's own width pulls the related items
apart.

Keep navigation, domain models, workflow policy and dense technical grids in the
product. Local density must not shrink the library's phone-facing defaults.
Root semantic-variable overrides and point-of-use classes follow the same
appearance-ownership rule. Preserve accessible names, keyboard behavior, focus,
state semantics and theme contrast. Data-series colors remain distinct from
action emphasis, even when their hues overlap.

Shared controls own hover, held-press and keyboard-focus presentation. Line
fields mark focus on their underline; box fields mark it on their border.
Buttons use an outside pseudo-element ring; a frame whose edge they sit flush
against draws it inside them instead. Disabled controls fade.
`Button` renders a spinner for `aria-busy={true}` or `aria-busy="true"` without
implicitly disabling or fading the action; pass `disabled` separately when
invocation is unavailable. Use `IconButton` for icon-only actions; `Button`
accepts only `size="small"` or `size="default"`. `IconButton` keeps its content
mounted in an internal wrapper while busy. Consumer CSS must not assume the
action SVG is a direct button child.

Use `aria-pressed` for a secondary toggle. When on, it shows neutral foreground
text on the surface color. When off, it has a muted background and only the text
changes on hover. To make the choice clear without color, compose a check
with the label and hide it with `visibility: hidden` when off. This reserves
its space so the button stays the same width. See **Foundations / States**.

`Button` and `IconButton` accept `indicator` for a small status dot. Opt in only
when the dot adds information beyond `aria-pressed`, such as a filter that remains
applied after its field closes. Other controls remain dotless.

Fields use 0.875rem text, except standard line selects, which inherit the
surrounding font size and line height. Line inputs are 28px tall; box inputs
and list triggers are 36px tall, or 28px for compact `SelectInput`. A standard
line select grows with its inherited line box and padding, with a 28px minimum.
Compact selects keep text-xs (0.75rem) in both appearances; compact is an
explicit typography exception. Textareas grow with their content.
Invalid line fields color their underline; invalid box fields color
their border. Their background and text keep the valid field's paint.
Pass `error` to show an explanation, or only `aria-invalid`
(`invalid` on `SelectInput`) when the application shows no message.

Open option lists (`SelectInput` and `Combobox`) inset their options by 4px (2px in the lighter line menu) and
round them. The option under the pointer or keyboard takes a neutral highlight,
not the accent. Selection keeps accent text rather than painting a second
highlight.

In forced-colors mode, `Switch` uses a system-color thumb while its track and
focus remain system-adjusted. `ColorSelector` slots and `ColorPicker` palette
swatches keep their authored paint, and each slot keeps its contrasting inside
focus edge; the rest of the picker follows forced colors.

Compose wrapped text with `CopyButton` when a value needs a copy action.

See [textarea auto-sizing](docs/research/textarea-auto-sizing.md) for a
comparison of growth techniques.

`TextareaInput` accepts native textarea props, including `ref`, and shares the
input appearance and accessible error contract. It grows with content where
the browser supports `field-sizing`; `rows` supplies the native fallback.
Consumers control maximum height and submission behavior. Manual resizing is
disabled by default; content-driven growth is unchanged.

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
at least 20rem for controls when space permits and is never narrower than the
inline block. Its corners stay rounded unless it fills the whole window.
Zoomable charts grow at their
inline aspect ratio. Close replaces Expand; Escape, a click outside, Close, or the
browser's back action close it, and focus returns to Expand. The backdrop is
90% black; the inner viewport has its own opaque background and no container
padding. The frame and caption morph between the inline and expanded positions
as panes: the expanded view stays at its own size while the content and caption
panes grow over it on open and crop it on close, so nothing stretches. A lone
picture and zoomable content scale instead, keeping
their proportions. A picture that the inline height cap cuts off grows from its
visible part and stays inside the moving content pane.
The caption buttons stay at the caption's end and cross-fade. Controls in the
caption sit flush against the block's border, so their focus ring is a 2px ring
inside the control, in the focus color, instead of an outside ring the border
would cut.
The backdrop fades independently while the page stays still. Reduced motion or
missing native View Transition support switches immediately. With `expansion="zoom"` (charts, diagrams),
Zoom in, Zoom out, and Reset view join the footer controls after the content's
own controls and before the actions and Close. Zoom in and
Zoom out are mutually exclusive toggles: select a direction, then click the
content to zoom at that point; select the active toggle again to turn click zoom
off. Selecting a toggle does not itself zoom. The wheel zooms around the pointer
from 25% to 800%, drag pans, `0` resets, and `+`/`-` step. With
`expansion="scroll"` (tables, code, pages) the expanded content scrolls.
For images, declare `expansion="image"`. The parent is the block's size owner:
it sets the width, and `ContentBlock` adds no minimum of its own. The block
centers its picture inside that width on the content background, inline and
expanded, so a narrower picture never sticks out, and the caption truncates
rather than widening the block. Content beside the picture that should span the
width sets `self-stretch`. The expanded view opens with each
nested `img` or top-level `svg` fitted to the screen, preserving its aspect ratio
and capped at twice its natural dimensions. Fit updates when images load or the
viewport resizes; zoom works on top of the fitted size.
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
destination view's icon without a persistent pressed state. Data tables
keep their headers above the vertically scrolling body; an outer horizontal
scroller moves the entire table, including its header. Rows and zebra backgrounds
span the table width, with an inset scrollbar and right padding on the last
column to protect text. Sorting shows a chevron only on the sorted column;
column rules distinguish cells without horizontal row rules.

`ColorPicker` is controlled by `value` and `onValueChange` using opaque
`#rrggbb` strings. It picks from a fixed palette of 494 swatches: one row for
each of the 26 ramps in `src/palette.css`, one swatch per step from 50 to 950.
Arrow keys move between swatches, and choosing one reports the hex value the
browser painted for it. Below the palette, a format choice (Hex, RGB, HSL or
OKLCH) and a read-only value show the color in that format. Clicking the value,
or pressing Enter on it, copies it and announces the result. The picker takes
no typed color. `label` is not shown: it names the picker's fieldset through
`aria-label` and prefixes the names of the palette, format choice and value.
This layout suits a picker that opens upward from its trigger. Set `mirrored`
when it opens downward: the value row moves above the palette, next to the
trigger, and the format menu opens downward. Compose it with `Popover` when
selection should open on click; the consumer owns persistence.

`ColorSelector` composes `Popover`, `ColorPicker`, and the shared `Tooltip` into
a controlled row of opaque `#rrggbb` color slots. Its public API is
`colors: readonly string[]`, `onValueChange(index, value)`, optional `label`,
`disabled`, and `className`. Slot buttons are named `${label} ${index + 1}`
(or `Color ${index + 1}` when no label is supplied), have 24px hit areas, and
open their picker with click, Enter, or Space. Escape closes the picker and
returns focus to its slot. The open slot is expanded, not selected. The
selector sets the picker's `mirrored` whenever its popover opens on any side
other than above the slot.
Consumers may bind swatch presentation to existing CSS tokens with
`--ui-color-selector-1`, `--ui-color-selector-2`, and so on at the group.
The controlled hex values still supply the picker; the optional CSS slots let
charts, legends, and swatches inherit one palette without copying color values.
Consumers may map these slots to their existing `--series-N` variables and must
keep the painted colors consistent with the controlled hex values.

Set `Dialog`'s `unstyled` prop when a consumer supplies its complete overlay,
content, and title treatment through plain CSS.

`OverlayLayer` renders its children followed by a fixed, viewport-sized layer
that `Dialog`, `Tooltip`, `PopoverContent` and select menus portal into. Their
content never joins the page's own layout, and the one opened last stacks on top.
`PortalProvider` redirects those portals to its required `HTMLElement` or
`DocumentFragment` container instead. Put it around a rendered subtree that must
stay inside a shadow root or another host boundary. For one `PopoverContent`,
its `portalContainer` prop takes precedence over either container.

`Skeleton` is a placeholder block for content that is still loading; pass its
shape in `className` (`h-4 w-32`, `size-8 rounded-full`). `SkeletonText` draws
`lines` text lines (default 3, the last one shorter), each one line box tall at
the inherited font size and line height, so put it where the text will go.
`SkeletonRegion` wraps the loading region: it sets `aria-busy` while `loading`,
shows `skeleton` only after `delayMs` (default 200), announces `label` through a
visually hidden status while the skeleton shows, and renders `children` the
moment loading ends. `useSkeletonDelay(loading, delayMs)` is the same delay for
a region you build yourself. Skeletons pulse in opacity and stand still under
reduced motion.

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
corepack pnpm add @tanstack/react-table@9.3.1 @icons-pack/react-simple-icons katex lowlight mdast-util-directive react-markdown rehype-katex remark-directive remark-gfm remark-math strip-ansi unist-util-visit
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
and `ModelControls` accept controlled values and callbacks. `ModelControls` shows
the model picker as an icon button and owns the reasoning stepper: less and more
buttons around a meter with one bar per level above the lowest. Model names
appear in the dropdown, not on the trigger.
Open the list with Enter, Space, Up or Down before typing to match a model.
Press Enter to confirm or Escape to keep the current model.
Use nonempty model IDs and pass `value=""` when no model is selected.
The application owns drafts, submission, model options,
permission checks, audio capture, transcription, disposal, and session lifecycle.
The application container also owns width and page gutters.

`ComposerInput` is a borderless field on the composer's own surface. It starts
at one line with `1rem` text, grows with its content up to `min(14rem, 30dvh)`,
then scrolls with edge fades and a scrollbar flush with the frame edge. Height
changes animate briefly, only when the line count changes; reduced motion skips
that animation. Applications own bottom docking so growth moves upward rather
than moving the action row down. Give the input an accessible label, which may
be visually hidden. The frame draws a divider below the input, and the action
row keeps `0.5rem` of space below it.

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

### Sign-in layout

Use `SignInLayout` for the lock, page heading and a single task column up to
23rem wide. Anchor the column near the top rather than centering the whole
form vertically. Short tasks align to the bottom of the reserved space.
`loading` centers the supplied feedback instead; it does not replace children,
announce progress or disable controls. Let the page scroll for longer tasks.

```tsx
<SignInLayout title={heading} loading={checking}>
  {checking ? <StatusMessage role="status" kind="note">Checking this device…</StatusMessage> : form}
</SignInLayout>
```

The app owns the fields, validation, announcements and submission. Put the
full-width primary action below its alternative. Place `ThemeSwitch` outside
the layout after any app actions, under the existing `ThemeProvider`.

### Responsive panes

Give `PaneLayout` a bounded height and a unique storage key. Supply ready panels;
compose `Tabs` inside the sidebar when it has several views.

```tsx
<PaneLayout
  className="h-dvh"
  storageKey="workspace-widths"
  menu={navigation}
  main={editor}
  sidebar={details}
/>
```

At 1056 CSS pixels of available width, all three panels fit. From 736 to 1055,
the menu stays beside the main panel and the sidebar gets its own page. Below
736, each panel gets a page. Main opens first. Swipe or choose a page with the
keyboard. Off-page panels keep their state but leave the focus order.

Drag a divider or focus it and press Left or Right. The layout remembers widths
in local storage when available. It temporarily narrows columns to keep at least
480 pixels for the main panel while columns share a page.

### Input, select and tab defaults

`TextInput`, `SelectInput` and `Tabs` own these defaults; consumers do not need a stylesheet override.

`TextInput` accepts native input props and forwards its `ref` to the input. Its `type` accepts `"text"` or `"search"`. Search inputs retain native search semantics without an added search icon. They share the line or box appearance, focus, disabled and invalid-input treatment. Consumers own accessible labels, query state, routing and page layout.

`SelectInput` owns select behavior through Radix: pass an accessible `label`, `options` with `{ value, label, disabled? }`, and controlled `value` with `onValueChange`, or `defaultValue`. It supports `name`, `required`, `disabled`, and `density="standard" | "compact"`. Use `appearance="line"` inside running text or dense rows; it renders an inline wrapper aligned to the text baseline. Use the default `box` in forms and for standalone selects.

Set `fitOptions` to size the trigger to its longest option, so choosing another option never moves what sits beside it. `menuSide="top" | "bottom"` (default `bottom`) sets the side the menu opens on; the menu flips only when that side has no room.

`NativeSelect` is removed. Migrate native `option` children to `SelectInput`
`options` and replace `onChange(event)` with `onValueChange(value)`. Put parent
layout classes on the parent instead of the former `wrapperClassName`.

Options may supply `ariaLabel` when a short visible label needs a full spoken
name, such as `label: "1M", ariaLabel: "Last month"` for a chart range.
The full name also supports keyboard typeahead.

`Tabs` accepts `renderTabList` for consumers that must place the tab list within a composed layout while retaining the component's keyboard navigation and selected-panel semantics.

`Tabs` fills its container. Tabs and `SegmentedControl` divide the track
equally and slide one neutral pill behind the selection. The label turns
accent without changing weight. Hover tints unselected choices. Keyboard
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
the library build and browser-backed Storybook tests. `verify:fast` omits the
Storybook tests; it is the hosted check for ready pull requests. The routed
pre-push hook runs `verify` for non-prose changes; [CI checks](docs/ci.md)
owns the routing.

Run `corepack pnpm run coverage` for unit-test line and branch coverage of all
library source, including untested files. It prints the project total without a
threshold and writes per-file details to `.scratch/coverage/coverage-final.json`
and totals to `.scratch/coverage/coverage-summary.json`. Coverage exclusions live
in `vite.config.ts`. Storybook-only behavior is not included in these coverage
numbers; ordinary verification still runs both unit and Storybook projects
without instrumentation.

Vitest and the configured Node test commands create the worktree's `.scratch/tmp`
and set its absolute path as `TMPDIR` before starting workers or child processes.
For standalone Node test runs, use
`node --import ./scripts/test-scratch.mjs --test <test-file>`.
Vitest browser screenshots go to `.scratch/playwright`. The optional
Playwright Test visual checks write results to `.scratch/playwright/states`.
Neither runner clears unrelated `.scratch` content or moves build caches.
Both Vitest projects exclude ignored scratch, environment, package and build-output directories from test discovery.

The dead-code check needs uv and Python 3.12 or later; `uv sync --locked`
prepares its locked Vulture environment. The pnpm install prepares locked Knip.
Checks do not install dependencies. [Dead-code checks](docs/ci.md#dead-code-checks)
describes the allow list, baseline and explicit inventory command.
