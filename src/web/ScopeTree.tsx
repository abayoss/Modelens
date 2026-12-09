import { flattenGroups, UNGROUPED, type GroupsConfig, type ScopeGroup } from "../core";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

export function ScopeTree({
  config,
  counts,
  selected,
  onSelect,
  onToggle,
}: {
  config: GroupsConfig;
  counts: Map<string, number>;
  selected: string[];
  onSelect: (id: string | null) => void;
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  useEffect(() => {
    const paths = flattenGroups(config.groups)
      .filter((e) => selected.includes(e.group.id))
      .flatMap((e) => e.path.slice(0, -1).map((g) => g.id));
    setOpen((previous) => new Set([...previous, ...paths]));
  }, [config, selected]);
  const render = (group: ScopeGroup, depth: number, color: string) => {
    const exact = selected.includes(group.id);
    const descendants = flattenGroups(group.children ?? []).some((e) =>
      selected.includes(e.group.id),
    );
    const hasChildren = !!group.children?.length;
    const expanded = open.has(group.id);
    return (
      <div key={group.id}>
        <div
          className={`group flex min-h-8 items-center gap-1 rounded-lg pr-2 transition ${exact ? "bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200" : "text-zinc-500 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-900"}`}
          style={{ paddingLeft: depth * 13 + 2 }}
        >
          {hasChildren ? (
            <button
              type="button"
              aria-label={`${expanded ? "Collapse" : "Expand"} ${group.name}`}
              aria-expanded={expanded}
              onClick={() =>
                setOpen((previous) => {
                  const next = new Set(previous);
                  next.has(group.id) ? next.delete(group.id) : next.add(group.id);
                  return next;
                })
              }
              className="grid size-5 shrink-0 place-items-center rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
            >
              <Icon
                name="chevron"
                className={`size-3 transition-transform ${expanded ? "rotate-90" : ""}`}
              />
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}
          <button
            type="button"
            title={`Combine ${group.name} with other groups`}
            aria-label={`Include ${group.name}`}
            aria-pressed={exact}
            onClick={() => onToggle(group.id)}
            className={`grid size-3.5 shrink-0 place-items-center rounded border ${exact ? "border-teal-600 bg-teal-600 text-white" : descendants ? "border-teal-500 text-teal-600" : "border-zinc-300 text-zinc-400 dark:border-zinc-600"}`}
          >
            {exact ? (
              <Icon name="check" className="size-2.5" />
            ) : descendants ? (
              <span className="h-px w-1.5 bg-current" />
            ) : null}
          </button>
          <button
            type="button"
            title={group.name}
            onClick={() => {
              onSelect(group.id);
              if (hasChildren) setOpen((previous) => new Set([...previous, group.id]));
            }}
            className={`flex min-w-0 flex-1 items-center gap-2 py-2 pl-1.5 text-left text-[11px] ${exact ? "font-medium" : ""}`}
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: group.color ?? color }}
            />
            <span className="truncate">{group.name}</span>
          </button>
          <span className="font-mono text-[9px] text-zinc-400">{counts.get(group.id) ?? 0}</span>
        </div>
        {hasChildren && expanded && (
          <div>
            {group.children!.map((child) => render(child, depth + 1, group.color ?? color))}
          </div>
        )}
      </div>
    );
  };
  return (
    <nav
      className="max-h-[48vh] min-h-24 shrink-0 overflow-y-auto px-2.5 pb-3"
      aria-label="Collection groups"
    >
      <button
        type="button"
        aria-pressed={!selected.length}
        onClick={() => onSelect(null)}
        className={`mb-1 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs ${!selected.length ? "bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" : "text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-900"}`}
      >
        <Icon name="grid" className="size-3.5" />
        <span>All collections</span>
        <span className="ml-auto font-mono text-[10px] text-zinc-400">
          {counts.get("all") ?? 0}
        </span>
      </button>
      {config.groups.map((group) => render(group, 0, group.color ?? "#64748b"))}
      {(!!counts.get(UNGROUPED.id) || !config.groups.length) &&
        render(UNGROUPED, 0, UNGROUPED.color!)}
    </nav>
  );
}
