import { cardGlass } from "../glass";
import type { Column } from "../../core";
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react";
import { memo, useEffect } from "react";
import { FieldType } from "../FieldType";
import { Icon } from "../Icon";
import {
  columnHandle,
  DEFAULT_SOURCE_HANDLE_LEFT,
  DEFAULT_SOURCE_HANDLE_RIGHT,
  DEFAULT_TARGET_HANDLE_LEFT,
  DEFAULT_TARGET_HANDLE_RIGHT,
} from "./graph";

export interface DisplayColumn extends Column {
  isForeignKey: boolean;
  references?: string[];
  hasHandles?: boolean;
}
export interface TableNodeData {
  name: string;
  comment: string | null;
  columns: DisplayColumn[];
  allColumns?: DisplayColumn[];
  unresolved?: boolean;
  external?: boolean;
  embedded?: boolean;
  selected?: boolean;
  domainName?: string;
  domainColor?: string;
  expanded?: boolean;
  onToggle?: () => void;
  onFocus?: () => void;
  onExpand?: () => void;
  [key: string]: unknown;
}

const handleClass = "!size-1.5 !border-0 !bg-zinc-400 dark:!bg-zinc-500";
function ColumnRow({ col }: { col: DisplayColumn }) {
  return (
    <div className="relative flex h-8 items-center gap-2 border-t border-zinc-100 px-3.5 text-[11px] dark:border-zinc-800/70">
      {col.hasHandles &&
        [Position.Left, Position.Right].flatMap((side) =>
          ["source", "target"].map((role) => (
            <Handle
              key={`${side}-${role}`}
              type={role as "source" | "target"}
              position={side}
              id={columnHandle(
                col.name,
                role as "source" | "target",
                side === Position.Left ? "left" : "right",
              )}
              className={handleClass}
            />
          )),
        )}
      <span className="grid size-3 shrink-0 place-items-center">
        {col.isPrimaryKey ? (
          <Icon name="key" className="size-3 text-amber-600 dark:text-amber-400" />
        ) : col.isForeignKey ? (
          <Icon name="link" className="size-3 text-teal-600 dark:text-teal-400" />
        ) : (
          <span className="size-1 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        )}
      </span>
      <span
        className="min-w-0 flex-1 truncate font-mono text-zinc-700 dark:text-zinc-200"
        title={col.name}
      >
        {col.name}
        {col.nullable ? <span className="text-zinc-400">?</span> : null}
      </span>
      <FieldType field={col} references={col.references} />
      {col.isUnique && !col.isPrimaryKey ? (
        <span title="Unique" className="text-[9px] font-semibold text-violet-500">
          U
        </span>
      ) : null}
    </div>
  );
}

function TableNodeComponent({ data }: { data: TableNodeData }) {
  const total = data.allColumns?.length ?? data.columns.length;
  const updateNodeInternals = useUpdateNodeInternals();
  useEffect(() => {
    updateNodeInternals(data.name);
  }, [data.columns, data.name, updateNodeInternals]);
  return (
    <div
      className={`w-75 select-none overflow-hidden rounded-xl border ${cardGlass} transition-[border-color,box-shadow] ${data.selected ? "border-teal-600 ring-2 ring-teal-600/15 dark:border-teal-400" : data.external || data.unresolved ? "border-dashed border-zinc-300 dark:border-zinc-600" : "border-white/90 dark:border-white/20"}`}
      title={data.comment ?? undefined}
    >
      {[
        [Position.Left, "source", DEFAULT_SOURCE_HANDLE_LEFT],
        [Position.Right, "source", DEFAULT_SOURCE_HANDLE_RIGHT],
        [Position.Left, "target", DEFAULT_TARGET_HANDLE_LEFT],
        [Position.Right, "target", DEFAULT_TARGET_HANDLE_RIGHT],
      ].map(([side, role, id]) => (
        <Handle
          key={id}
          type={role as "source" | "target"}
          position={side as Position}
          id={id}
          className={`${handleClass} !top-8 !opacity-0`}
        />
      ))}
      <div className="flex h-15 items-center gap-2.5 px-3.5">
        <div
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-zinc-50 dark:bg-zinc-800"
          style={{ color: data.domainColor }}
        >
          <Icon name={data.embedded ? "layers" : "database"} className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="truncate text-xs font-semibold tracking-[-0.01em] text-zinc-900 dark:text-zinc-100"
            title={data.name}
          >
            {data.name}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-400">
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: data.domainColor ?? "#a1a1aa" }}
            />
            {data.unresolved
              ? "Unresolved reference"
              : data.external
                ? "External reference"
                : data.embedded
                  ? "Embedded schema"
                  : (data.domainName ?? "Collection")}
          </div>
        </div>
        {!data.unresolved && (
          <button
            type="button"
            title="Focus on this collection"
            aria-label={`Focus on ${data.name}`}
            onClick={(e) => {
              e.stopPropagation();
              data.onFocus?.();
            }}
            className="nodrag nopan grid size-6 place-items-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-teal-700 dark:hover:bg-zinc-800 dark:hover:text-teal-400"
          >
            <Icon name="focus" className="size-3.5" />
          </button>
        )}
      </div>
      <div
        className="overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none"
        style={{ height: data.columns.length * 32 }}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && event.propertyName === "height")
            updateNodeInternals(data.name);
        }}
      >
        {data.columns.map((col) => (
          <ColumnRow key={col.name} col={col} />
        ))}
      </div>
      <div className="flex h-9 items-center justify-between border-t border-zinc-100 px-3.5 text-[10px] text-zinc-400 dark:border-zinc-800">
        <span>
          {total} {total === 1 ? "field" : "fields"}
        </span>
        {data.external ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onExpand?.();
            }}
            className="nodrag nopan flex items-center gap-1 font-medium text-teal-700 hover:text-teal-900 dark:text-teal-400"
          >
            <Icon name="plus" className="size-3" />
            Expand here
          </button>
        ) : !data.unresolved && data.onToggle ? (
          <button
            type="button"
            aria-expanded={!!data.expanded}
            onClick={(e) => {
              e.stopPropagation();
              data.onToggle?.();
            }}
            className="nodrag nopan flex items-center gap-1 font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            {data.expanded
              ? "Key fields"
              : total > data.columns.length
                ? `Show ${total - data.columns.length} more`
                : "All fields"}
            <Icon
              name="chevron"
              className={`size-3 transition-transform duration-200 ease-out motion-reduce:transition-none ${data.expanded ? "-rotate-90" : "rotate-90"}`}
            />
          </button>
        ) : null}
      </div>
    </div>
  );
}
export const TableNode = memo(TableNodeComponent);
