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
  empty: (filter) => `No rows match “${filter}”.`,
  count: (start, end, filtered, total) => {
    const suffix = filtered === total ? "" : ` (${total} total)`;
    return `Showing ${start}–${end} of ${filtered} filtered rows${suffix}.`;
  },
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

function Boundary({ index, label, tracks, resize }: {
  index: number; label: string; tracks: number[]; resize: (widths: number[]) => void;
}) {
  const drag = useRef<{ start: number; widths: number[] } | null>(null);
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
        drag.current = { start: event.clientX, widths: columnWidths(event.currentTarget) };
      }}
      onPointerMove={(event) => {
        if (drag.current && event.currentTarget.hasPointerCapture(event.pointerId)) {
          resize(transfer(drag.current.widths, index, event.clientX - drag.current.start));
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        resize(transfer(columnWidths(event.currentTarget), index, event.key === "ArrowLeft" ? -keyboardStep : keyboardStep));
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
    <TextInput ref={input} autoFocus aria-label={label} placeholder={placeholder}
      value={value} onChange={(event) => change(event.currentTarget.value)}
      className={cn("h-8 text-[.8125rem] text-ui-foreground pointer-coarse:h-11", className)} />
  );
}

export function useDataTable(props: TableProps) {
  const { caption, headers, rows, interactive = rows.length >= interactiveThreshold, pageSizes = [10, 25, 50, 100], initialPageSize = 25 } = props;
  const labels = { ...defaultLabels, ...props.labels };
  const captionId = useId();
  const columns = useMemo(() => columnsFor(headers), [headers]);
  const [widths, resize] = useState<number[]>([]);
  const [searching, setSearching] = useState(false);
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
  const filter = String(table.state.globalFilter ?? "");
  const changeFilter = (value: string) => table.setGlobalFilter(value);
  // A chart's range selector shares the search overlay without becoming table state.
  const controls = (mode: "inline" | "fullscreen", leading?: ReactNode) => {
    if (!interactive) return leading ?? null;
    const close = () => setSearching(false);
    return (
      <div data-mode={mode} className={cn("ui-table-controls flex shrink-0 items-center", props.toolbarClassName)}>
        <div className="relative">
          {/* Preserve every covered control's footprint while the query is visible. */}
          <div className={cn("flex items-center", searching && "invisible")} aria-hidden={searching} inert={searching}>
            {leading}
            <span className="ui-table-page-size">
              <SelectInput density="compact" appearance="line" label={labels.rowsPerPage} value={String(pageSize)}
                className={cn("h-8 w-12 pl-2 text-ui-foreground pointer-coarse:h-11", props.pageSizeClassName)}
                onValueChange={(value) => table.setPageSize(Number(value))}
                options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))} />
            </span>
            <nav aria-label={labels.pages} className={cn("flex items-center tabular-nums", props.paginationClassName)}>
              <IconButton label={labels.previous} className="pointer-coarse:size-11" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}><ChevronLeft /></IconButton>
              <span className="min-w-10 text-center whitespace-nowrap">{start}–{end}</span>
              <IconButton label={labels.next} className="pointer-coarse:size-11" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}><ChevronRight /></IconButton>
            </nav>
          </div>
          {searching && (
            <div className={cn("absolute inset-0", props.filterClassName)}>
              <SearchField label={labels.filter} placeholder={labels.filterPlaceholder} value={filter}
                change={changeFilter} close={close} className={props.filterInputClassName} />
            </div>
          )}
        </div>
        {/* aria-description, not an own aria-describedby: Radix adds the open tooltip (the same filter) to aria-describedby,
            which then replaces aria-description, so the filter is described once whether or not the tooltip shows. */}
        <IconButton label={labels.filter} tooltip={filter || undefined} aria-expanded={searching}
          aria-description={filter || undefined} indicator={Boolean(filter)}
          className={cn("shrink-0 pointer-coarse:size-11", searching && "text-ui-accent")}
          onClick={searching ? close : () => setSearching(true)}>
          <Search />
        </IconButton>
        <span className="sr-only" aria-live="polite">{labels.count(start, end, filtered, rows.length)}</span>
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
  const tracks = widths.length === columns.length ? widths : initialWidths;
  const visible = table.getRowModel().rows;
  const viewport = (
    <section aria-labelledby={`${captionId} ${captionId}-axis`} className={cn("flex min-h-0 flex-auto overflow-x-auto", props.scrollClassName)}
      tabIndex={0} // NOSONAR(S6845): named viewport supports horizontal keyboard scrolling
    >
      <span hidden id={`${captionId}-axis`}>columns</span>
      <table className={cn("ui-data-table", props.tableClassName)}
        style={{
          minWidth: `var(--table-print-width, ${initialWidths.reduce((sum, width) => sum + width)}rem)`,
          gridTemplateColumns: tracks.map((width) => `${width}fr`).join(" "),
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
                <th scope="col" key={column.id} aria-label={text(header) || `Column ${index}`} aria-sort={order ? direction : "none"}>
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
        <tbody aria-labelledby={captionId}
          tabIndex={0} // NOSONAR(S6845): named row group supports vertical keyboard scrolling
        >
          {visible.map((row) => (
            <tr key={row.id}>
              <td>{row.index + 1}</td>
              {headers.map((_, index) => {
                const content = display(row.original[index] ?? "");
                return props.rowHeaders && index === 0 ? <th key={index} scope="row">{content}</th> : <td key={index}>{content}</td>; // NOSONAR(S6479): matrix column positions are fixed; sorting only reorders rows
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
