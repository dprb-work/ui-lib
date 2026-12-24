import {
  columnFilteringFeature, createFilteredRowModel, createPaginatedRowModel, createSortedRowModel,
  filterFn_includesString, globalFilteringFeature, rowPaginationFeature, rowSortingFeature,
  tableFeatures, useTable, type ColumnDef,
} from "@tanstack/react-table";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";

import { cn } from "../cn";
import type { DataTableLabels, DataTableProps } from "../data-table";
import { Button } from "./Button";
import { Boundary, SearchField } from "./DataTableParts";
import { IconButton } from "./IconButton";
import { SelectInput } from "./Inputs";

const interactiveThreshold = 10;
const idWidthRem = 4;
const dataWidthRem = 7;
const maxInitialWidthRem = 18;
const cellPaddingRem = 2;
const averageCharactersPerRem = 2;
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
export type TableProps = Omit<DataTableProps, "headers" | "rows"> & {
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
