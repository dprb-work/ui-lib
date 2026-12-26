import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, within } from "storybook/test";

import { SignInLayout } from "../index";

// Approved reference: one column up to 23rem wide over a task space at least 18rem tall.
const COLUMN_MAX_REM = 23;
const TASK_MIN_REM = 18;
// Allowance for sub-pixel layout rounding.
const PX = 1;
const buttonStyle = { height: "2.875rem" };

type Case = { name: string; width: string; height?: string; loading?: boolean; task: ReactNode };

function passwordTask(label: string) {
  return (
    <form data-task aria-label={label} style={{ display: "grid", gap: "1.25rem" }}>
      <label style={{ display: "grid" }}>Password<input type="password" style={buttonStyle} /></label>
      <button type="submit" style={buttonStyle}>Unlock</button>
    </form>
  );
}

const recoveryLabels = Array.from({ length: 10 }, (_, index) => `Recovery word ${index + 1}`);

// Parents own width and scrolling: a phone-width column, a wide parent, and a short scrolling parent.
const cases: Case[] = [
  {
    name: "long",
    width: "21.375rem",
    height: "30rem",
    task: (
      <form data-task aria-label="Recover this device" style={{ display: "grid", gap: "1.25rem" }}>
        {recoveryLabels.map((label) => (
          <label key={label} style={{ display: "grid" }}>{label}<input style={buttonStyle} /></label>
        ))}
        <button type="submit" style={buttonStyle}>Recover and unlock</button>
      </form>
    ),
  },
  { name: "password", width: "21.375rem", task: passwordTask("Unlock with password") },
  {
    name: "passkey",
    width: "21.375rem",
    task: (
      <div data-task style={{ display: "grid", gap: "0.375rem" }}>
        <button type="button" style={buttonStyle}>Use password instead</button>
        <button type="button" style={buttonStyle}>Unlock with passkey</button>
      </div>
    ),
  },
  {
    name: "loading",
    width: "21.375rem",
    loading: true,
    // A fixed width makes horizontal centering observable.
    task: <p data-task role="status" style={{ width: "12rem", textAlign: "center" }}>Checking this device…</p>,
  },
  { name: "wide", width: "40rem", task: passwordTask("Unlock with password in a wide parent") },
];

function geometry(scope: HTMLElement, name: string) {
  const parent = within(scope).getByTestId(name);
  const heading = within(parent).getByRole("heading", { level: 1 }).getBoundingClientRect();
  const task = parent.querySelector("[data-task]");
  if (!task) throw new Error(`The ${name} task is not rendered`);
  const origin = parent.getBoundingClientRect();
  const box = task.getBoundingClientRect();
  return {
    parent,
    headingTop: heading.top - origin.top,
    headingBottom: heading.bottom - origin.top,
    top: box.top - origin.top,
    bottom: box.bottom - origin.top,
    width: box.width,
    centerX: box.left - origin.left + box.width / 2,
    centerY: box.top - origin.top + box.height / 2,
    parentWidth: origin.width,
  };
}

const meta = {
  title: "Foundations/Sign-in layout contract",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "fullscreen" },
  render: () => (
    <div aria-label="Sign-in layout contract" role="group" className="grid gap-8 bg-ui-background p-4 text-ui-foreground">
      {cases.map(({ name, width, height, loading, task }) => (
        // Sectioning keeps each layout's header from becoming a page banner when several cases share the page.
        <section key={name} aria-label={`${name} case`} data-testid={name} style={{ width, height, overflowY: height ? "auto" : undefined }}>
          <SignInLayout title="Unlock" loading={loading}>{task}</SignInLayout>
        </section>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    await doc.fonts.ready;
    const rem = parseFloat(getComputedStyle(doc.documentElement).fontSize);
    const scope = within(canvasElement).getByRole("group", { name: "Sign-in layout contract" });
    const [long, password, passkey, loading, wide] = cases.map(({ name }) => geometry(scope, name));
    const taskSpaceTop = password.bottom - TASK_MIN_REM * rem;

    // The column fills a narrow parent and caps at 23rem in a wide one.
    await expect(password.width, "The task fills a narrow parent").toBeCloseTo(password.parentWidth, 0);
    await expect(wide.width, "The column caps at 23rem").toBeCloseTo(COLUMN_MAX_REM * rem, 0);

    // The heading keeps its place whatever the task.
    for (const [name, other] of Object.entries({ long, passkey, loading })) {
      await expect(Math.abs(other.headingTop - password.headingTop), `The heading does not move for ${name}`).toBeLessThanOrEqual(PX);
    }

    // Short tasks sit at the bottom of an 18rem task space below the header.
    await expect(taskSpaceTop, "The task space starts below the heading").toBeGreaterThanOrEqual(password.headingBottom - PX);
    await expect(Math.abs(passkey.bottom - password.bottom), "A shorter task is bottom-aligned").toBeLessThanOrEqual(PX);

    // Loading feedback is centered in the same task space.
    await expect(Math.abs(loading.centerY - (password.bottom - (TASK_MIN_REM * rem) / 2)), "Loading is vertically centered").toBeLessThanOrEqual(PX);
    await expect(Math.abs(loading.centerX - password.centerX), "Loading is horizontally centered").toBeLessThanOrEqual(PX);

    // A long task grows down from the task space, and its parent can scroll its last control into reach.
    await expect(Math.abs(long.top - taskSpaceTop), "A long task starts where the task space starts").toBeLessThanOrEqual(PX);
    await expect(long.parent.scrollHeight, "A long task grows instead of being clipped").toBeGreaterThan(long.parent.clientHeight);
    const last = within(long.parent).getByRole("button", { name: "Recover and unlock" });
    long.parent.scrollTop = long.parent.scrollHeight;
    const box = last.getBoundingClientRect();
    const hit = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    await expect(hit === last || last.contains(hit), "The scrolled last control is reachable").toBe(true);
  },
} satisfies Meta;

export default meta;

export const Geometry: StoryObj<typeof meta> = {};
