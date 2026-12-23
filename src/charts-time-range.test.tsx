import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { MultiSeriesLineChart, StackedBarChart, StackedBarPlot } from "./charts";
import type { ChartSeries } from "./charts";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const tabbedCharts = [
  ["MultiSeriesLineChart", MultiSeriesLineChart],
  ["StackedBarChart", StackedBarChart],
] as const;

function utcMinuteLabel(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 16).replace("T", " ");
}

// Forty days of model usage per account, one point per day at midnight UTC.
// The data lies in 2024, so a window anchored at the wall clock would keep nothing.
const DAILY_POINTS = 40;
const dailyTimestamps = Array.from({ length: DAILY_POINTS }, (_, day) => Date.UTC(2024, 9, 1 + day));
const dailyLabels = dailyTimestamps.map((timestamp) => new Date(timestamp).toISOString().slice(0, 10));
const LAST_DAY = DAILY_POINTS - 1;
const dailySeries: ChartSeries[] = [
  { id: "personal", label: "Personal account", values: dailyTimestamps.map((_, day) => 100 + day) },
  // The work account has no usage on the last day, so its only kept value in "Last 24 hours" is null.
  { id: "work", label: "Work account", values: dailyTimestamps.map((_, day) => (day === LAST_DAY ? null : 300 + day)) },
];

function lastDailyLabels(count: number): string[] {
  return dailyLabels.slice(DAILY_POINTS - count);
}

function lastDailyRows(count: number): string[][] {
  return Array.from({ length: count }, (_, offset) => {
    const day = DAILY_POINTS - count + offset;
    return [dailyLabels[day], `${100 + day} tok`, day === LAST_DAY ? "—" : `${300 + day} tok`];
  });
}

function renderDailyUsage(defaultTimeRange?: "day" | "week" | "month" | "all") {
  return render(
    <MultiSeriesLineChart
      labels={dailyLabels}
      series={dailySeries}
      timestamps={dailyTimestamps}
      defaultTimeRange={defaultTimeRange}
      xLabel="Day"
      yLabel="Tokens"
      unit="tok"
      ariaLabel="Daily model usage"
    />,
  );
}

function timeRangeTrigger(): HTMLElement {
  return screen.getByRole("combobox", { name: "Time range" });
}

async function selectRange(user: UserEvent, shortLabel: string) {
  const range = timeRangeTrigger();
  range.focus();
  await user.keyboard("{Enter}");
  await user.click(within(screen.getByRole("listbox")).getByText(shortLabel, { exact: true }));
}

async function expectRangeOptions(user: UserEvent, names: readonly string[]) {
  timeRangeTrigger().focus();
  await user.keyboard("{Enter}");
  const choices = within(screen.getByRole("listbox")).getAllByRole("option");
  expect(choices.map((item) => item.textContent)).toEqual(names);
  const labels = ["Last month", "Last week", "Last 24 hours", "All"];
  choices.forEach((choice, index) => expect(choice).toHaveAccessibleName(labels[index]));
  await user.keyboard("{Escape}");
}

function expectSelectedRange(name: string) {
  expect(timeRangeTrigger()).toHaveTextContent(name);
}

function valueRowLabels(): string[] {
  return within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent ?? "");
}

function valueRows(): string[][] {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .flatMap((row) => {
      const header = within(row).queryAllByRole("rowheader");
      if (header.length === 0) return [];
      const [, ...values] = within(row).getAllByRole("cell");
      return [[...header, ...values].map((cell) => cell.textContent ?? "")];
    });
}

async function showAllPoints(user: UserEvent) {
  screen.getByRole("combobox", { name: "Rows per page" }).focus();
  await user.keyboard("{Enter}");
  await user.click(screen.getByRole("option", { name: "50" }));
}


const hadScrollIntoView = Object.hasOwn(Element.prototype, "scrollIntoView");
beforeEach(() => {
  // jsdom lacks the scrolling API used by Radix's focused options.
  if (!hadScrollIntoView) Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (!hadScrollIntoView) Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

// Each flow drives the Radix comboboxes through several open/select rounds in jsdom: about 1.2 s alone,
// but past the 5 s default under the gate's parallel workers at host load 9-22. The budget covers that load.
describe("chart time-range presets", { timeout: 20_000 }, () => {
  test("renders no time-range control and lists every label when timestamps are absent", async () => {
    const user = userEvent.setup();
    const labels = ["Mon", "Tue", "Wed"];
    const series: ChartSeries[] = [{ label: "Personal account", values: [12, 18, 7] }];

    for (const [, Chart] of tabbedCharts) {
      const { unmount } = render(<Chart labels={labels} series={series} xLabel="Day" yLabel="Tokens" unit="tok" />);
      expect(screen.queryByRole("button", { name: "Time range", hidden: true })).not.toBeInTheDocument();
      expect(screen.queryByRole("combobox", { name: "Time range", hidden: true })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Show values" }));
      expect(valueRowLabels()).toEqual(labels);
      unmount();
    }
  });

  test.each(tabbedCharts)(
    "%s keeps points strictly inside the window anchored at the latest timestamp, in their original order",
    async (_, Chart) => {
      const user = userEvent.setup();
      const latest = Date.UTC(2024, 10, 9, 12);
      // Newest first, as a usage log lists runs; each pair straddles one window edge.
      const timestamps = [
        latest,
        latest - DAY_MS + MINUTE_MS,
        latest - DAY_MS,
        latest - 7 * DAY_MS + MINUTE_MS,
        latest - 7 * DAY_MS,
        latest - 30 * DAY_MS + MINUTE_MS,
        latest - 30 * DAY_MS,
        latest - 45 * DAY_MS,
      ];
      const labels = timestamps.map(utcMinuteLabel);
      const series: ChartSeries[] = [{ label: "Personal account", values: timestamps.map((_, index) => 10 * (index + 1)) }];

      render(<Chart labels={labels} series={series} timestamps={timestamps} xLabel="Run" yLabel="Tokens" unit="tok" />);
      await user.click(screen.getByRole("button", { name: "Show values" }));

      const expectedLabels: [string, string[]][] = [
        ["1D", labels.slice(0, 2)],
        ["1W", labels.slice(0, 4)],
        ["1M", labels.slice(0, 6)],
        ["All", labels],
      ];
      for (const [range, kept] of expectedLabels) {
        await selectRange(user, range);
        expectSelectedRange(range);
        expect(valueRowLabels()).toEqual(kept);
      }
    },
  );

  test("filters Values rows to the kept points of every series and keeps every series in the legend", async () => {
    const user = userEvent.setup();
    renderDailyUsage();

    expect(screen.getAllByRole("combobox", { name: "Time range" })).toHaveLength(1);
    await expectRangeOptions(user, ["1M", "1W", "1D", "All"]);
    expectSelectedRange("All");

    await user.click(screen.getByRole("button", { name: "Show values" }));
    await showAllPoints(user);
    expect(valueRows()).toEqual(lastDailyRows(DAILY_POINTS));

    await selectRange(user, "1M");
    await showAllPoints(user);
    expect(valueRows()).toEqual(lastDailyRows(30));

    await selectRange(user, "1W");
    expect(valueRows()).toEqual(lastDailyRows(7));

    await selectRange(user, "1D");
    expect(valueRows()).toEqual(lastDailyRows(1));
    await user.click(screen.getByRole("button", { name: "Show graph" }));

    const legend = screen.getByRole("list", { name: "Series" });
    expect(within(legend).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Personal account", "Work account"]);
  });

  test("offers All exactly when the month window would drop a point: at least 30 days between earliest and latest", async () => {
    const user = userEvent.setup();
    const october = Array.from({ length: 31 }, (_, day) => Date.UTC(2024, 9, 1 + day));
    const series: ChartSeries[] = [{ label: "Personal account", values: october.map((_, day) => day) }];
    const labels = october.map(utcMinuteLabel);

    // Exactly 30 days between the first and last point: "Last month" drops the first point, so "All" is offered.
    const { unmount } = render(
      <MultiSeriesLineChart labels={labels} series={series} timestamps={october} xLabel="Day" yLabel="Tokens" />,
    );
    await expectRangeOptions(user, ["1M", "1W", "1D", "All"]);
    expectSelectedRange("All");
    await user.click(screen.getByRole("button", { name: "Show values" }));
    await showAllPoints(user);
    expect(valueRowLabels()).toEqual(labels);
    await selectRange(user, "1M");
    await showAllPoints(user);
    expect(valueRowLabels()).toEqual(labels.slice(1));
    unmount();

    // One minute less than 30 days between the first and last point: "Last month" already keeps every point.
    const shortened = [october[0] + MINUTE_MS, ...october.slice(1)];
    render(<MultiSeriesLineChart labels={labels} series={series} timestamps={shortened} xLabel="Day" yLabel="Tokens" />);
    await expectRangeOptions(user, ["1M", "1W", "1D"]);
    expectSelectedRange("1M");
    await user.click(screen.getByRole("button", { name: "Show values" }));
    await showAllPoints(user);
    expect(valueRowLabels()).toEqual(labels);
  });

  test("selects defaultTimeRange first, then All when offered, else month", async () => {
    const user = userEvent.setup();

    const week = renderDailyUsage("week");
    expectSelectedRange("1W");
    await user.click(screen.getByRole("button", { name: "Show values" }));
    expect(valueRowLabels()).toEqual(lastDailyLabels(7));
    week.unmount();

    // Ten daily points span nine days, so "All" is not offered.
    const tenDays = dailyTimestamps.slice(0, 10);
    const tenLabels = dailyLabels.slice(0, 10);
    const tenSeries: ChartSeries[] = [{ label: "Personal account", values: tenDays.map((_, day) => 100 + day) }];

    const fallback = render(
      <MultiSeriesLineChart labels={tenLabels} series={tenSeries} timestamps={tenDays} xLabel="Day" yLabel="Tokens" />,
    );
    await expectRangeOptions(user, ["1M", "1W", "1D"]);
    expectSelectedRange("1M");
    await user.click(screen.getByRole("button", { name: "Show values" }));
    expect(valueRowLabels()).toEqual(tenLabels);
    fallback.unmount();

    render(
      <MultiSeriesLineChart
        labels={tenLabels}
        series={tenSeries}
        timestamps={tenDays}
        defaultTimeRange="all"
        xLabel="Day"
        yLabel="Tokens"
      />,
    );
    expectSelectedRange("1M");
    await user.click(screen.getByRole("button", { name: "Show values" }));
    expect(valueRowLabels()).toEqual(tenLabels);
  });

  test("retains the range across chart/data switches and applies a new selection", async () => {
    const user = userEvent.setup();
    renderDailyUsage();
    await selectRange(user, "1W");
    expectSelectedRange("1W");
    await waitFor(() => expect(timeRangeTrigger()).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Show values" }));
    expect(valueRowLabels()).toEqual(lastDailyLabels(7));
    await user.click(screen.getByRole("button", { name: "Show graph" }));
    expectSelectedRange("1W");
    await selectRange(user, "1D");
    expectSelectedRange("1D");
    await user.click(screen.getByRole("button", { name: "Show values" }));
    expect(valueRowLabels()).toEqual(lastDailyLabels(1));
  });

  test.each(tabbedCharts)("%s preserves view and range selections through expand, edit, collapse, and reopen", async (_, Chart) => {
    const user = userEvent.setup();
    render(<Chart labels={dailyLabels} series={dailySeries} timestamps={dailyTimestamps} xLabel="Day" yLabel="Tokens" unit="tok" ariaLabel="Usage by account" />);
    await selectRange(user, "1W");
    await user.click(screen.getByRole("button", { name: "Expand" }));
    let fullscreen = screen.getByRole("dialog", { name: "Usage by account" });
    expect(within(fullscreen).getByRole("combobox", { name: "Time range" })).toHaveTextContent("1W");
    await user.click(within(fullscreen).getByRole("button", { name: "Show values" }));
    expect(valueRows()).toEqual(lastDailyRows(7));
    const range = within(fullscreen).getByRole("combobox", { name: "Time range" });
    range.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("option", { name: "Last 24 hours" }));
    expect(valueRows()).toEqual(lastDailyRows(1));
    await user.click(within(fullscreen).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expectSelectedRange("1D");
    expect(valueRows()).toEqual(lastDailyRows(1));
    await user.click(screen.getByRole("button", { name: "Show graph" }));
    await user.click(screen.getByRole("button", { name: "Expand" }));
    fullscreen = screen.getByRole("dialog", { name: "Usage by account" });
    expect(within(fullscreen).getByRole("img", { name: "Usage by account" })).toBeVisible();
    expect(within(fullscreen).getByRole("combobox", { name: "Time range" })).toHaveTextContent("1D");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  test("throws a RangeError when timestamps and labels differ in length", () => {
    // React reports the render error on the console before rethrowing it.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const shortTimestamps = dailyTimestamps.slice(1);

    for (const [, Chart] of tabbedCharts) {
      expect(() =>
        render(<Chart labels={dailyLabels} series={dailySeries} timestamps={shortTimestamps} xLabel="Day" yLabel="Tokens" />),
      ).toThrow(RangeError);
    }
  });
});

describe("stacked bar charts", () => {
  const labels = ["Mon", "Tue", "Wed"];
  const series: ChartSeries[] = [
    { id: "personal", label: "Personal account", values: [64, 71, null] },
    { id: "work", label: "Work account", values: [18, 22, 25] },
    { id: "team", label: "Team account", values: [3, 4, 2] },
  ];

  test("StackedBarChart offers footer chart/data actions, a named chart, the legend, and formatted values", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <StackedBarChart labels={labels} series={series} xLabel="Day" yLabel="Quota" unit="%" ariaLabel="Weekly quota by account" />,
    );

    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Show values" })).toBeVisible();
    expect(screen.getByRole("img", { name: "Weekly quota by account" })).toBeInTheDocument();
    const legend = screen.getByRole("list", { name: "Series" });
    expect(within(legend).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Personal account",
      "Work account",
      "Team account",
    ]);

    await user.click(screen.getByRole("button", { name: "Show values" }));
    expect(screen.getByRole("button", { name: "Show graph" })).toBeVisible();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "ID",
      "Day",
      "Personal account",
      "Work account",
      "Team account",
    ]);
    expect(valueRows()).toEqual([
      ["Mon", "64%", "18%", "3%"],
      ["Tue", "71%", "22%", "4%"],
      ["Wed", "—", "25%", "2%"],
    ]);

    rerender(<StackedBarChart labels={labels} series={series} xLabel="Day" yLabel="Tokens" unit="tok" />);
    expect(valueRows()[0]).toEqual(["Mon", "64 tok", "18 tok", "3 tok"]);

    rerender(
      <StackedBarChart labels={labels} series={series} xLabel="Day" yLabel="Tokens" unit="tok" formatValue={(value) => `~${value}`} />,
    );
    expect(valueRows()[0]).toEqual(["Mon", "~64", "~18", "~3"]);
  });

  test("StackedBarPlot renders the legend and the chart without tabs or a time-range control", () => {
    render(<StackedBarPlot labels={labels} series={series} xLabel="Day" yLabel="Quota" unit="%" ariaLabel="Weekly quota by account" />);

    expect(screen.getByRole("img", { name: "Weekly quota by account" })).toBeInTheDocument();
    const legend = screen.getByRole("list", { name: "Series" });
    expect(within(legend).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Personal account",
      "Work account",
      "Team account",
    ]);
    expect(screen.queryAllByRole("tab", { hidden: true })).toHaveLength(0);
    expect(screen.queryByRole("group", { name: "Time range", hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Time range", hidden: true })).not.toBeInTheDocument();
  });
});
