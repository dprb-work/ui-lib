# ui-lib visual language

ui-lib owns reusable UI controls and their shared visual language. The final
palette values and adopted Green accent/success relationship are current.

## Language

### Roles

**UI component**:
A reusable interface control or presentation primitive, not a planning unit.
_Avoid_: Unqualified “component” when planning could be meant.

**Background**:
The page-level color behind content.
_Avoid_: Canvas, which may mean a graph editor.

**Surface**:
A bounded content region with its own text color; a card is one component shape, not every surface.
_Avoid_: Card for every content region.

**Primary action**:
The highest-priority action in a local group, not a color.
_Avoid_: Accent when describing action hierarchy.

**Accent**:
The interface emphasis color, separate from status and data identity. Green is
the accent family.
_Avoid_: Primary as a color name; any fixed hue as its definition.

**Tone**:
A UI component's semantic intent.
_Avoid_: Hue, status, selected state.

**Size owner**:
In a pair of nested dynamic elements, the one that decides their size. The other adapts: it fills the space it is given (extrinsic) or it sizes from its content (intrinsic), never both against each other. In a carousel inside a dialog, the dialog is the size owner and the carousel fills it; a chat column is the size owner of an image `ContentBlock`, which centers its picture inside the width it is given.
_Avoid_: Letting both elements size from each other.

**Status**:
A user-visible condition or outcome, such as running, failed or ready.
_Avoid_: Tone, color, StatusPanel as the condition itself.

### Palette roles

Current status roles are success Green, warning Amber, info Blue, and
danger independent red. Danger is status-only, not a family in the ten-color
palette. Pair every status with an icon and words; color alone is not enough.

Primary actions and success intentionally share Green because a primary action
is positive. The adopted anti-crowding rule is: at most one primary action per
view region; show success with an icon and words; do not color unrelated
elements green.

The final ten-family palette retains Pearl and drops Slate. Its series order is
Blue, Amber, Green, Violet, Rose, Olive, Cyan, Magenta, Copper and Pearl.
Light uses 650 for all ten. Dark uses 700 for Blue, Amber, Violet, Rose,
Magenta, Copper and Pearl; Green, Olive and Cyan stay at 650.

Links use the readable Green link role and remain underlined. Danger buttons
are outlined by default. Reserve a solid danger button for the confirming step;
the [README](README.md#styling-and-composition) owns styling and composition.

The shared color roles, role-used palette stops and series defaults are Tailwind
theme tokens in the `--color-ui-*` namespace. Use role utilities for UI styling;
plain CSS and JavaScript read those same properties. Values and adopted palette
relationships are unchanged. The [README](README.md#styling-and-composition)
owns the CSS-variable migration and override contract.



### States

**Hover**:
Temporary feedback while a hover-capable pointer is over a target.
_Avoid_: Selected.

**Focus**:
The current keyboard or input target.
_Avoid_: Selection for keyboard focus.

**Selected**:
A persistent choice within a set.
_Avoid_: Expanded for a chosen item; selected for an open picker.

**Expanded**:
A disclosure's content is open.
_Avoid_: Selected, pressed for a disclosure.

**Press feedback**:
The temporary pointer-down or key-down visual response (`:active`).
_Avoid_: Pressed, which describes a toggle's persistent on/off state (`aria-pressed`).

**Disabled**:
An unavailable action or input.
_Avoid_: Busy as the reason implied by the state.

**Busy**:
Work is in progress; this does not itself mean a control is unavailable.
_Avoid_: Disabled as a synonym.

**Skeleton**:
A placeholder shaped like content that is still loading; the region it fills is busy.
_Avoid_: Spinner, which marks a busy action rather than the shape of content.

**Invalid**:
A draft violates an input rule, distinct from an operation failing after invocation.
_Avoid_: Failed command, error as the draft state.

**Error**:
A failed operation or an explained problem, not the invalid-input state itself.
_Avoid_: Invalid as a synonym for an operation failure.

#### Showing states

The shared controls implement this confirmed direction. Compare the interactive
light and dark examples in the catalog's **Foundations / States** story.

- **Color says what it is:** selected choices use the accent, while secondary toggle buttons keep neutral text; status uses its role color.
- **Fill says what the pointer is doing:** ordinary actions get a faint tint on hover and a stronger tint on press. Outlined danger buttons fill with solid danger. Open option lists highlight the active option with a neutral tint.
- **Shape says where the keyboard is:** line fields mark focus on their underline; box fields mark it on their border. Buttons and checkboxes use outside rings, except that a control flush against a frame edge, such as a content block caption control, gets a 2px ring inside it in the focus color. Colored focus uses the shared focus role; other neutral button and tab focus stays neutral.
- **Disabled is faded. Busy has a spinner, not fading. Invalid colors the field's underline or box border, in danger.** Whether an explanation appears below it is the application's choice.

Tabs and segments share equal widths and one label weight. A single neutral
pill slides behind the selected label, which uses readable accent text.
Secondary toggles use neutral selected text. Hover tints unselected choices;
press feedback never paints a second pill. Keyboard focus stays distinct
from selection.

Colored focus derives from the accent: darker in light mode and lighter in dark
mode. Unchecked switches use the foreground edge against their neutral track.
A data-color swatch keeps its chosen paint and uses a contrasting inside edge.

### Interactions

**One-tap answer**:
One activation records an answer without another submit action.
_Avoid_: One-tap for choosing an option followed by “Record answer.”

**Undo**:
Reversal of the latest eligible committed action.
_Avoid_: Reset changes, Cancel, Skip.

**Inline edit**:
Editing in place while retaining surrounding context.
_Avoid_: Generic editor for a specific picker field.

**Popover**:
Anchored, non-modal disclosed content; a menu requires its own menu behavior.
_Avoid_: Popup, dialog, tooltip.

**Dialog**:
A modal task with contained focus and focus return.
_Avoid_: Popover; fullscreen as a separate interaction class.

**Tooltip**:
Brief supplemental, noninteractive content: a label that explains a control, or a data readout of a heading and formatted values. What opens it, a control or a chart's active marks, sets its timing and placement, not its content.
_Avoid_: Popover for controls, native title as the shared tooltip.

**Drag**:
Pointer movement used to move or insert an object.
_Avoid_: Resize when the result is movement; unnamed “drag interaction.”

**Resize**:
A change to a dimension; dragging may be its input.
_Avoid_: Drag as the result.

### Layout and feedback

**Density**:
How much content and control space fit in an area; core standard/compact and chat comfortable/compact remain distinct scales.
_Avoid_: Spacing as a synonym; one implied global density scale.

**Spacing**:
A measured gap or internal padding.
_Avoid_: Density; component padding for consumer-owned sibling gaps.

**Motion**:
A visual transition explaining a state or spatial change.
_Avoid_: One animation duration for every behavior.

## Visual language

- Use the shared background, surface, text and state roles for each theme. Dark mode uses its declared roles, not an inversion of light colors.
- Put ordinary UI text in Inter/system sans and code identifiers in the declared monospace stack.
- A heading names the content or task once.
- Supporting text adds scope, a constraint, a consequence, or recovery, not a description of the interface.
- Frames, badges, and numbers encode a relationship or state.
- Examples start with the task's content or controls, not a marketing introduction.
- Give a frame an object to bound. Do not wrap a component or section in a card just to separate it from its neighbors.
- Group related controls with spacing, not nested decorative cards. Keep labels close to controls and larger gaps between unrelated groups.
- Use badges for truthful status, category, count or recency. Number content only when order or references matter.
- Use sentence case, preserving names and acronyms. Keep labels readable instead of using tiny, widely spaced uppercase text for emphasis.
- Give primary actions one emphasis color; keep status tones and data categories separate.
- Keep secondary text quieter without using color as the only hierarchy signal.
- Use line fields inside content, dense rows, and running text. Use box fields in forms and for standalone controls that open a list; keep labels and actionable error descriptions attached.
- Let dense technical grids remain local; keep phone-facing targets usable.
- Give buttons, panels, cards and pills the radii their roles already require.
- Use borders to show structure. Shadows mean actual elevation, as in a dialog or popover; static content does not gain a shadow by default.
- Describe selection, disclosure, keyboard focus and work in progress as different states.
- Icons identify a control, object or status. Do not add icons or emoji just for decoration.
- Do not add decorative gradients or glow to shared controls or examples.
- Use motion only to explain a state or spatial change. Keep busy indicators and stable placeholders for real waits; do not delay ready content for an entrance animation or loading shimmer.
