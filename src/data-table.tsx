import { TableBlock } from "./components/TableBlock";

export type DataTableLabels = {
  filter: string;
  filterPlaceholder: string;
  rowsPerPage: string;
  pages: string;
  previous: string;
  next: string;
  empty: (filter: string) => string;
  count: (start: number, end: number, filtered: number, total: number) => string;
};

export type DataTableProps = {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  interactive?: boolean;
  pageSizes?: readonly number[];
  initialPageSize?: number;
  labels?: Partial<DataTableLabels>;
  className?: string;
  toolbarClassName?: string;
  filterClassName?: string;
  filterInputClassName?: string;
  pageSizeClassName?: string;
  scrollClassName?: string;
  tableClassName?: string;
  emptyClassName?: string;
  paginationClassName?: string;
  countClassName?: string;
};

export function DataTable(props: DataTableProps) {
  return <TableBlock {...props} />;
}
