import { panelGlass } from "./glass";
import {
  groupPath,
  flattenGroups,
  normalizedSelection,
  UNGROUPED,
  type GroupsConfig,
  type IRSchema,
} from "../core";
import { ReactFlowProvider } from "@xyflow/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useUrlState, isText, isOptionalText, isFlag, isNames, isDepth } from "./url-state";
import { fieldReferences } from "./field-references";
import { FieldType } from "./FieldType";
import { Canvas } from "./Canvas";
import { RelationshipDetails } from "./RelationshipDetails";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { domainOf, isEmbedded, scopeSchema } from "./scopes";
import { ScopeTree } from "./ScopeTree";
import { GroupEditor } from "./GroupEditor";
import { readInitialGroups, reloadGroups } from "./group-config";
import { readInitialSchema } from "./project";

const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";
const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600 transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800";
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500";

function ViewToggle({
  label,
  value,
  onChange,
}: { label: string; value: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={onChange}
      className={`flex shrink-0 items-center gap-2 rounded-md px-2 py-1.5 text-[11px] transition focus-visible:outline-2 focus-visible:outline-teal-600 ${value ? "text-zinc-700 dark:text-zinc-200" : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"}`}
    >
      <span
        className={`grid size-3.5 place-items-center rounded border ${value ? "border-teal-600 bg-teal-600 text-white" : "border-zinc-300 dark:border-zinc-600"}`}
      >
        {value && <Icon name="check" className="size-2.5" />}
      </span>
      {label}
    </button>
  );
}

export default function App() {
  const [schema] = useState<IRSchema | null>(readInitialSchema);
  const [domains, setDomains] = useUrlState("scope", [], isNames);
  const [groups, setGroups] = useState<GroupsConfig>(readInitialGroups);
  const [editingGroups, setEditingGroups] = useState(false);
  const [groupsError, setGroupsError] = useState<string | null>(
    () =>
      (window as unknown as { __MODELENS_GROUPS_ERROR__?: string }).__MODELENS_GROUPS_ERROR__ ??
      null,
  );
  const applyGroups = useCallback((next: GroupsConfig) => {
    setGroups(next);
    setGroupsError(null);
  }, []);
  useEffect(() => {
    const refresh = () => {
      void reloadGroups()
        .then((next) => {
          setGroups((previous) =>
            JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
          );
          setGroupsError(null);
        })
        .catch((error) =>
          setGroupsError(error instanceof Error ? error.message : "Could not reload groups"),
        );
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  useEffect(() => {
    setDomains((previous) => {
      const next = normalizedSelection(previous, groups);
      return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
    });
  }, [groups]);
  const [query, setQuery] = useUrlState("q", "", isText);
  const [embedded, setEmbedded] = useUrlState("embedded", false, isFlag);
  const [external, setExternal] = useUrlState("external", true, isFlag);
  const [enums, setEnums] = useUrlState("enums", false, isFlag);
  const [compact, setCompact] = useUrlState("compact", true, isFlag);
  const [snap, setSnap] = useUrlState("snap", true, isFlag);
  const [selected, setSelectedCollection] = useUrlState("collection", null, isOptionalText);
  const [selectedRelation, setSelectedRelation] = useUrlState("relationship", null, isOptionalText);
  const setSelected = useCallback((name: string | null) => {
    setSelectedRelation(null);
    setSelectedCollection(name);
  }, []);
  const selectRelation = useCallback((name: string) => {
    setSelectedCollection(null);
    setSelectedRelation(name);
  }, []);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedRelation(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const [focus, setFocus] = useUrlState("focus", null, isOptionalText);
  const [depth, setDepth] = useUrlState("depth", 1, isDepth);
  const [added, setAdded] = useUrlState("include", [], isNames);
  const [jump, setJump] = useState<{ name: string; serial: number } | null>(null);
  const [sidebar, setSidebar] = useUrlState("sidebar", true, isFlag);
  const project =
    (window as unknown as { __MODELENS_PROJECT__?: string }).__MODELENS_PROJECT__ ?? location.host;
  const projectName = project.split("/").filter(Boolean).at(-1) ?? "Schema explorer";
  const view = useMemo(
    () =>
      schema
        ? scopeSchema(schema, { domains, focus, depth, added, embedded, external, enums }, groups)
        : null,
    [schema, domains, focus, depth, added, embedded, external, enums, groups],
  );
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const table of schema?.tables ?? []) {
      if (!embedded && isEmbedded(table)) continue;
      result.set("all", (result.get("all") ?? 0) + 1);
      for (const group of groupPath(table, groups))
        result.set(group.id, (result.get(group.id) ?? 0) + 1);
    }
    return result;
  }, [schema, embedded, groups]);
  const listed = useMemo(
    () =>
      view?.schema.tables
        .filter((t) => t.name.toLowerCase().includes(query.toLowerCase()))
        .sort(
          (a, b) =>
            Number(view.boundary.has(a.name)) - Number(view.boundary.has(b.name)) ||
            a.name.localeCompare(b.name),
        ) ?? [],
    [view, query],
  );
  const clearScopeContext = useCallback(() => {
    setFocus(null);
    setAdded([]);
    setSelected(null);
    setQuery("");
  }, []);
  const selectDomain = useCallback(
    (id: string | null) => {
      setDomains(id ? [id] : []);
      clearScopeContext();
    },
    [clearScopeContext],
  );
  const toggleGroup = useCallback(
    (id: string) => {
      setDomains((previous) => {
        if (previous.includes(id)) return previous.filter((value) => value !== id);
        const ancestors =
          flattenGroups(groups.groups)
            .find((e) => e.group.id === id)
            ?.path.slice(0, -1)
            .map((group) => group.id) ?? [];
        return normalizedSelection(
          [...previous.filter((value) => !ancestors.includes(value)), id],
          groups,
        );
      });
      clearScopeContext();
    },
    [groups, clearScopeContext],
  );
  const focusHere = useCallback((name: string) => {
    setFocus(name);
    setSelected(name);
    setAdded([]);
    setDepth(1);
  }, []);
  const expandHere = useCallback((name: string) => {
    setAdded((previous) => (previous.includes(name) ? previous : [...previous, name]));
  }, []);
  const openScope = useCallback(
    (name: string) => {
      const table = schema?.tables.find((t) => t.name === name);
      if (!table) return;
      setDomains([groupPath(table, groups).at(-1)!.id]);
      setFocus(null);
      setAdded([]);
      setSelected(name);
      setJump({ name, serial: Date.now() });
    },
    [schema, groups],
  );
  const navigate = useCallback(
    (name: string) => {
      if (view?.schema.tables.some((t) => t.name === name)) {
        setSelected(name);
        setJump({ name, serial: Date.now() });
      } else openScope(name);
    },
    [view, openScope],
  );
  const references = useMemo(() => fieldReferences(schema?.relations ?? []), [schema]);
  const selectedTable = schema?.tables.find((t) => t.name === selected);
  const selectedRelations = useMemo(
    () => schema?.relations.filter((r) => r.fromTable === selected || r.toTable === selected) ?? [],
    [schema, selected],
  );
  const selectedPath =
    domains.length === 1
      ? (flattenGroups(groups.groups).find((e) => e.group.id === domains[0])?.path ?? [UNGROUPED])
      : [];
  const domainLabel = !domains.length
    ? "All collections"
    : domains.length === 1
      ? selectedPath.at(-1)?.name
      : `${domains.length} groups`;
  const layoutKey = JSON.stringify({
    domains: [...domains].sort(),
    focus,
    depth: focus ? depth : 0,
    added: [...added].sort(),
    embedded,
    external,
    enums,
  });
  const globalView = !domains.length && !focus && !added.length && !embedded && !enums && external;

  if (!schema || !view)
    return (
      <div className="grid min-h-dvh place-items-center bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="max-w-sm px-6 text-center">
          <div className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <Icon name="database" className="size-6 text-teal-700" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">No schema loaded</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-500">
            Start Modelens in your project to explore its collections and the relationships between
            them.
          </p>
          <div className="mt-6 flex justify-center">
            <ThemeToggle />
          </div>
        </div>
      </div>
    );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white font-sans text-zinc-800 antialiased dark:bg-zinc-950 dark:text-zinc-200 [--grid-dot:#d7dbe1] [--edge:#b9c2ce] [--edge-active:#0f766e] [--edge-label:#71717a] [--edge-label-bg:#f8f9fb] [--minimap-node:#b7c3ce] [--minimap-mask:#f8f9fb99] [--panel-border:#e4e4e7] [--panel-bg:#fff] dark:[--grid-dot:#303238] dark:[--edge:#4d555f] dark:[--edge-active:#2dd4bf] dark:[--edge-label:#a1a1aa] dark:[--edge-label-bg:#111214] dark:[--minimap-node:#52525b] dark:[--minimap-mask:#111214bb] dark:[--panel-border:#3f3f46] dark:[--panel-bg:#18181b]">
      <div className="relative flex min-h-0 flex-1">
        {sidebar && (
          <aside
            className="absolute inset-y-0 left-0 z-20 flex w-62 shrink-0 flex-col border-r border-zinc-200 bg-white md:relative dark:border-zinc-800 dark:bg-zinc-950"
            aria-label="Schema navigation"
          >
            <div className="shrink-0 border-b border-zinc-100 px-3 py-3 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="grid size-7 place-items-center rounded-lg bg-teal-700 text-white">
                  <Icon name="brand" className="size-4" />
                </div>
                <span className="flex-1 text-[15px] font-semibold tracking-[-0.04em]">
                  Modelens
                </span>
                <button
                  type="button"
                  title="Hide sidebar"
                  aria-label="Hide sidebar"
                  className={iconButton}
                  onClick={() => setSidebar(false)}
                >
                  <Icon name="panel" />
                </button>
              </div>
              <div className="mt-2 flex min-w-0 items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-500" title={project}>
                  {projectName}
                </span>
                <span className="rounded border border-zinc-200 px-1 py-0.5 text-[8px] font-medium tracking-wide text-zinc-400 dark:border-zinc-700">
                  LOCAL
                </span>
              </div>
            </div>
            <div className="px-4 pb-2 pt-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  Explore by group
                </h2>
                <button
                  type="button"
                  aria-label="Manage groups"
                  title="Manage groups"
                  onClick={() => setEditingGroups(true)}
                  className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-teal-700 dark:hover:bg-zinc-800 dark:hover:text-teal-400"
                >
                  <Icon name="layers" className="size-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Click to explore. Check to combine.
              </p>
            </div>
            <ScopeTree
              config={groups}
              counts={counts}
              selected={domains}
              onSelect={selectDomain}
              onToggle={toggleGroup}
            />
            <button
              type="button"
              onClick={() => setEditingGroups(true)}
              className="mx-3 mb-3 flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-200 py-2 text-[10px] font-medium text-zinc-400 hover:border-teal-500 hover:text-teal-700 dark:border-zinc-700 dark:hover:text-teal-400"
            >
              <Icon name="layers" className="size-3" />
              Manage hierarchy
            </button>

            <div className="flex min-h-0 flex-1 flex-col border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between px-4 pb-2 pt-4">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  In this view
                </h2>
                <span className="font-mono text-[10px] text-zinc-400">{view.primary.size}</span>
              </div>
              <label className="mx-3 mb-2 flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 focus-within:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900">
                <Icon name="search" className="size-3.5 text-zinc-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a collection…"
                  aria-label="Search collections in this view"
                  className="h-8 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-zinc-400"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="text-zinc-400"
                  >
                    <Icon name="close" className="size-3" />
                  </button>
                )}
              </label>
              <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
                {listed.map((table) => (
                  <button
                    type="button"
                    key={table.name}
                    onClick={() => navigate(table.name)}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] transition ${selected === table.name ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100" : "text-zinc-500 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-900"}`}
                  >
                    <Icon
                      name={isEmbedded(table) ? "layers" : "database"}
                      className="size-3 shrink-0"
                      style={{ color: domainOf(table, groups).color }}
                    />
                    <span className="min-w-0 flex-1 truncate" title={table.name}>
                      {table.name}
                    </span>
                    {view.boundary.has(table.name) && (
                      <span className="text-[8px] uppercase text-zinc-400">ext</span>
                    )}
                  </button>
                ))}
                {!listed.length && (
                  <p className="px-2 py-5 text-center text-xs text-zinc-400">
                    No matching collections.
                  </p>
                )}
              </div>
            </div>
            <div className="shrink-0 space-y-2 border-t border-zinc-100 px-3 py-2 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                  <span className="size-1.5 rounded-full bg-teal-500" />
                  See how your data connects.
                </span>
                <ThemeToggle />
              </div>
            </div>
          </aside>
        )}

        <main className="relative flex min-w-0 flex-1 flex-col">
          {groupsError && (
            <div
              role="alert"
              className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              <span className="flex-1">Could not load groups: {groupsError}</span>
              <button
                type="button"
                onClick={() => setEditingGroups(true)}
                className="font-medium underline"
              >
                Manage groups
              </button>
            </div>
          )}
          <div className="z-10 flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 bg-white px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex min-w-0 items-center gap-2">
              {!sidebar && (
                <button
                  type="button"
                  className={iconButton}
                  title="Show sidebar"
                  aria-label="Show sidebar"
                  onClick={() => setSidebar(true)}
                >
                  <Icon name="panel" />
                </button>
              )}
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
                <div className="flex min-w-0 items-center gap-2 text-xs font-semibold tracking-tight">
                  <span className="flex min-w-0 items-center gap-1.5">
                    {selectedPath.length
                      ? selectedPath.map((group, index) => (
                          <span key={group.id} className="flex min-w-0 items-center gap-1.5">
                            {index > 0 && (
                              <Icon name="chevron" className="size-3 shrink-0 text-zinc-300" />
                            )}
                            <button
                              type="button"
                              onClick={() => selectDomain(group.id)}
                              className="truncate hover:text-teal-700 dark:hover:text-teal-400"
                              title={group.name}
                            >
                              {group.name}
                            </button>
                          </span>
                        ))
                      : domainLabel}
                  </span>
                  {focus && (
                    <>
                      <Icon name="chevron" className="size-3 text-zinc-300" />
                      <span
                        className="max-w-56 truncate text-teal-700 dark:text-teal-400"
                        title={focus}
                      >
                        {focus}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[10px] text-zinc-400">
                  {view.primary.size} collections<span className="mx-1.5 text-zinc-300">/</span>
                  {view.schema.relations.length} relationships
                  {external && view.boundary.size > 0 && (
                    <span className="ml-2 text-zinc-400">+ {view.boundary.size} external</span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {focus && (
                <>
                  <div className="flex gap-0.5 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
                    {[1, 2].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDepth(n)}
                        aria-pressed={depth === n}
                        className={`rounded-md px-2.5 py-1.5 text-[10px] font-medium ${depth === n ? "bg-white text-zinc-800 shadow-sm dark:bg-zinc-700 dark:text-white" : "text-zinc-400"}`}
                      >
                        {n} {n === 1 ? "hop" : "hops"}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => {
                      setFocus(null);
                      setAdded([]);
                      setSelected(null);
                    }}
                  >
                    <Icon name="arrow" className="size-3 -rotate-180" />
                    Back to scope
                  </button>
                </>
              )}
              {domains.length > 0 && (
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => selectDomain(null)}
                >
                  Show all
                  <Icon name="arrow" className="size-3" />
                </button>
              )}
            </div>
          </div>
          <div className="z-10 flex h-9 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-zinc-200/70 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-1">
              <ViewToggle
                label="Key fields"
                value={compact}
                onChange={() => setCompact((v) => !v)}
              />
              <span className="mx-1 h-3 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800" />
              <ViewToggle
                label="External refs"
                value={external}
                onChange={() => setExternal((v) => !v)}
              />
              <ViewToggle
                label="Embedded"
                value={embedded}
                onChange={() => {
                  setEmbedded((v) => !v);
                  setSelected(null);
                }}
              />
              <ViewToggle label="Enums" value={enums} onChange={() => setEnums((v) => !v)} />
            </div>
            <ViewToggle label="Snap to grid" value={snap} onChange={() => setSnap((v) => !v)} />
          </div>
          <div className="relative min-h-0 flex-1">
            <ReactFlowProvider key={layoutKey}>
              <Canvas
                schema={view.schema}
                groups={groups}
                fullSchema={schema}
                boundary={view.boundary}
                layoutKey={layoutKey}
                globalView={globalView}
                compact={compact}
                snap={snap}
                selected={selected}
                selectedRelation={selectedRelation}
                onSelectRelation={selectRelation}
                jump={jump}
                focus={focus}
                onSelect={setSelected}
                onFocus={focusHere}
                onExpand={expandHere}
                project={project}
              />
            </ReactFlowProvider>
            {selectedRelation && view.schema.relations.some((r) => r.name === selectedRelation) && (
              <RelationshipDetails
                relation={schema.relations.find((r) => r.name === selectedRelation)!}
                schema={schema}
                groups={groups}
                onClose={() => setSelectedRelation(null)}
                onNavigate={navigate}
              />
            )}
            {selected && (
              <aside
                className={`absolute inset-y-3 right-3 z-20 flex w-77 max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-xl border ${panelGlass}`}
                aria-label="Collection details"
              >
                <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2 dark:border-zinc-800">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                    Collection details
                  </span>
                  <button
                    type="button"
                    className={iconButton}
                    title="Close details"
                    aria-label="Close details"
                    onClick={() => setSelected(null)}
                  >
                    <Icon name="close" className="size-3.5" />
                  </button>
                </div>
                <div className="px-4 pb-4 pt-4">
                  <div className="mb-3 flex items-center gap-2 text-[10px] text-zinc-400">
                    <span
                      className="size-1.5 rounded-full"
                      style={{
                        backgroundColor: selectedTable
                          ? domainOf(selectedTable, groups).color
                          : "#a1a1aa",
                      }}
                    />
                    {selectedTable
                      ? groupPath(selectedTable, groups)
                          .map((group) => group.name)
                          .join(" / ")
                      : "Unresolved reference"}
                  </div>
                  <h2 className="break-words text-base font-semibold leading-snug tracking-tight">
                    {selected}
                  </h2>
                  {selectedTable?.sourcePath && (
                    <p className="mt-2 break-all font-mono text-[9px] leading-relaxed text-zinc-400">
                      {selectedTable.sourcePath}
                    </p>
                  )}
                  <div className="mt-4 flex gap-2">
                    {selectedTable && (
                      <button
                        type="button"
                        className={primaryButton}
                        onClick={() => focusHere(selected)}
                      >
                        <Icon name="focus" className="size-3.5" />
                        Focus here
                      </button>
                    )}
                    {view.boundary.has(selected) && selectedTable && (
                      <button
                        type="button"
                        className={secondaryButton}
                        onClick={() => openScope(selected)}
                      >
                        Open scope
                        <Icon name="arrow" className="size-3" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {selectedTable && (
                    <>
                      <div className="flex items-center justify-between border-y border-zinc-100 bg-zinc-50/70 px-4 py-2 text-[9px] font-semibold uppercase tracking-wider text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/50">
                        <span>Fields</span>
                        <span>{selectedTable.columns.length}</span>
                      </div>
                      <div className="py-1">
                        {selectedTable.columns.map((c) => (
                          <div
                            key={c.name}
                            className="flex items-center gap-2 px-4 py-2 text-[10px]"
                          >
                            <span className="w-3 shrink-0 text-amber-600">
                              {c.isPrimaryKey && <Icon name="key" className="size-3" />}
                            </span>
                            <span className="min-w-0 flex-1 break-all font-mono text-zinc-600 dark:text-zinc-300">
                              {c.name}
                              {c.nullable && <span className="text-zinc-400">?</span>}
                            </span>
                            <FieldType
                              field={c}
                              references={references.get(selectedTable.name)?.get(c.name)}
                            />
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between border-y border-zinc-100 bg-zinc-50/70 px-4 py-2 text-[9px] font-semibold uppercase tracking-wider text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/50">
                    <span>Relationships</span>
                    <span>{selectedRelations.length}</span>
                  </div>
                  <div className="space-y-1 p-2">
                    {selectedRelations.map((r) => {
                      const other = r.fromTable === selected ? r.toTable : r.fromTable;
                      const known = schema.tables.some((t) => t.name === other);
                      return (
                        <button
                          key={r.name}
                          type="button"
                          onClick={() => selectRelation(r.name)}
                          aria-label={`Relationship from ${r.fromTable} to ${r.toTable}`}
                          className="flex w-full items-start gap-2 rounded-lg p-2 text-left hover:bg-zinc-50 disabled:cursor-default dark:hover:bg-zinc-800"
                        >
                          <Icon name="link" className="mt-0.5 size-3 shrink-0 text-teal-600" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-medium" title={other}>
                              {other}
                            </div>
                            <div className="mt-1 truncate font-mono text-[9px] text-zinc-400">
                              {r.fromTable === selected
                                ? r.fromColumns.join(", ")
                                : r.toColumns.join(", ") || "_id"}
                              {!known ? " · unresolved" : ""}
                            </div>
                          </div>
                          <Icon name="chevron" className="mt-0.5 size-3 shrink-0 text-zinc-300" />
                        </button>
                      );
                    })}
                    {!selectedRelations.length && (
                      <p className="px-2 py-3 text-[11px] text-zinc-400">
                        No recorded relationships.
                      </p>
                    )}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </main>
      </div>
      {editingGroups && (
        <GroupEditor
          config={groups}
          schema={schema}
          onSave={applyGroups}
          onClose={() => setEditingGroups(false)}
        />
      )}
    </div>
  );
}
