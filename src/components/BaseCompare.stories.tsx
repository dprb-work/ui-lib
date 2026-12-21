import type { Meta, StoryObj } from "@storybook/react-vite";
import { Check, ChevronDown, Pin, X } from "lucide-react";
import { createContext, type KeyboardEvent, type ReactNode, useContext, useEffect, useId, useState } from "react";

import { QuestionCard } from "../chat/content/QuestionCard";
import { Checkbox as CheckboxCurrent } from "./BinaryControls";
import { Checkbox as CheckboxNext } from "./BinaryControls.next";
import { Button as ButtonCurrent } from "./Button";
import { Button as ButtonNext } from "./Button.next";
import { SelectInput as SelectCurrent, TextareaInput as TextareaCurrent, TextInput as TextCurrent } from "./Inputs";
import { SelectInput as SelectNext, TextareaInput as TextareaNext, TextInput as TextNext } from "./Inputs.next";
import { Tabs as TabsCurrent } from "./Interactions";
import { Tabs as TabsNext } from "./Interactions.next";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { PortalProvider } from "./portal-context";
import { RadioGroup as RadioNext } from "./Radio.next";
import { SegmentedControl as SegmentedCurrent } from "./SegmentedControl";
import { SegmentedControl as SegmentedNext } from "./SegmentedControl.next";

const meta = {
  title: "Foundations/Base components current vs next",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Side = "current" | "next";
type Theme = "light" | "dark";
type Flag = "hover" | "focus" | "press" | "selected" | "disabled" | "invalid";
type Flags = Record<Flag, boolean>;

const noFlags: Flags = { hover: false, focus: false, press: false, selected: false, disabled: false, invalid: false };
const forcedStates = ["hover", "focus", "press"] as const;
const pseudoPattern = /:(hover|focus-visible|focus|active)(?![\w-])/g;
const pseudoAttribute: Record<string, string> = { hover: "hover", "focus-visible": "focus", focus: "focus", active: "press" };
const processedSheets = new WeakSet<CSSStyleSheet>();

// Chromium's DevTools state forcing is not reachable from a page, so every interactive selector gets a twin that
// also matches inside a [data-force-*] cell. Each HMR style update arrives as a new sheet and is rewritten again.
function forcedSelector(selector: string) {
  return selector.replace(pseudoPattern, (_, pseudo: string) => `:is([data-force-${pseudoAttribute[pseudo]}] *)`);
}

function rewriteRules(rules: CSSRuleList, parent: CSSStyleSheet | CSSGroupingRule | CSSStyleRule) {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSImportRule && rule.styleSheet) {
      rewriteRules(rule.styleSheet.cssRules, rule.styleSheet);
      continue;
    }
    // Firefox serializes Preflight's `:-moz-focusring` as a bare `:focus-visible`; forcing a bare pseudo would outline every element.
    const barePseudo = rule instanceof CSSStyleRule && /^\s*\*?:/.test(rule.selectorText);
    if (rule instanceof CSSStyleRule && !barePseudo && forcedSelector(rule.selectorText) !== rule.selectorText) {
      const text = forcedSelector(rule.selectorText) + rule.cssText.slice(rule.selectorText.length);
      try {
        parent.insertRule(text, parent.cssRules.length);
      } catch (error) {
        // A selector this browser cannot parse stays unforced; the live state still works.
        if (!(error instanceof DOMException)) throw error;
      }
    }
    if ((rule instanceof CSSStyleRule || rule instanceof CSSGroupingRule) && rule.cssRules.length > 0) rewriteRules(rule.cssRules, rule);
  }
}

function rewriteStyleSheets() {
  for (const sheet of Array.from(document.styleSheets)) {
    // Only ui-lib's own sheets: Storybook's generic `*:focus-visible` rules would otherwise outline every label.
    const libraryOwned = sheet.ownerNode instanceof HTMLStyleElement && (sheet.ownerNode.dataset.viteDevId ?? "").includes("/src/");
    if (!libraryOwned || processedSheets.has(sheet)) continue;
    processedSheets.add(sheet);
    rewriteRules(sheet.cssRules, sheet);
  }
}

function useForcedStates() {
  useEffect(() => {
    rewriteStyleSheets();
    const observer = new MutationObserver(rewriteStyleSheets);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);
}

type CompareProps = {
  name: string;
  complaint: ReactNode;
  note?: ReactNode;
  flags: readonly Flag[];
  initial?: Partial<Flags>;
  render: (side: Side, flags: Flags, theme: Theme, setFlag: (flag: Flag, value: boolean) => void) => ReactNode;
};

// Trial of the scheme in other hues: the role colors a hue sets, taken from the raw ramps; green keeps the theme as it is.
const hues = ["green", "blue", "amber", "violet"] as const;
type Hue = (typeof hues)[number];
const HueContext = createContext<Hue>("green");

function hueRoles(hue: Hue, theme: Theme): Record<string, string> {
  if (hue === "green") return {};
  const ramp = (step: number) => `var(--color-${hue}-${step})`;
  return {
    "--color-ui-accent": ramp(650),
    "--color-ui-accent-hover": ramp(600),
    "--color-ui-accent-link": theme === "light" ? ramp(750) : ramp(600),
    "--color-ui-focus": ramp(750),
    "--color-ui-primary": ramp(750),
    "--color-ui-primary-deep": ramp(950),
    "--color-ui-on-primary": ramp(50),
  };
}

const hueRoleNames = Object.keys(hueRoles("blue", "light"));
// The hue under review; stepped from code on each "go" so the open page follows through HMR. The select overrides it locally.
const trialHue: Hue = "blue";

function Cell({ theme, flags, children }: { theme: Theme; flags: Flags; children: ReactNode }) {
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const hue = useContext(HueContext);
  useEffect(() => {
    if (!portal) return;
    const roles = hueRoles(hue, theme);
    for (const name of hueRoleNames) {
      if (name in roles) portal.style.setProperty(name, roles[name]);
      else portal.style.removeProperty(name);
    }
  }, [portal, hue, theme]);
  return (
    <div
      ref={setPortal}
      data-theme={theme}
      data-force-hover={flags.hover || flags.press ? "" : undefined}
      data-force-focus={flags.focus ? "" : undefined}
      data-force-press={flags.press ? "" : undefined}
      className="grid min-w-0 content-start gap-3 rounded-lg bg-ui-background p-4 text-sm text-ui-foreground"
    >
      {portal && <PortalProvider container={portal}>{children}</PortalProvider>}
    </div>
  );
}

function Compare({ name, complaint, note, flags: available, initial, render }: CompareProps) {
  const [flags, setFlags] = useState<Flags>({ ...noFlags, ...initial });
  return (
    <section aria-label={name} className="grid gap-3 border-t border-ui-border pt-6">
      <h2 className="text-lg font-semibold">{name}</h2>
      <blockquote className="m-0 border-l-2 border-ui-border pl-3 text-sm text-(--chrome-muted)">{complaint}</blockquote>
      {note && <p className="m-0 text-xs text-(--chrome-muted)">{note}</p>}
      <fieldset className="m-0 flex flex-wrap gap-4 border-0 p-0 text-xs">
        <legend className="sr-only">{name} states</legend>
        {available.map((flag) => (
          <label key={flag} className="flex items-center gap-1.5">
            <input type="checkbox" checked={flags[flag]} onChange={(event) => setFlags({ ...flags, [flag]: event.target.checked })} />
            {flag}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 md:grid-cols-2">
        {(["current", "next"] as const).map((side) => (
          <div key={side} className="grid min-w-0 content-start gap-2">
            <h3 className="m-0 text-sm font-semibold">{side === "current" ? "Current" : "Next"}</h3>
            {(["light", "dark"] as const).map((theme) => (
              <Cell key={theme} theme={theme} flags={flags}>{render(side, flags, theme, (flag, value) => setFlags((previous) => ({ ...previous, [flag]: value })))}</Cell>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

const sections = [{ value: "summary", label: "Summary" }, { value: "details", label: "Details" }, { value: "archive", label: "Archive", disabled: true }];

function CheckboxCompare() {
  return (
    <Compare
      name="Checkbox"
      complaint={<>"the selection is wrong for checkbox and radio" · "selected states: theres a black border. for checkbox, the select highlight on the border, thicker, maybe its outline." (19 Dec)</>}
      note="Next: focus is a ring outside the box, so it never sits on the selected border."
      flags={["selected", "hover", "focus", "press", "disabled"]}
      initial={{ selected: true }}
      render={(side, flags, theme, setFlag) => {
        const Checkbox = side === "current" ? CheckboxCurrent : CheckboxNext;
        return (
          <div className="grid gap-2">
            <label className="flex items-center gap-2"><Checkbox label={`Include notes · ${side} · ${theme}`} checked={flags.selected} onCheckedChange={(checked) => setFlag("selected", checked === true)} disabled={flags.disabled} />Include notes</label>
            <label className="flex items-center gap-2"><Checkbox label={`Include totals · ${side} · ${theme}`} checked={!flags.selected} onCheckedChange={(checked) => setFlag("selected", checked !== true)} disabled={flags.disabled} />Include totals</label>
          </div>
        );
      }}
    />
  );
}

function RadioCompare() {
  return (
    <Compare
      name="Radio"
      complaint={<>"radio itself is more a card already" · "plain radio yes, just the options. button is something different." (19 Dec)</>}
      note="Current: the only shipped radios live inside QuestionCard. Next: a plain radio list; it would be a new base component, so it needs your OK to exist."
      flags={["hover", "focus", "press", "disabled"]}
      render={(side, flags, theme) =>
        side === "current"
          ? <QuestionCard question={`Report delivery · ${theme}`} allowText={false} options={[{ id: "link", label: "Private link" }, { id: "file", label: "Download" }]} state={flags.disabled ? "expired" : "pending"} onSubmit={() => undefined} />
          : <RadioNext label={`Report delivery · ${theme}`} defaultValue="link" disabled={flags.disabled} options={[{ value: "link", label: "Private link" }, { value: "file", label: "Download" }]} />}
    />
  );
}

function SelectCompare() {
  return (
    <Compare
      name="Select / dropdown"
      complaint={<>"for select, the currently keyboard nav selected one also has a black border. you can see both in the same col in the rendering." (19 Dec) · "the dropdown selection is worse" (20 Dec, #49) · dropdown text too high (20 Dec) · "the inputs and dropdown were done nicely by astra" (19 Dec)</>}
      note="Next: Iris dropdown on Current rounding and colors. Open one, then use the arrow keys: the selected option is bold accent text, the keyboard option only gets a fill, no border."
      flags={["hover", "focus", "disabled", "invalid"]}
      render={(side, flags, theme) => {
        const Select = side === "current" ? SelectCurrent : SelectNext;
        return (
          <div className="grid max-w-64 gap-2">
            <Select label={`Report section · ${side} · ${theme}`} options={sections} defaultValue="summary" disabled={flags.disabled} error={flags.invalid ? "Choose an available section." : undefined} />
            <Select label={`Compact report section · ${side} · ${theme}`} options={sections} defaultValue="details" density="compact" disabled={flags.disabled} />
          </div>
        );
      }}
    />
  );
}

function InputCompare() {
  return (
    <Compare
      name="Text input, textarea, search"
      complaint={<>"i found the way the inputs looked on astras version good, prt over, but adapt like rounding from current, and a bit of style." (19 Dec)</>}
      note="Next: one component per element with appearance line (light touch, just the line) or box (the dropdown box). No icon inside the field."
      flags={["hover", "focus", "disabled", "invalid"]}
      render={(side, flags, theme) => {
        const error = flags.invalid ? "Enter a report name." : undefined;
        if (side === "current") {
          return (
            <div className="grid max-w-80 gap-3">
              <TextCurrent aria-label={`Report name · current · ${theme}`} defaultValue="Weekly report" disabled={flags.disabled} error={error} />
              <TextCurrent type="search" aria-label={`Search reports · current · ${theme}`} placeholder="Search reports" disabled={flags.disabled} />
              <TextareaCurrent aria-label={`Report notes · current · ${theme}`} defaultValue="Review the totals before sharing." rows={2} disabled={flags.disabled} />
            </div>
          );
        }
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            {(["line", "box"] as const).map((appearance) => (
              <div key={appearance} className="grid min-w-0 content-start gap-3">
                <p className="m-0 text-xs text-ui-muted-foreground">{appearance}</p>
                <TextNext appearance={appearance} aria-label={`Report name · ${appearance} · ${theme}`} defaultValue="Weekly report" disabled={flags.disabled} error={error} />
                <TextNext appearance={appearance} type="search" aria-label={`Search reports · ${appearance} · ${theme}`} placeholder="Search reports" disabled={flags.disabled} />
                <TextareaNext appearance={appearance} aria-label={`Report notes · ${appearance} · ${theme}`} defaultValue="Review the totals before sharing." rows={2} disabled={flags.disabled} />
              </div>
            ))}
          </div>
        );
      }}
    />
  );
}

function ChoiceGroup({ side, theme, disabled }: { side: Side; theme: Theme; disabled: boolean }) {
  const [tab, setTab] = useState("summary");
  const [view, setView] = useState("summary");
  const Tabs = side === "current" ? TabsCurrent : TabsNext;
  const Segmented = side === "current" ? SegmentedCurrent : SegmentedNext;
  const options = sections.map((option) => ({ ...option, disabled: disabled || option.disabled }));
  return (
    <div className="grid gap-4">
      <Tabs ariaLabel={`Report panels · ${side} · ${theme}`} tabs={options} value={tab} onValueChange={setTab}>
        {(current) => <p className="m-0 text-ui-muted-foreground">{current.label} content</p>}
      </Tabs>
      <Segmented ariaLabel={`Report view · ${side} · ${theme}`} options={options} value={view} onValueChange={setView} />
    </div>
  );
}

function TabsCompare() {
  return (
    <Compare
      name="Tabs and segmented control"
      complaint={<>"i find understanding the states the different tabs in the taab component represent difficult to tell." (19 Dec)</>}
      note="Next: the selected tab is a bordered plate, hover fills the other tabs, focus is a ring. Archive is the disabled tab."
      flags={["hover", "focus", "disabled"]}
      render={(side, flags, theme) => <ChoiceGroup side={side} theme={theme} disabled={flags.disabled} />}
    />
  );
}

const pickerProjects = [
  { id: "atlas", name: "Atlas", detail: "12 chats" },
  { id: "lab", name: "Lab", detail: "4 chats" },
  { id: "lab-tools", name: "Lab Tools", detail: "9 chats" },
  { id: "billing", name: "Billing", detail: "2 chats" },
  { id: "archive", name: "Archive of quarterly finance reviews and supplier contracts", detail: "31 chats" },
];

function matchProjects(query: string) {
  const needle = query.trim().toLowerCase();
  return pickerProjects.filter((project) => project.name.toLowerCase().includes(needle));
}

function CurrentPicker({ theme }: { theme: Theme }) {
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("atlas");
  const [query, setQuery] = useState("");
  const current = pickerProjects.find((project) => project.id === projectId);
  const matches = matchProjects(query);
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}>
      <PopoverTrigger asChild>
        <ButtonCurrent variant="secondary" className="justify-self-start">{current?.name}<ChevronDown aria-hidden="true" /></ButtonCurrent>
      </PopoverTrigger>
      <PopoverContent aria-label={`Projects · current · ${theme}`} align="start" className="grid w-72 gap-2 p-2">
        <TextCurrent type="search" aria-label="Search projects" placeholder="Search projects" value={query} onChange={(event) => setQuery(event.target.value)} />
        <ul className="m-0 grid list-none gap-0.5 p-0">
          {matches.map((project) => (
            <li key={project.id}>
              <ButtonCurrent variant="ghost" onClick={() => { setProjectId(project.id); setOpen(false); }} className="w-full justify-start text-left">
                <Check aria-hidden="true" className={project.id === projectId ? undefined : "invisible"} />
                <span className="min-w-0 truncate">{project.name}</span>
              </ButtonCurrent>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

// Next: the dropdown box is itself the search field. Typing filters the list below it; one highlight follows the last input
// (mouse or arrow keys); Enter or a click picks; Escape or leaving the field keeps the current project.
function NextPicker({ theme }: { theme: Theme }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("atlas");
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const current = pickerProjects.find((project) => project.id === projectId);
  const matches = matchProjects(query);
  const close = () => {
    setOpen(false);
    setQuery("");
    setHighlighted(0);
  };
  const choose = (id: string) => {
    setProjectId(id);
    close();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((index) => (index + step + matches.length) % Math.max(matches.length, 1));
    } else if (event.key === "Enter" && open && matches[highlighted]) {
      event.preventDefault();
      choose(matches[highlighted].id);
    } else if (event.key === "Escape") {
      close();
    }
  };
  return (
    <div className="relative w-64">
      <input
        role="combobox"
        aria-label={`Project · ${theme}`}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[highlighted] ? `${listId}-${matches[highlighted].id}` : undefined}
        placeholder={current?.name}
        value={open ? query : (current?.name ?? "")}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={close}
        onChange={(event) => { setQuery(event.target.value); setHighlighted(0); setOpen(true); }}
        onKeyDown={onKeyDown}
        className="ui-field-next ui-field-box h-9 pr-8"
      />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ui-muted-foreground" />
      {open && (
        <div id={listId} role="listbox" aria-label="Projects" className="ui-flyout-next absolute top-full left-0 z-50 mt-1 grid w-72 grid-cols-1">
          {matches.length === 0 ? (
            <p className="m-0 px-3 py-2 text-ui-muted-foreground">No projects match “{query}”.</p>
          ) : (
            matches.map((project, index) => (
              <div
                key={project.id}
                id={`${listId}-${project.id}`}
                role="option"
                aria-selected={project.id === projectId}
                data-highlighted={index === highlighted ? "" : undefined}
                data-state={project.id === projectId ? "checked" : "unchecked"}
                onPointerMove={() => setHighlighted(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(project.id)}
                className="ui-option-next justify-between gap-3"
              >
                <span className="min-w-0 truncate">{project.name}</span>
                <span className="shrink-0 text-xs font-normal text-ui-muted-foreground">{project.detail}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function PickerCompare() {
  return (
    <Compare
      name="Searchable picker (#88)"
      complaint={<>"dropdown changes the meaning of the sidebar, never the main screen by itself. type to search, yes" (20 Dec, #88)</>}
      note="Next: the dropdown box is the search field. Click or focus it, type to filter the list below; arrow keys or the mouse move one highlight, Enter or a click picks, Escape keeps the current project. Rows carry a detail on the right."
      flags={[]}
      render={(side, _flags, theme) => (side === "current" ? <CurrentPicker theme={theme} /> : <NextPicker theme={theme} />)}
    />
  );
}

function ButtonCompare() {
  return (
    <Compare
      name="Buttons"
      complaint={<>Button pairs: focus looks like hover, press looks like rest (#28 shadow review).</>}
      note="Next: focus is a ring outside every button; press is a deeper fill than hover."
      flags={["hover", "focus", "press", "disabled"]}
      render={(side, flags) => {
        const Button = side === "current" ? ButtonCurrent : ButtonNext;
        return (
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={flags.disabled}>Save report</Button>
            <Button variant="secondary" disabled={flags.disabled}>Cancel</Button>
            <Button variant="ghost" disabled={flags.disabled}>Skip</Button>
            <Button variant="danger" disabled={flags.disabled}>Delete</Button>
            <Button variant="secondary" aria-pressed={true} disabled={flags.disabled}><Pin aria-hidden="true" />Pinned</Button>
            <Button variant="secondary" size="small" disabled={flags.disabled}><X aria-hidden="true" />Small</Button>
          </div>
        );
      }}
    />
  );
}

// The theme tokens cannot nest a light cell inside a dark theme, so the dark page frame inverts the light tokens instead.
const chromeClasses = {
  light: "bg-ui-background text-ui-foreground [--chrome-muted:var(--color-ui-muted-foreground)]",
  dark: "bg-ui-foreground text-ui-background [--chrome-muted:var(--color-ui-border)]",
};

function Page({ chrome }: { chrome: Theme }) {
  useForcedStates();
  const [pickedHue, setHue] = useState<Hue | null>(null);
  const hue = pickedHue ?? trialHue;
  return (
    <HueContext.Provider value={hue}>
      <div className={`min-h-screen ${chromeClasses[chrome]}`}>
        <main className="mx-auto grid max-w-[90rem] gap-6 p-4 sm:p-6">
          <header className="grid gap-2">
            <h1 className="m-0 text-2xl font-semibold">Base components: current vs next</h1>
            <p className="m-0 text-sm text-(--chrome-muted)">
              Current is main. Next is the clone we change live; it replaces Current once you confirm. Tick hover, focus or press to hold that state on both sides.
              Split out: shadows (settled 20 Dec, ships with #28), one control family (judged after these), Switch (no complaint).
            </p>
            <label className="flex items-center gap-2 text-sm">
              Accent hue
              <select value={hue} onChange={(event) => setHue(hues.find((option) => option === event.target.value) ?? "green")} className="rounded-sm border border-current bg-transparent px-2 py-1 text-inherit">
                {hues.map((option) => <option key={option} value={option} className="text-black">{option}</option>)}
              </select>
            </label>
          </header>
          <CheckboxCompare />
          <RadioCompare />
          <SelectCompare />
          <InputCompare />
          <TabsCompare />
          <ButtonCompare />
          <PickerCompare />
        </main>
      </div>
    </HueContext.Provider>
  );
}

export const CurrentVsNext: Story = { globals: { theme: "light" }, render: () => <Page chrome="dark" /> };
export const CurrentVsNextLightPage: Story = { globals: { theme: "light" }, render: () => <Page chrome="light" /> };
