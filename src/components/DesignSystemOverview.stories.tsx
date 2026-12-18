import type { Meta, StoryObj } from "@storybook/react-vite";
import { CircleCheck, CircleX, Info, Pin, TriangleAlert, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { MultiSeriesLineChart } from "../charts";
import { MatrixDataTable } from "../data-table";
import { ChatMessageContent } from "../chat/composer/ChatMessageContent";
import { ComposerFrame } from "../chat/composer/ComposerFrame";
import { ComposerInput } from "../chat/composer/ComposerInput";
import { ComposerSubmitButton } from "../chat/composer/ComposerSubmitButton";
import { ModelControls } from "../chat/composer/ModelControls";
import { ArtifactCard } from "../chat/content/ArtifactCard";
import { CodeBlock } from "../chat/content/CodeBlock";
import { QuestionCard, type QuestionAnswer } from "../chat/content/QuestionCard";
import { Badge } from "./Badge";
import { Checkbox, Switch } from "./BinaryControls";
import { Button, type ButtonVariant } from "./Button";
import { ContentBlock } from "./ContentBlock";
import { IconButton } from "./IconButton";
import { SelectInput, TextareaInput, TextInput } from "./Inputs";
import { Dialog, Tabs, Tooltip } from "./Interactions";
import { NativeSelect } from "./NativeSelect";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { PortalProvider } from "./portal-context";
import { SegmentedControl } from "./SegmentedControl";
import { StatusMessage } from "./StatusMessage";
import { StatusPanel } from "./StatusPanel";

const meta = {
  title: "Foundations/Design system overview",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
type Theme = "light" | "dark";
type State = "rest" | "hover" | "focus" | "press" | "selected" | "disabled";
const actionStates: readonly State[] = ["rest", "hover", "focus", "press", "disabled"];
const choiceStates: readonly State[] = ["rest", "hover", "focus", "press", "selected", "disabled"];
const stateLabels: Record<State, string> = {
  rest: "Rest", hover: "Hover", focus: "Keyboard focus", press: "Press feedback", selected: "Selected / on", disabled: "Disabled",
};
const choices = [{ value: "summary", label: "Summary" }, { value: "details", label: "Details" }];
const models = [{ value: "luna", label: "Luna" }, { value: "terra", label: "Terra" }, { value: "astra", label: "Astra", disabled: true }];
const tableClasses = "[&_caption]:mb-3 [&_caption]:text-left [&_caption]:text-sm [&_caption]:font-semibold [&_td]:border-b [&_td]:border-ui-border [&_td]:p-2 [&_th]:border-b [&_th]:border-ui-border [&_th]:p-2 [&_th]:text-left";

function Section({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section data-overview-component={name} className="grid min-w-0 gap-4 border-t border-ui-border pt-5">
      <h2 className="text-base font-semibold">{name}</h2>
      {children}
    </section>
  );
}

function Specimens({ children, states = actionStates }: { children: (state: State) => ReactNode; states?: readonly State[] }) {
  return (
    <div className="grid min-w-0 grid-cols-2 items-start gap-x-4 gap-y-5 @xl:grid-cols-3 @5xl:grid-cols-5">
      {states.map((state) => (
        <div key={state} data-overview-state={state} className="grid min-w-0 content-start gap-2">
          <p className="text-xs text-ui-muted-foreground">{stateLabels[state]}</p>
          {children(state)}
        </div>
      ))}
    </div>
  );
}

function ToggleSample({ state, icon = false }: { state: State; icon?: boolean }) {
  const [pressed, setPressed] = useState(state === "selected");
  return icon ? (
    <IconButton label="Pin view" tooltip={false} aria-pressed={pressed} disabled={state === "disabled"} onClick={() => setPressed(!pressed)} className="justify-self-start"><Pin aria-hidden="true" /></IconButton>
  ) : (
    <Button variant="secondary" aria-pressed={pressed} disabled={state === "disabled"} onClick={() => setPressed(!pressed)} className="justify-self-start">Pin view</Button>
  );
}

function ChoiceSample({ state, tabs = false }: { state: State; tabs?: boolean }) {
  const [value, setValue] = useState(state === "selected" ? "details" : "summary");
  const options = choices.map((choice) => ({ ...choice, disabled: state === "disabled" }));
  return tabs ? (
    <Tabs ariaLabel="Report panels" tabs={options} value={value} onValueChange={setValue}>
      {(tab) => <p className="text-sm text-ui-muted-foreground">{tab.label} content</p>}
    </Tabs>
  ) : <SegmentedControl ariaLabel="Report view" options={options} value={value} onValueChange={setValue} />;
}

function RadioSample({ name, disabled = false }: { name: string; disabled?: boolean }) {
  const [answer, setAnswer] = useState<QuestionAnswer | undefined>();
  return <QuestionCard question={name} allowText={false} options={[{ id: "link", label: "Private link" }, { id: "file", label: "Download" }]} state={disabled ? "expired" : answer ? "answered" : "pending"} answer={answer} onSubmit={setAnswer} />;
}

function ComposerSample({ disabled = false }: { disabled?: boolean }) {
  const id = useId();
  const [draft, setDraft] = useState(disabled ? "" : "Review the report before publishing.");
  const [model, setModel] = useState("terra");
  const [reasoning, setReasoning] = useState("medium");
  const [sent, setSent] = useState<string | null>(null);
  const submit = () => { if (!disabled && draft.trim()) { setSent(draft); setDraft(""); } };
  return (
    <div data-overview-composer={disabled ? "disabled" : "ready"} className="grid min-w-0 gap-2">
      <ComposerFrame running={false} onSubmit={submit} context={null}
        controls={<ModelControls value={model} options={models} onValueChange={setModel} disabled={disabled} reasoning={{ value: reasoning, values: ["low", "medium", "high"], onValueChange: setReasoning }} />}
        actions={<ComposerSubmitButton running={false} hasText={draft.length > 0} canSend={!disabled && draft.trim().length > 0} canStop={false} onStop={() => setSent("Response stopped.")} />}>
        <label htmlFor={id} className="sr-only">Message</label>
        <ComposerInput id={id} value={draft} onValueChange={setDraft} onSubmit={submit} disabled={disabled} commands={[{ name: "review", description: "Review the report" }]} skills={[]} />
      </ComposerFrame>
      {sent && <p role="status" className="text-sm text-ui-muted-foreground">Sent: {sent}</p>}
    </div>
  );
}

function Disclosures() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Section name="Popover">
        <Popover><PopoverTrigger asChild><Button variant="secondary" className="justify-self-start">Report details</Button></PopoverTrigger><PopoverContent aria-label="Report details"><p className="text-sm">Three sections are ready for review.</p></PopoverContent></Popover>
      </Section>
      <Section name="Tooltip">
        <div className="flex flex-wrap gap-3">
          <Tooltip label="Keep this report in your pinned list" delayDuration={0}><Button variant="secondary">Pin report</Button></Tooltip>
          <Button variant="secondary" disabled>Unavailable help</Button>
        </div>
      </Section>
      <Section name="Dialog">
        <Dialog open={open} onOpenChange={setOpen} title="Publish report" trigger={<Button variant="secondary" className="justify-self-start">Review publication</Button>}>
          {(close) => <div className="grid gap-4"><h3 className="text-lg font-semibold">Publish report</h3><p className="text-sm">The private link will be visible to your workspace.</p><div className="flex flex-wrap gap-3"><Button onClick={close}>Publish</Button><Button variant="secondary" onClick={close}>Cancel</Button></div></div>}
        </Dialog>
      </Section>
    </>
  );
}

function ThemeOverview({ theme }: { theme: Theme }) {
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const [activations, setActivations] = useState(0);
  const [openedArtifact, setOpenedArtifact] = useState(false);
  return (
    <section ref={setPortal} data-theme={theme} data-overview-theme={theme} aria-label={`${theme} component overview`} className="@container grid min-w-0 content-start gap-6 bg-ui-background p-4 text-sm text-ui-foreground sm:p-6">
      <h2 className="text-xl font-semibold">{theme === "light" ? "Light" : "Dark"}</h2>
      {portal && <PortalProvider container={portal}>
        <Section name="Button variants">
          {(["primary", "secondary", "ghost", "danger"] as const).map((variant: ButtonVariant) => (
            <div key={variant} className="grid gap-3"><h3 className="font-medium capitalize">{variant}</h3><Specimens>{(state) => <Button variant={variant} disabled={state === "disabled"} onClick={() => setActivations((count) => count + 1)} className="justify-self-start">{variant === "danger" ? "Delete" : "Save report"}</Button>}</Specimens></div>
          ))}
          <div className="flex flex-wrap items-center gap-3"><Button size="small" variant="secondary" onClick={() => setActivations((count) => count + 1)}>Small</Button><Button aria-busy="true" onClick={() => setActivations((count) => count + 1)}>Saving</Button></div>
          <p role="status" className="text-xs text-ui-muted-foreground">Action activations: {activations}</p>
        </Section>
        <Section name="Icon button"><Specimens>{(state) => <IconButton label="Close report" tooltip={false} disabled={state === "disabled"} onClick={() => setActivations((count) => count + 1)} className="justify-self-start"><X aria-hidden="true" /></IconButton>}</Specimens></Section>
        <Section name="Toggle button"><Specimens states={choiceStates}>{(state) => <ToggleSample state={state} />}</Specimens></Section>
        <Section name="Icon toggle"><Specimens states={choiceStates}>{(state) => <ToggleSample state={state} icon />}</Specimens></Section>
        <Section name="Tabs"><Specimens states={choiceStates}>{(state) => <ChoiceSample state={state} tabs />}</Specimens></Section>
        <Section name="Segmented control"><Specimens states={choiceStates}>{(state) => <ChoiceSample state={state} />}</Specimens></Section>
        <Section name="SelectInput"><Specimens>{(state) => <SelectInput label={`${stateLabels[state]} report section`} options={[...choices, { value: "archive", label: "Archive", disabled: true }]} defaultValue="summary" disabled={state === "disabled"} />}</Specimens><SelectInput label="Invalid report section" options={choices} defaultValue="summary" error="Choose an available section." /></Section>
        <Section name="NativeSelect"><Specimens>{(state) => <NativeSelect aria-label={`${stateLabels[state]} delivery format`} defaultValue="link" disabled={state === "disabled"}><option value="link">Private link</option><option value="pdf">PDF document</option><option value="archive" disabled>Archive</option></NativeSelect>}</Specimens></Section>
        <Section name="Text input"><Specimens>{(state) => <TextInput aria-label={`${stateLabels[state]} report name`} defaultValue="Weekly report" disabled={state === "disabled"} />}</Specimens><TextInput aria-label="Invalid report name" defaultValue="" error="Enter a report name." /></Section>
        <Section name="Textarea"><Specimens>{(state) => <TextareaInput aria-label={`${stateLabels[state]} report notes`} defaultValue="Review the totals before sharing." disabled={state === "disabled"} rows={2} />}</Specimens></Section>
        <Section name="Search"><Specimens>{(state) => <TextInput type="search" aria-label={`${stateLabels[state]} search reports`} placeholder="Search reports" disabled={state === "disabled"} />}</Specimens></Section>
        <Section name="Checkbox"><Specimens states={choiceStates}>{(state) => <label className="flex items-center gap-2"><Checkbox label={`${stateLabels[state]} include notes`} defaultChecked={state === "selected"} disabled={state === "disabled"} />Include notes</label>}</Specimens><label className="flex items-center gap-2"><Checkbox label="Some sections selected" defaultChecked="indeterminate" />Some sections</label></Section>
        <Section name="Radio"><p className="text-xs text-ui-muted-foreground">Native radios as shipped inside QuestionCard; no standalone Radio component.</p><Specimens>{(state) => <RadioSample name={`Report delivery · ${theme} · ${stateLabels[state]}`} disabled={state === "disabled"} />}</Specimens></Section>
        <Section name="Switch"><Specimens states={choiceStates}>{(state) => <label className="flex items-center gap-2"><Switch label={`${stateLabels[state]} show totals`} defaultChecked={state === "selected"} disabled={state === "disabled"} />Show totals</label>}</Specimens></Section>
        <Section name="Badge / tag"><div className="flex flex-wrap gap-3"><Badge>Draft</Badge><Badge tone="info"><Info size={12} aria-hidden="true" />Running</Badge><Badge tone="success"><CircleCheck size={12} aria-hidden="true" />Passed</Badge><Badge tone="warning"><TriangleAlert size={12} aria-hidden="true" />Watch</Badge><Badge tone="danger"><CircleX size={12} aria-hidden="true" />Failed</Badge></div><p className="text-xs text-ui-muted-foreground">Static badges; hover, focus, selection and disabled do not apply.</p></Section>
        <Section name="Card / panel"><ArtifactCard name={`Weekly report · ${theme}`} kind="PDF" size="128 KB" onOpen={() => setOpenedArtifact(!openedArtifact)} /><p role="status" className="text-xs text-ui-muted-foreground">{openedArtifact ? "Report opened in this example." : "ArtifactCard action is available."}</p><StatusPanel title="No reports yet" description="Create a report to begin the review." /><StatusPanel tone="danger" title="Report unavailable" description="Choose another report before publishing." /></Section>
        <Section name="List row"><p className="text-xs text-ui-muted-foreground">No standalone ListRow. These are the shipped activity disclosures in ChatMessageContent.</p><ChatMessageContent role="tool" text="Read the report source" /><ChatMessageContent role="system" text="Review session started" /></Section>
        <Section name="Menu"><p className="text-xs text-ui-muted-foreground">The shipped time-range menu in MultiSeriesLineChart, not a new menu primitive.</p><MultiSeriesLineChart labels={["Oct 1", "Nov 1", "Dec 1"]} timestamps={[1790812800000, 1793491200000, 1796083200000]} series={[{ id: "reports", label: "Reports", values: [12, 18, 24] }]} xLabel="Month" yLabel="Reports" ariaLabel={`Report count · ${theme}`} className="min-w-0" plotClassName="h-40" /></Section>
        <Disclosures />
        <Section name="Toast"><p className="text-xs text-ui-muted-foreground">Not shipped: no toast component or toast styling exists on main. StatusMessage below is inline feedback, not a toast.</p><StatusMessage role="status" icon={<CircleCheck size={16} />}>Report saved.</StatusMessage></Section>
        <Section name="Table"><MatrixDataTable caption="Report sections" headers={["Section", "Rows", "State"]} rows={[["Summary", "12", "Ready"], ["Details", "28", "Draft"], ["Notes", "4", "Ready"]]} interactive initialPageSize={2} pageSizes={[2, 5]} labels={{ pages: `Report pages · ${theme}` }} tableClassName={tableClasses} className="grid min-w-0 gap-3" /></Section>
        <Section name="Code block"><CodeBlock code={'const report = await loadReport();\nawait publish(report);'} language="typescript" filename={`publish-${theme}.ts`} /></Section>
        <Section name="ContentBlock"><ContentBlock label={`Report preview · ${theme}`} title="Weekly report" expansion="scroll"><p className="p-4">Three report sections are ready for review.</p></ContentBlock></Section>
        <Section name="Chat composer / model picker"><ComposerSample /><p className="text-xs text-ui-muted-foreground">Disabled composer</p><ComposerSample disabled /></Section>
        <Section name="Chat message"><ChatMessageContent role="user" text="Review this report before publishing." /><ChatMessageContent role="assistant" text="The summary is ready. **Review the details** before publishing." reasoning="Checking the report totals." durationMs={1200} /><ChatMessageContent role="assistant" text="Reviewing the remaining section…" streaming /></Section>
      </PortalProvider>}
    </section>
  );
}

function Overview({ themes }: { themes: readonly Theme[] }) {
  return (
    <main className="min-h-screen bg-ui-background text-ui-foreground">
      <header className="mx-auto grid max-w-[90rem] gap-2 px-4 py-6 sm:px-6"><h1 className="text-2xl font-semibold">Design system · shipped components</h1><p className="text-sm text-ui-muted-foreground">Current main, no style changes. Hover, keyboard focus and press specimens use the real CSS states in the capture script; live controls remain interactive. Open disclosures with their triggers.</p></header>
      <div className={themes.length === 2 ? "mx-auto grid max-w-[90rem] items-start lg:grid-cols-2" : "mx-auto max-w-[90rem]"}>{themes.map((theme) => <ThemeOverview key={theme} theme={theme} />)}</div>
    </main>
  );
}

export const SideBySide: Story = { globals: { theme: "light" }, render: () => <Overview themes={["light", "dark"]} /> };
export const Light: Story = { globals: { theme: "light" }, render: () => <Overview themes={["light"]} /> };
export const Dark: Story = { globals: { theme: "dark" }, render: () => <Overview themes={["dark"]} /> };
