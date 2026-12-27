import { TableBlock } from "./components/TableBlock";

export type DataTableLabels = {
  filter: string;
  filterPlaceholder: string;
  empty: (filter: string) => string;
  // The caption's row count, such as "40 rows", or "12 of 40" while a filter hides rows; also announced after filtering.
  count: (shown: number, total: number) => string;
};

export type DataTableProps = {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  interactive?: boolean;
  labels?: Partial<DataTableLabels>;
  className?: string;
  toolbarClassName?: string;
  filterClassName?: string;
  filterInputClassName?: string;
  scrollClassName?: string;
  tableClassName?: string;
  emptyClassName?: string;
  countClassName?: string;
};

export function DataTable(props: DataTableProps) {
  return <TableBlock {...props} />;
}
