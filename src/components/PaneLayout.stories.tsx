import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { Button } from "./Button";
import { TextareaInput } from "./Inputs";
import { Tabs } from "./Interactions";
import { PaneLayout } from "./PaneLayout";

const meta = {
  title: "Components/PaneLayout",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const drafts = [
  { title: "Archive the winter collection", note: "Check the final print order with the studio before moving the originals.", owner: "Print studio", due: "January 12" },
  { title: "Update the gallery guide for the spring exhibition", note: "Add the new opening hours and a map of the east entrance.", owner: "Visitor services", due: "February 5" },
  { title: "Confirm the delivery date", note: "Reserve the loading bay for the framed prints.", owner: "Collections", due: "March 1" },
];

const tabs = [
  { value: "details", label: "Details" },
  { value: "history", label: "History" },
];

function WorkspaceExample() {
  const [current, setCurrent] = useState(drafts[0]);
  const [notes, setNotes] = useState(() => new Map(drafts.map((draft) => [draft.title, draft.note])));
  const [tab, setTab] = useState("details");
  return (
    <PaneLayout
      className="h-dvh text-sm"
      storageKey="storybook-drafts"
      menu={
        <div className="grid gap-2 p-4">
          <h2 className="font-semibold">Drafts</h2>
          {drafts.map((draft) => (
            <Button
              key={draft.title}
              variant="ghost"
              className="h-auto min-h-11 justify-start py-2 text-left"
              aria-pressed={draft === current}
              onClick={() => setCurrent(draft)}
            >
              {draft.title}
            </Button>
          ))}
        </div>
      }
      main={
        <div className="grid gap-4 p-6">
          <h1 className="text-xl font-semibold">{current.title}</h1>
          <TextareaInput
            aria-label="Draft text"
            rows={8}
            value={notes.get(current.title)}
            onChange={(event) => setNotes(new Map(notes).set(current.title, event.target.value))}
          />
        </div>
      }
      sidebar={
        <Tabs
          ariaLabel="Draft information"
          className="flex h-full flex-col gap-4 p-4"
          listClassName="order-last mb-0 shrink-0"
          panelClassName="min-h-0 flex-1 overflow-auto"
          tabs={tabs}
          value={tab}
          onValueChange={setTab}
        >
          {({ value }) => value === "details" ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              <dt className="text-ui-muted-foreground">Team</dt><dd>{current.owner}</dd>
              <dt className="text-ui-muted-foreground">Due</dt><dd>{current.due}</dd>
            </dl>
          ) : <p>{current.owner} created the draft on December 18.</p>}
        </Tabs>
      }
    />
  );
}

export const Workspace: Story = { render: WorkspaceExample };
