import { Table2 } from "lucide-react";

import { ContentBlock } from "./ContentBlock";
import { type TableProps, useDataTable } from "./DataTable";

export function TableBlock(props: TableProps) {
  const { controls, metadata, viewport } = useDataTable(props);
  return (
    <ContentBlock label={props.caption} title={props.caption} icon={<Table2 aria-hidden="true" />}
      className={props.className} expansion="scroll" metadata={metadata} controls={controls}>
      {viewport}
    </ContentBlock>
  );
}
