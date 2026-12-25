import {
  columnFilteringFeature, createFilteredRowModel, createPaginatedRowModel, createSortedRowModel,
  filterFn_includesString, globalFilteringFeature, rowPaginationFeature, rowSortingFeature,
  tableFeatures, useTable, type ColumnDef,
} from "@tanstack/react-table";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search, Table2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { cn } from "../cn";
import type { DataTableLabels, DataTableProps } from "../data-table";
import { Button } from "./Button";
import { ContentBlock } from "./ContentBlock";
import { IconButton } from "./IconButton";
import { SelectInput, TextInput } from "./Inputs";

const interactiveThreshold = 10;
const idWidthRem = 4;
const dataWidthRem = 7;
const maxInitialWidthRem = 18;
const cellPaddingRem = 2;
const averageCharactersPerRem = 2;
const keyboardStep = 12;
const minimumWidth = 64;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const features = tableFeatures({
  columnFilteringFeature, globalFilteringFeature, rowSortingFeature, rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(), filterFns: { includesString: filterFn_includesString },
  sortedRowModel: createSortedRowModel(), paginatedRowModel: createPaginatedRowModel(),
});
const defaultLabels: DataTableLabels = {
  filter: "Filter rows",
  filterPlaceholder: "Filter rows",
  rowsPerPage: "Rows per page",
  pages: "Table pages",
  previous: "Previous",
  next: "Next",
  empty: (filter) => filter ? `No rows match “${filter}”.` : "No rows.",
  count: (start, end, filtered, total) => filtered === total
    ? `Showing ${start}–${end} of ${total} rows.`
    : `Showing ${start}–${end} of ${filtered} filtered rows (${total} total).`,
};

// Markdown keeps its rendered nodes; charts can sort a measurement independently of its unit.
type Cell = string | { text: string; content?: ReactNode; value?: number };
type Row = readonly Cell[];
type TableProps = Omit<DataTableProps, "headers" | "rows"> & {
  headers: Row;
  rows: readonly Row[];
  rowHeaders?: boolean;
};

function text(cell: Cell) {
  return typeof cell === "string" ? cell : cell.text;
}

function display(cell: Cell) {
  return typeof cell === "string" ? cell : cell.content ?? cell.text;
}

function columnsFor(headers: Row): ColumnDef<typeof features, Row>[] {
  return ["ID", ...headers].map<ColumnDef<typeof features, Row>>((header, index) => ({
    id: String(index),
    header: text(header),
    accessorFn: (row, position) => index === 0 ? String(position + 1) : text(row[index - 1] ?? ""),
    sortDescFirst: false,
    sortFn: (left, right, id) => {
      if (index === 0) return left.index - right.index;
      const a = left.original[index - 1];
      const b = right.original[index - 1];
      const first = typeof a === "object" ? a.value : undefined;
      const second = typeof b === "object" ? b.value : undefined;
      if (first !== undefined && second !== undefined) return first - second;
      if (first !== undefined) return -1;
      if (second !== undefined) return 1;
      return collator.compare(String(left.getValue(id)), String(right.getValue(id)));
    },
  }));
}

function columnWidths(handle: HTMLElement) {
  const row = handle.closest("tr");
  if (!row) throw new Error("Column boundary outside a header row");
  return Array.from(row.cells, (cell) => cell.getBoundingClientRect().width);
}

function transfer(widths: number[], index: number, movement: number) {
  const delta = Math.min(widths[index + 1] - minimumWidth, Math.max(minimumWidth - widths[index], movement));
  const next = widths.slice();
  next[index] += delta;
  next[index + 1] -= delta;
  return next;
}

// A bare fr track never shrinks below its content, so a narrowed column would push its neighbors instead of wrapping.
function columnTemplate(widths: readonly number[]) {
  return widths.map((width) => `minmax(0, ${width}fr)`).join(" ");
}

function Boundary({ index, label, tracks, resize }: {
  index: number; label: string; tracks: number[]; resize: (widths: number[], start: number[]) => void;
}) {
  // Dragging writes the column template straight to the table and commits once on release; re-rendering every row per pointer move lags.
  const drag = useRef<{ start: number; widths: number[]; current: number[] } | null>(null);
  return (
    <span // NOSONAR(S6847,S6819): this is a keyboard-operated window splitter, not a thematic break
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-valuenow={Math.round(100 * tracks[index] / (tracks[index] + tracks[index + 1]))}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0} // NOSONAR(S6845): keyboard users resize adjacent columns with the arrow keys
      className="absolute inset-y-0 right-0 z-10 w-3 cursor-col-resize touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui-focus"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const widths = columnWidths(event.currentTarget);
        drag.current = { start: event.clientX, widths, current: widths };
      }}
      onPointerMove={(event) => {
        const table = event.currentTarget.closest("table");
        if (drag.current && table && event.currentTarget.hasPointerCapture(event.pointerId)) {
          drag.current.current = transfer(drag.current.widths, index, event.clientX - drag.current.start);
          table.style.gridTemplateColumns = columnTemplate(drag.current.current);
        }
      }}
      onLostPointerCapture={() => {
        if (drag.current) resize(drag.current.current, drag.current.widths);
        drag.current = null;
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const widths = columnWidths(event.currentTarget);
        resize(transfer(widths, index, event.key === "ArrowLeft" ? -keyboardStep : keyboardStep), widths);
      }}
    />
  );
}

function SearchField({ label, placeholder, value, change, close, className }: {
  label: string; placeholder: string; value: string; change: (value: string) => void; close: () => void; className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Handle Escape before the fullscreen dialog's document capture listener.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.target !== input.current || event.isComposing) return;
      event.stopPropagation();
      event.preventDefault();
      input.current?.closest(".ui-table-controls")?.querySelector<HTMLButtonElement>(":scope > button")?.focus();
      close();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [close]);
  return (
    <TextInput ref={input} appearance="box" autoFocus aria-label={label} placeholder={placeholder}
      value={value} onChange={(event) => change(event.currentTarget.value)}
      className={cn("h-8 w-full text-[.8125rem] text-ui-foreground pointer-coarse:h-11", className)} />
  );
}

export function useDataTable(props: TableProps) {
  const { caption, headers, rows, interactive = rows.length >= interactiveThreshold, pageSizes = [10, 25, 50, 100], initialPageSize = 25 } = props;
  const labels = { ...defaultLabels, ...props.labels };
  const captionId = useId();
  const columns = useMemo(() => columnsFor(headers), [headers]);
  // Natural shares are the column widths before the first resize; a column narrowed below its natural share stops wrapping.
  const [sizing, setSizing] = useState<{ widths: number[]; natural: number[] } | null>(null);
  const resize = (widths: number[], start: number[]) => setSizing((current) => ({ widths, natural: current?.natural ?? start }));
  const [searching, setSearching] = useState(false);
  // Rows that stream in must not be read out one by one; the count speaks once the reader pages or filters.
  const [announcing, setAnnouncing] = useState(false);
  const table = useTable({
    features, columns, data: rows, globalFilterFn: "includesString",
    manualFiltering: !interactive, manualSorting: !interactive, manualPagination: !interactive,
    enableSortingRemoval: false,
    initialState: { sorting: [{ id: "0", desc: false }], pagination: { pageIndex: 0, pageSize: initialPageSize } },
  });
  const { pageIndex, pageSize } = table.state.pagination;
  const filtered = table.getFilteredRowModel().rows.length;
  const start = filtered === 0 ? 0 : pageIndex * pageSize + 1;
  const end = Math.min((pageIndex + 1) * pageSize, filtered);
  // Each page size reads as the range it would show from the current top row; sizes past the first that shows every
  // remaining row would repeat its range, so the selected size stands in for that one.
  const remaining = filtered - start + 1;
  const covering = pageSizes.findIndex((size) => size >= remaining);
  const offered = covering === -1 ? pageSizes : [...pageSizes.slice(0, covering), Math.max(pageSize, pageSizes[covering])];
  const rangeOptions = offered.map((size) => ({ value: String(size), label: `${start}–${Math.min(start + size - 1, filtered)}` }));
  const filter = String(table.state.globalFilter ?? "");
  const changeFilter = (value: string) => {
    setAnnouncing(true);
    table.setGlobalFilter(value);
  };
  // A chart's range selector shares the search overlay without becoming table state.
  const controls = (mode: "inline" | "fullscreen", leading?: ReactNode) => {
    if (!interactive) return leading ?? null;
    const close = () => setSearching(false);
    const filterDescriptionId = `${captionId}-filter-${mode}`;
    return (
      <div data-mode={mode} data-searching={searching || undefined} className={cn("ui-table-controls flex shrink-0 items-center", props.toolbarClassName)}>
        <div className="relative">
          {/* Preserve every covered control's footprint while the query is visible. */}
          <div className={cn("flex items-center", searching && "invisible")} aria-hidden={searching} inert={searching}>
            {leading}
            <nav aria-label={labels.pages} className={cn("flex items-center tabular-nums", props.paginationClassName)}>
              <IconButton label={labels.previous} className="pointer-coarse:size-11" disabled={!table.getCanPreviousPage()} onClick={() => { setAnnouncing(true); table.previousPage(); }}><ChevronLeft /></IconButton>
              <SelectInput appearance="button" menuSide="top" menuAlign="center" label={`${start}–${end}, ${labels.rowsPerPage}`}
                options={rangeOptions} value={String(pageSize)}
                className={cn("ui-table-page-size h-8 min-w-10 justify-center px-2 font-normal pointer-coarse:h-11", props.pageSizeClassName)}
                onValueChange={(value) => {
                  setAnnouncing(true);
                  table.setPageSize(Number(value));
                }} />
              <IconButton label={labels.next} className="pointer-coarse:size-11" disabled={!table.getCanNextPage()} onClick={() => { setAnnouncing(true); table.nextPage(); }}><ChevronRight /></IconButton>
            </nav>
          </div>
          {searching && (
            <div className={cn("absolute inset-0", props.filterClassName)}>
              <SearchField label={labels.filter} placeholder={labels.filterPlaceholder} value={filter}
                change={changeFilter} close={close} className={props.filterInputClassName} />
            </div>
          )}
        </div>
        <IconButton label={labels.filter} tooltip={filter || undefined} aria-expanded={searching}
          aria-describedby={filter ? filterDescriptionId : undefined} indicator={Boolean(filter)}
          className={cn("shrink-0 pointer-coarse:size-11", searching && "text-ui-accent")}
          onClick={searching ? close : () => setSearching(true)}>
          <Search />
        </IconButton>
        {filter && <span id={filterDescriptionId} className="sr-only">{filter}</span>}
        <span className="sr-only" aria-live="polite">{announcing && labels.count(start, end, filtered, rows.length)}</span>
      </div>
    );
  };
  // Sample the first source row, not the current page, so sorting never resizes columns.
  const initialWidths = useMemo(() => [
    idWidthRem,
    ...headers.map((header, index) => {
      const length = Math.max(text(header).length, text(rows[0]?.[index] ?? "").length);
      const estimate = cellPaddingRem + length / averageCharactersPerRem;
      return Math.min(maxInitialWidthRem, Math.max(dataWidthRem, estimate));
    }),
  ], [headers, rows]);
  const sized = sizing?.widths.length === columns.length ? sizing : null;
  const tracks = sized ? sized.widths : initialWidths;
  // Compare shares, not pixels: the inline and expanded views render the same tracks at different widths.
  const share = (widths: number[], index: number) => widths[index] / widths.reduce((sum, width) => sum + width);
  const narrowed = (index: number) => sized && share(sized.widths, index) < share(sized.natural, index) ? "" : undefined;
  const visible = table.getRowModel().rows;
  const body = useRef<HTMLTableSectionElement>(null);
  const [bodyScrolls, setBodyScrolls] = useState(false);
  // Rows fill the full width unless the body scrolls; only then do head and body reserve the scrollbar's gutter to stay aligned.
  useEffect(() => {
    const element = body.current;
    if (!element) return;
    const measure = () => setBodyScrolls(element.scrollHeight > element.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [visible.length]);
  const viewport = (
    <section aria-labelledby={`${captionId} ${captionId}-axis`} className={cn("flex min-h-0 flex-auto overflow-x-auto overscroll-x-none", props.scrollClassName)}
      tabIndex={0} // NOSONAR(S6845): named viewport supports horizontal keyboard scrolling
    >
      <span hidden id={`${captionId}-axis`}>columns</span>
      <table className={cn("ui-data-table", props.tableClassName)} data-body-scrolls={bodyScrolls || undefined}
        style={{
          minWidth: `var(--table-print-width, ${initialWidths.reduce((sum, width) => sum + width)}rem)`,
          gridTemplateColumns: columnTemplate(tracks),
        }}>
        <caption id={captionId} className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {table.getAllLeafColumns().map((column, index) => {
              const header = index === 0 ? "ID" : headers[index - 1];
              const order = interactive ? column.getIsSorted() : index === 0 && "asc";
              const Arrow = order === "desc" ? ChevronDown : ChevronUp;
              const direction = order === "desc" ? "descending" : "ascending";
              return (
                <th scope="col" key={column.id} aria-label={text(header) || `Column ${index}`} aria-sort={order ? direction : "none"}
                  data-narrowed={narrowed(index)}>
                  {display(header)}
                  {interactive && (
                    <Button variant="ghost" aria-label={text(header) || `Column ${index}`}
                      className="absolute inset-0 h-full w-full rounded-none border-0 hover:bg-transparent active:bg-transparent"
                      onClick={() => column.toggleSorting()} />
                  )}
                  {order && <Arrow aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2" />}
                  {index < headers.length && <Boundary index={index} label={text(header)} tracks={tracks} resize={resize} />}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={body} aria-labelledby={captionId}
          tabIndex={0} // NOSONAR(S6845): named row group supports vertical keyboard scrolling
        >
          {visible.map((row) => (
            <tr key={row.id}>
              <td data-narrowed={narrowed(0)}>{row.index + 1}</td>
              {headers.map((_, index) => {
                const cell = row.original[index] ?? "";
                const attributes = { "data-narrowed": narrowed(index + 1), title: narrowed(index + 1) === undefined ? undefined : text(cell) };
                return props.rowHeaders && index === 0 ? <th key={index} scope="row" {...attributes}>{display(cell)}</th> : <td key={index} {...attributes}>{display(cell)}</td>; // NOSONAR(S6479): matrix column positions are fixed; sorting only reorders rows
              })}
            </tr>
          ))}
          {!visible.length && <tr><td className={props.emptyClassName} colSpan={columns.length}>{labels.empty(filter)}</td></tr>}
        </tbody>
      </table>
    </section>
  );
  const metadata = [
    <span key="count" className={cn("ui-table-count", props.countClassName)}>
      {rows.length} {rows.length === 1 ? "row" : "rows"}
    </span>,
  ];
  return { controls, metadata, viewport };
}

export function TableBlock(props: TableProps) {
  const { controls, metadata, viewport } = useDataTable(props);
  return (
    <ContentBlock label={props.caption} title={props.caption} icon={<Table2 aria-hidden="true" />}
      className={props.className} expansion="scroll" metadata={metadata} controls={controls}>
      {viewport}
    </ContentBlock>
  );
}
