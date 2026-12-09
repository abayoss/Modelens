import { cardGlass } from "../glass";
import { memo } from "react";
export interface EnumNodeData {
  name: string;
  values: string[];
  [key: string]: unknown;
}
export const EnumNode = memo(function EnumNode({ data }: { data: EnumNodeData }) {
  return (
    <div
      className={`w-75 overflow-hidden rounded-xl border border-violet-200/80 dark:border-violet-300/25 ${cardGlass}`}
    >
      <div className="flex h-15 items-center gap-2 px-3.5">
        <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-violet-600 dark:bg-violet-950 dark:text-violet-400">
          enum
        </span>
        <span
          className="truncate text-xs font-semibold text-zinc-700 dark:text-zinc-200"
          title={data.name}
        >
          {data.name}
        </span>
      </div>
      {data.values.map((value, i) => (
        <div
          key={`${value}-${i}`}
          className="h-8 truncate border-t border-zinc-100 px-3.5 py-2 font-mono text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400"
          title={value}
        >
          {value}
        </div>
      ))}
    </div>
  );
});
