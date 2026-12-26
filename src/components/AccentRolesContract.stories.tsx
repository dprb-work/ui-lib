import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, waitFor, within } from "storybook/test";
import type {} from "@vitest/browser-playwright";

import { Checkbox, Switch } from "./BinaryControls";
import { Button } from "./Button";
import { TextInput } from "./Inputs";
import { linkClassName } from "./Link";
import { RadioGroup } from "./Radio";
import { SegmentedControl } from "./SegmentedControl";

// A product brand that is clearly not green; the README's single accent override, set at the root defining scope.
const nonGreenAccent = "#7648a3";
const accentProperty = "--color-ui-accent";
// Hues no accent-derived role may take once the accent is not green (OKLCH degrees, covering yellow-green to teal).
const greenHues = { from: 120, to: 185 } as const;
// Below this OKLCH chroma a color reads as neutral; low-weight fills are covered by the green-ramp check instead.
const chromaticMinimum = 0.02;
const channelTolerance = 2;
// Stand-in green ramp: an accent role that still reads a green stop changes when these replace it.
const replacedGreenStops = [
  ["50", "#ffe4f1"], ["600", "#d1478f"], ["650", "#c03a80"], ["750", "#a02a68"], ["950", "#3a0a24"],
] as const;
// Accent-meaning roles drawn through their utilities, each paired with what it stands for.
const accentRoles = [
  ["accent", "bg-ui-accent"],
  ["accent-hover", "bg-ui-accent-hover"],
  ["accent-press-fill", "bg-ui-accent-press-fill"],
  ["accent-link", "bg-ui-accent-link"],
  ["focus", "bg-ui-focus"],
  ["primary", "bg-ui-primary"],
  ["primary-hover", "bg-ui-primary-hover"],
  ["primary-press", "bg-ui-primary-press"],
  ["primary-deep", "bg-ui-primary-deep"],
  ["on-primary", "bg-ui-on-primary"],
  ["hover-fill", "bg-ui-hover-fill"],
  ["press-fill", "bg-ui-press-fill"],
] as const;
// Green by meaning: they keep their own colors whatever the accent.
const greenRoles = [
  ["success-ink", "bg-ui-success-ink"],
  ["success-fill", "bg-ui-success-fill"],
  ["series-3", "bg-ui-series-3"],
] as const;
const surfaceRoles = [
  ["background", "bg-ui-background"],
  ["surface", "bg-ui-surface"],
] as const;
// Roles and states that must follow the accent; on-primary and primary-deep may stay independent of it, never green.
const followers = [
  "accent-hover", "accent-press-fill", "accent-link", "focus", "primary", "primary-hover", "primary-press", "hover-fill", "press-fill",
  "rendered primary", "rendered primary hover", "rendered link", "rendered focus", "rendered checkbox", "rendered switch", "rendered radio",
  "rendered segment",
] as const;
const viewOptions = [{ value: "list", label: "List" }, { value: "board", label: "Board" }] as const;
const channelOptions = [{ value: "stable", label: "Stable" }, { value: "beta", label: "Beta" }] as const;

type Readings = Record<string, number[]>;
type Scope = "page light" | "page dark" | "dark scope";

function AccentControls({ name }: { name: string }) {
  const [view, setView] = useState<string>("list");
  return (
    <section aria-label={name} className="flex flex-col gap-4 bg-ui-background p-4 text-sm text-ui-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <Button>Deploy</Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="ghost">Details</Button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <TextInput aria-label="Search runs" placeholder="Search runs" className="w-48" />
        <a href="#release-notes" className={linkClassName}>Release notes</a>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex items-center gap-2"><Checkbox label="Notify on failure" defaultChecked />Notify on failure</span>
        <span className="flex items-center gap-2"><Switch label="Auto-merge" defaultChecked />Auto-merge</span>
        <SegmentedControl ariaLabel="View" options={viewOptions} value={view} onValueChange={setView} />
      </div>
      <RadioGroup label="Channel" options={channelOptions} defaultValue="stable" />
      <div className="flex flex-wrap gap-2">
        {[...accentRoles, ...greenRoles, ...surfaceRoles].map(([role, className]) => (
          <span key={role} className="flex items-center gap-1 text-xs text-ui-muted-foreground">
            <i data-role={role} aria-hidden="true" className={`size-5 rounded-sm border border-ui-border ${className}`} />
            {role}
          </span>
        ))}
      </div>
    </section>
  );
}

function AccentScene({ accent }: { accent?: string }) {
  // The accent override lives on the document root, where the README says consumers override roles.
  useEffect(() => {
    if (accent === undefined) return;
    const root = document.documentElement;
    const previous = root.style.getPropertyValue(accentProperty);
    root.style.setProperty(accentProperty, accent);
    return () => {
      if (previous) root.style.setProperty(accentProperty, previous);
      else root.style.removeProperty(accentProperty);
    };
  }, [accent]);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <AccentControls name="Page theme" />
      <div data-theme="dark"><AccentControls name="Dark scope" /></div>
    </div>
  );
}

const meta = {
  title: "Foundations/Accent roles contract",
  component: AccentScene,
  parameters: { layout: "padded" },
} satisfies Meta<typeof AccentScene>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultAccent: Story = {};

export const NonGreenAccent: Story = { args: { accent: nonGreenAccent } };

async function colorBytes(color: string): Promise<number[]> {
  await expect(CSS.supports("color", color), `Expected a valid color: ${color}`).toBe(true);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas context");
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
}

function linear(channel: number) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

// OKLCH chroma and hue from sRGB bytes (Björn Ottosson's OKLab matrices).
function chromaAndHue([red, green, blue]: number[]) {
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { chroma: Math.hypot(a, bAxis), hue: (Math.atan2(bAxis, a) * 180 / Math.PI + 360) % 360 };
}

function contrast(first: number[], second: number[]) {
  const luminance = (bytes: number[]) => bytes.map(linear).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const [high, low] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function differs(first: number[], second: number[]) {
  return first.some((channel, index) => Math.abs(channel - second[index]) > channelTolerance);
}

function scopePanel(canvasElement: HTMLElement, scope: Scope) {
  return within(canvasElement).getByRole("region", { name: scope === "dark scope" ? "Dark scope" : "Page theme" });
}

async function readScope(panel: HTMLElement): Promise<Readings> {
  // The trusted pointer and keyboard exist in browser tests, not in ordinary Storybook.
  const { userEvent } = await import("@vitest/browser/context");
  const controls = within(panel);
  const readings: Readings = {};
  for (const swatch of panel.querySelectorAll<HTMLElement>("[data-role]")) {
    readings[swatch.dataset.role ?? ""] = await colorBytes(getComputedStyle(swatch).backgroundColor);
  }
  const primary = controls.getByRole("button", { name: "Deploy" });
  readings["rendered primary"] = await colorBytes(getComputedStyle(primary).backgroundColor);
  readings["rendered primary ink"] = await colorBytes(getComputedStyle(primary).color);
  await userEvent.hover(primary);
  readings["rendered primary hover"] = await colorBytes(getComputedStyle(primary).backgroundColor);
  const secondary = controls.getByRole("button", { name: "Cancel" });
  await userEvent.hover(secondary);
  readings["rendered secondary hover"] = await colorBytes(getComputedStyle(secondary).backgroundColor);
  await userEvent.unhover(secondary);
  const link = controls.getByRole("link", { name: "Release notes" });
  readings["rendered link"] = await colorBytes(getComputedStyle(link).color);
  await userEvent.click(controls.getByRole("textbox", { name: "Search runs" }));
  await userEvent.tab();
  await expect(link).toHaveFocus();
  readings["rendered focus"] = await colorBytes(getComputedStyle(link).outlineColor);
  link.blur();
  readings["rendered checkbox"] = await colorBytes(getComputedStyle(controls.getByRole("checkbox", { name: "Notify on failure" })).backgroundColor);
  readings["rendered switch"] = await colorBytes(getComputedStyle(controls.getByRole("switch", { name: "Auto-merge" })).backgroundColor);
  const indicator = controls.getByRole("radio", { name: "Stable" }).firstElementChild;
  if (!indicator) throw new Error("The selected radio shows no indicator");
  readings["rendered radio"] = await colorBytes(getComputedStyle(indicator).backgroundColor);
  readings["rendered segment"] = await colorBytes(getComputedStyle(controls.getByRole("button", { name: "List" })).color);
  return readings;
}

async function readAll(canvasElement: HTMLElement): Promise<Record<Scope, Readings>> {
  const root = canvasElement.ownerDocument.documentElement;
  root.setAttribute("data-theme", "light");
  const pageLight = await readScope(scopePanel(canvasElement, "page light"));
  const darkScope = await readScope(scopePanel(canvasElement, "dark scope"));
  root.setAttribute("data-theme", "dark");
  const pageDark = await readScope(scopePanel(canvasElement, "page dark"));
  root.setAttribute("data-theme", "light");
  return { "page light": pageLight, "page dark": pageDark, "dark scope": darkScope };
}

async function expectContrast(scope: string, readings: Readings) {
  for (const surface of ["background", "surface"]) {
    await expect(contrast(readings.focus, readings[surface]), `${scope}: focus on ${surface}`).toBeGreaterThanOrEqual(3);
    await expect(contrast(readings["rendered focus"], readings[surface]), `${scope}: rendered focus ring on ${surface}`).toBeGreaterThanOrEqual(3);
    await expect(contrast(readings["accent-link"], readings[surface]), `${scope}: link text on ${surface}`).toBeGreaterThanOrEqual(4.5);
    await expect(contrast(readings["rendered link"], readings[surface]), `${scope}: rendered link on ${surface}`).toBeGreaterThanOrEqual(4.5);
  }
  await expect(contrast(readings["rendered primary ink"], readings["rendered primary"]), `${scope}: primary label`).toBeGreaterThanOrEqual(4.5);
}

// Accent-meaning roles and control states take their color from --color-ui-accent alone: a non-green accent leaves no
// green in hover, press, focus, selected, link or primary paint, while success and chart series stay green.
export const AccentRolesFollowTheAccent: Story = {
  tags: ["!dev", "!autodocs"],
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const root = document.documentElement;
    const previousStyle = root.style.cssText;
    const previousTheme = root.getAttribute("data-theme");
    const previousDark = root.classList.contains("dark");
    // Colors are read settled; a transition would sample an intermediate frame.
    const settle = document.createElement("style");
    settle.textContent = "*, *::before, *::after { transition: none !important; }";
    document.head.append(settle);
    try {
      root.classList.remove("dark");
      await waitFor(() => expect(within(canvasElement).getByRole("region", { name: "Dark scope" })).toBeVisible());
      // GIVEN the shipped default accent
      const defaults = await readAll(canvasElement);
      // WHEN a product sets one non-green accent at the root, with and without the green ramp replaced
      root.style.setProperty(accentProperty, nonGreenAccent);
      const custom = await readAll(canvasElement);
      for (const [stop, color] of replacedGreenStops) root.style.setProperty(`--color-ui-palette-green-${stop}`, color);
      const replacedGreen = await readAll(canvasElement);

      for (const scope of ["page light", "page dark", "dark scope"] as const) {
        // THEN focus marks and links keep their contrast with either accent
        await expectContrast(`${scope} default accent`, defaults[scope]);
        await expectContrast(`${scope} non-green accent`, custom[scope]);
        for (const name of [...accentRoles.map(([role]) => role), ...followers, "rendered secondary hover", "rendered primary ink"]) {
          // THEN no accent-meaning paint reads the green ramp
          await expect(differs(custom[scope][name], replacedGreen[scope][name]), `${scope}: ${name} reads a green palette stop`).toBe(false);
          // THEN none of it is green
          const { chroma, hue } = chromaAndHue(custom[scope][name]);
          const green = chroma >= chromaticMinimum && hue >= greenHues.from && hue <= greenHues.to;
          await expect(green, `${scope}: ${name} is green (rgb ${custom[scope][name].join(" ")}, hue ${hue.toFixed(0)})`).toBe(false);
        }
        for (const name of followers) {
          // THEN hover, press, focus, selected, link and primary follow the accent
          await expect(differs(custom[scope][name], defaults[scope][name]), `${scope}: ${name} ignores the accent`).toBe(true);
        }
        for (const [role] of greenRoles) {
          // THEN success and series 3 keep their green, independent of the accent
          await expect(differs(custom[scope][role], defaults[scope][role]), `${scope}: ${role} follows the accent`).toBe(false);
          await expect(differs(replacedGreen[scope][role], custom[scope][role]), `${scope}: ${role} left the green ramp`).toBe(true);
        }
      }
    } finally {
      settle.remove();
      root.style.cssText = previousStyle;
      if (previousTheme === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", previousTheme);
      root.classList.toggle("dark", previousDark);
    }
  },
};
