import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ByRoleMatcher } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps, ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, expectTypeOf, test, vi } from "vitest";

import { PaneLayout } from "../index";

type Pane = "menu" | "main" | "sidebar";
type Layout = typeof PaneLayout;

const WIDE = 1440;
const MIDDLE = 900;
const NARROW = 500;
const VIEWPORT_HEIGHT = 800;
// Generous enough that the pane maxima, not the container, bound resizing.
const VERY_WIDE = 2400;
const MAX_KEY_PRESSES = 2000;

// The slot fixtures avoid the words menu, main and sidebar so page-choice lookups only find layout controls.
const fieldLabels: Record<Pane, string> = {
  menu: "Project filter",
  main: "Draft",
  sidebar: "Note",
};

const slots = {
  menu: <label>Project filter<input /></label>,
  main: <label>Draft<textarea /></label>,
  sidebar: <label>Note<input /></label>,
} satisfies Record<Pane, ReactNode>;

// Real ResizeObserver delivery stands in for the browser; tests choose the observed container width.
const resizeObservers = new Set<FakeResizeObserver>();

class FakeResizeObserver implements ResizeObserver {
  readonly targets = new Set<Element>();

  constructor(readonly callback: ResizeObserverCallback) {
    resizeObservers.add(this);
  }

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }
}

class InertIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "0px";
  readonly scrollMargin = "0px";
  readonly thresholds = [0];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

function field(pane: Pane) {
  return screen.getByLabelText(fieldLabels[pane]);
}

function isInert(element: Element) {
  return element.closest("[inert]") !== null;
}

function inertPanes() {
  return (["menu", "main", "sidebar"] as const).filter((pane) => isInert(field(pane)));
}

function containsAllPanes(element: Element) {
  return (["menu", "main", "sidebar"] as const).every((pane) => element.contains(field(pane)));
}

function sizeElement(element: Element, width: number) {
  const rect = {
    x: 0, y: 0, top: 0, left: 0, width, height: VIEWPORT_HEIGHT, right: width, bottom: VIEWPORT_HEIGHT,
    toJSON: () => ({}),
  };
  for (const property of ["clientWidth", "offsetWidth", "scrollWidth"]) {
    Object.defineProperty(element, property, { configurable: true, value: width });
  }
  Object.defineProperty(element, "getBoundingClientRect", { configurable: true, value: () => rect });
  const size = [{ inlineSize: width, blockSize: VIEWPORT_HEIGHT }];
  const entry: ResizeObserverEntry = {
    target: element,
    contentRect: rect,
    borderBoxSize: size,
    contentBoxSize: size,
    devicePixelContentBoxSize: size,
  };
  return entry;
}

// The viewport always disagrees with the container, so a layout that reads the window fails.
function setViewportWidth(width: number) {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("outerWidth", width);
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+(?:\.\d+)?)px/.exec(query);
    const max = /max-width:\s*(\d+(?:\.\d+)?)px/.exec(query);
    const matches = (min !== null || max !== null)
      && (min === null || width >= Number(min[1]))
      && (max === null || width <= Number(max[1]));
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
  });
  window.dispatchEvent(new Event("resize"));
}

function setContainerWidth(width: number) {
  setViewportWidth(width >= 1056 ? 390 : WIDE);
  let delivered = 0;
  act(() => {
    for (const observer of resizeObservers) {
      const entries = [...observer.targets].filter(containsAllPanes).map((target) => sizeElement(target, width));
      if (entries.length === 0) continue;
      delivered += entries.length;
      observer.callback(entries, observer);
    }
  });
  expect(delivered, "PaneLayout observes its container with ResizeObserver").toBeGreaterThan(0);
}

function renderLayout(width: number, storageKey = "workspace", Component: Layout = PaneLayout) {
  const view = render(<Component {...slots} storageKey={storageKey} />);
  setContainerWidth(width);
  return view;
}

const separatorNames = ["Resize menu", "Resize sidebar"] as const;
type SeparatorName = (typeof separatorNames)[number];

function operableSeparator(name: SeparatorName) {
  return screen
    .queryAllByRole("separator", { name })
    .find((element) => !isInert(element) && element.tabIndex >= 0);
}

function exposedSeparators() {
  return separatorNames.filter((name) => operableSeparator(name) !== undefined);
}

function separator(name: SeparatorName) {
  const element = operableSeparator(name);
  expect(element, `${name} is a focusable separator`).toBeDefined();
  return element as HTMLElement;
}

function paneWidth(name: SeparatorName) {
  const element = separator(name);
  const now = Number(element.getAttribute("aria-valuenow"));
  const min = Number(element.getAttribute("aria-valuemin"));
  const max = Number(element.getAttribute("aria-valuemax"));
  expect([now, min, max].every(Number.isFinite), `${name} reports finite pixel values`).toBe(true);
  expect(now).toBeGreaterThanOrEqual(min);
  expect(now).toBeLessThanOrEqual(max);
  return now;
}

function pressOn(name: SeparatorName, key: "ArrowLeft" | "ArrowRight", times = 1) {
  const element = separator(name);
  act(() => element.focus());
  for (let press = 0; press < times; press += 1) fireEvent.keyDown(element, { key });
}

// Presses until the width stops changing; fails rather than loop forever.
function pressToLimit(name: SeparatorName, key: "ArrowLeft" | "ArrowRight") {
  let previous = paneWidth(name);
  for (let press = 0; press < MAX_KEY_PRESSES; press += 1) {
    pressOn(name, key);
    const next = paneWidth(name);
    if (next === previous) return next;
    previous = next;
  }
  throw new Error(`${name} never reached a limit with ${key}`);
}

// The navigation control's role is left to the implementation; any of these may carry the page name.
const pageControlRoles: ByRoleMatcher[] = ["button", "tab", "link", "radio", "menuitem", "menuitemradio", "option"];

async function choosePage(page: RegExp) {
  const controls = pageControlRoles.flatMap((role) =>
    screen.queryAllByRole(role, { name: page }).map((element) => ({ role, element })),
  ).filter(({ element }) => !isInert(element));
  expect(controls, `an operable control chooses the ${page} page`).not.toHaveLength(0);
  const { role, element } = controls[0];
  act(() => element.focus());
  expect(element).toHaveFocus();
  await userEvent.keyboard(role === "radio" ? " " : "{Enter}");
}

async function freshPaneLayout(): Promise<Layout> {
  // A fresh module graph has no in-memory state, as after a page reload.
  vi.resetModules();
  const fresh = await import("../index");
  return fresh.PaneLayout;
}

const scrollMethods = ["scrollTo", "scrollBy", "scrollIntoView"] as const;
const addedScrollMethods: string[] = [];

beforeAll(() => {
  // jsdom lacks element scrolling; a snapping implementation may call it on page change.
  for (const method of scrollMethods) {
    if (method in Element.prototype) continue;
    Object.defineProperty(Element.prototype, method, { configurable: true, value: () => {} });
    addedScrollMethods.push(method);
  }
});

afterAll(() => {
  for (const method of addedScrollMethods) Reflect.deleteProperty(Element.prototype, method);
});

beforeEach(() => {
  resizeObservers.clear();
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("IntersectionObserver", InertIntersectionObserver);
  setViewportWidth(WIDE);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document.documentElement, "clientWidth");
});

describe("PaneLayout public contract", () => {
  test("requires the three slots and a storage key", () => {
    // GIVEN the public PaneLayout props
    type Props = ComponentProps<Layout>;
    type RequiredKeys<T> = { [K in keyof T]-?: object extends Pick<T, K> ? never : K }[keyof T];
    // WHEN a consumer composes the layout
    // THEN each slot takes any renderable content and the storage key is a required string
    expectTypeOf<"menu" | "main" | "sidebar" | "storageKey">().toExtend<RequiredKeys<Props>>();
    expectTypeOf<Props["menu"]>().toEqualTypeOf<ReactNode>();
    expectTypeOf<Props["main"]>().toEqualTypeOf<ReactNode>();
    expectTypeOf<Props["sidebar"]>().toEqualTypeOf<ReactNode>();
    expectTypeOf<Props["storageKey"]>().toEqualTypeOf<string>();
  });
});

describe("PaneLayout available-width rule", () => {
  test.each([
    { width: 1056, inert: [], separators: ["Resize menu", "Resize sidebar"] },
    { width: 1055, inert: ["sidebar"], separators: ["Resize menu"] },
    { width: 736, inert: ["sidebar"], separators: ["Resize menu"] },
    { width: 735, inert: ["menu", "sidebar"], separators: [] },
  ] as const)("a $width px container shows panes except $inert", ({ width, inert, separators }) => {
    // GIVEN a layout whose viewport width disagrees with its container
    // WHEN the container reports its width
    renderLayout(width);
    // THEN only the panes on the start page are operable and only visible boundaries resize
    expect(inertPanes()).toEqual(inert);
    expect(exposedSeparators()).toEqual(separators);
    for (const name of separators) {
      expect(separator(name)).toHaveAttribute("aria-orientation", "vertical");
    }
  });

  test("keeps every pane mounted with its state while the container crosses both thresholds", async () => {
    // GIVEN a wide layout with entered values in every pane
    renderLayout(WIDE);
    const user = userEvent.setup();
    const entered: Record<Pane, string> = { menu: "auth", main: "Ship the fix", sidebar: "Ask Ana" };
    const elements = {
      menu: field("menu"),
      main: field("main"),
      sidebar: field("sidebar"),
    };
    for (const pane of ["menu", "main", "sidebar"] as const) await user.type(elements[pane], entered[pane]);

    for (const { width, inert } of [
      { width: MIDDLE, inert: ["sidebar"] },
      { width: NARROW, inert: ["menu", "sidebar"] },
      { width: WIDE, inert: [] },
    ]) {
      // WHEN the same layout instance is resized
      setContainerWidth(width);
      // THEN the panes follow the width rule without remounting or losing entered values
      expect(inertPanes()).toEqual(inert);
      for (const pane of ["menu", "main", "sidebar"] as const) {
        expect(field(pane)).toBe(elements[pane]);
        expect(field(pane)).toHaveValue(entered[pane]);
      }
    }
  });
});

describe("PaneLayout page choice", () => {
  test.each([
    {
      width: NARROW,
      steps: [
        { page: /\bsidebar\b/i, inert: ["menu", "main"] },
        { page: /\bmenu\b/i, inert: ["main", "sidebar"] },
        { page: /\bmain\b/i, inert: ["menu", "sidebar"] },
      ],
    },
    {
      width: MIDDLE,
      steps: [
        { page: /\bsidebar\b/i, inert: ["menu", "main"] },
        { page: /\bmain\b/i, inert: ["sidebar"] },
      ],
    },
  ])("chooses pages from the keyboard in a $width px container", async ({ width, steps }) => {
    // GIVEN a paged layout with an entered draft
    renderLayout(width);
    await userEvent.type(field("main"), "Ship the fix");
    for (const { page, inert } of steps) {
      // WHEN a page is chosen from the keyboard
      await choosePage(page);
      // THEN only that page is operable and the draft survives
      expect(inertPanes()).toEqual(inert);
      expect(field("main")).toHaveValue("Ship the fix");
    }
  });
});

describe("PaneLayout keyboard resizing", () => {
  test.each([
    { name: "Resize menu", grow: "ArrowRight", shrink: "ArrowLeft" },
    { name: "Resize sidebar", grow: "ArrowLeft", shrink: "ArrowRight" },
  ] as const)("$name grows its pane with $grow and shrinks it with $shrink", ({ name, grow, shrink }) => {
    // GIVEN a wide layout
    renderLayout(WIDE);
    const initial = paneWidth(name);
    // WHEN the boundary moves one step each way
    pressOn(name, grow);
    const grown = paneWidth(name);
    pressOn(name, shrink);
    // THEN the reported pixel width grows and then returns
    expect(grown).toBeGreaterThan(initial);
    expect(paneWidth(name)).toBe(initial);
  });

  test("restores sized widths by storage key after a reload", async () => {
    // GIVEN a wide layout whose two panes were resized under one storage key
    const first = renderLayout(WIDE, "workspace");
    const defaults = { menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") };
    pressOn("Resize menu", "ArrowRight", 2);
    pressOn("Resize sidebar", "ArrowRight", 2);
    const sized = { menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") };
    expect(sized.menu).toBeGreaterThan(defaults.menu);
    expect(sized.sidebar).toBeLessThan(defaults.sidebar);
    first.unmount();

    // WHEN the layout mounts again after a reload under the same key
    const Reloaded = await freshPaneLayout();
    const again = renderLayout(WIDE, "workspace", Reloaded);
    // THEN it restores the sized widths
    expect({ menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") }).toEqual(sized);
    again.unmount();

    // WHEN a layout mounts under another key
    renderLayout(WIDE, "reports", Reloaded);
    // THEN it starts from the defaults
    expect({ menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") }).toEqual(defaults);
  });

  test("clamps widths to a narrower container and returns to the preference when it widens", async () => {
    // GIVEN a very wide layout with both panes sized to their maxima
    const first = renderLayout(VERY_WIDE);
    const preferred = {
      menu: pressToLimit("Resize menu", "ArrowRight"),
      sidebar: pressToLimit("Resize sidebar", "ArrowLeft"),
    };
    // A pixel width, not a percentage of the container.
    expect(preferred.menu).toBeGreaterThan(100);

    // WHEN the container narrows to the smallest three-column width
    setContainerWidth(1056);
    // THEN main keeps room and neither pane exceeds its preference
    const clamped = { menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") };
    expect(clamped.menu + clamped.sidebar).toBeLessThan(1056);
    expect(clamped.menu).toBeLessThanOrEqual(preferred.menu);
    expect(clamped.sidebar).toBeLessThanOrEqual(preferred.sidebar);

    // WHEN it passes through pages and widens again
    setContainerWidth(NARROW);
    setContainerWidth(VERY_WIDE);
    // THEN the preferred widths return
    expect({ menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") }).toEqual(preferred);
    first.unmount();

    // WHEN the layout reloads in the narrow three-column container and then widens
    const Reloaded = await freshPaneLayout();
    renderLayout(1056, "workspace", Reloaded);
    setContainerWidth(VERY_WIDE);
    // THEN the stored preference, not the clamped width, returns
    expect({ menu: paneWidth("Resize menu"), sidebar: paneWidth("Resize sidebar") }).toEqual(preferred);
  });

  test.each(["{corrupt", "1e9"])("recovers from stored width data %s", async (stored) => {
    // GIVEN stored width data replaced with an untrusted value
    const first = renderLayout(WIDE);
    pressOn("Resize menu", "ArrowRight", 2);
    first.unmount();
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of Object.keys(storage)) storage.setItem(key, stored);
    }
    // WHEN the layout reloads
    const Reloaded = await freshPaneLayout();
    renderLayout(WIDE, "workspace", Reloaded);
    // THEN it renders every pane with widths inside the reported bounds
    expect(inertPanes()).toEqual([]);
    paneWidth("Resize menu");
    paneWidth("Resize sidebar");
  });
});
