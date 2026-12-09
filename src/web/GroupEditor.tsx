import { panelGlass } from "./glass";
import {
  assignmentKey,
  flattenGroups,
  moveGroup,
  parseGroupsConfig,
  removeGroup,
  UNGROUPED,
  type GroupsConfig,
  type IRSchema,
} from "../core";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";
import { persistGroups, reloadGroups } from "./group-config";

const input =
  "h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10 dark:border-zinc-700 dark:bg-zinc-900";
const button =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800";

export function GroupEditor({
  config,
  schema,
  onSave,
  onClose,
}: {
  config: GroupsConfig;
  schema: IRSchema;
  onSave: (config: GroupsConfig) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(() => structuredClone(config));
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [groupQuery, setGroupQuery] = useState("");
  const [all, setAll] = useState(true);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState("");
  const [limit, setLimit] = useState(40);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [jsonMode, setJsonMode] = useState(false);
  const [json, setJson] = useState("");
  const entries = useMemo(() => flattenGroups(draft.groups), [draft]);
  const active = entries.find((e) => e.group.id === selected);
  const models = useMemo(
    () =>
      schema.tables.filter(
        (t) => t.kind !== "embedded" && !t.comment?.startsWith("Embedded schema definition"),
      ),
    [schema],
  );
  const visible = useMemo(() => {
    const branch = new Set(active ? flattenGroups([active.group]).map((e) => e.group.id) : []);
    return models
      .filter(
        (t) =>
          (all || !active || branch.has(draft.assignments[assignmentKey(t)]!)) &&
          (t.name + " " + (t.sourcePath ?? "")).toLowerCase().includes(query.toLowerCase()),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [models, active, draft, query, all]);
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(config) ||
    (jsonMode && json !== JSON.stringify(draft, null, 2));
  useEffect(() => {
    dialog.current?.showModal();
    return () => dialog.current?.close();
  }, []);
  const updateName = (name: string) =>
    setDraft((previous) => {
      const next = structuredClone(previous);
      const node = flattenGroups(next.groups).find((e) => e.group.id === selected)?.group;
      if (node) node.name = name;
      return next;
    });
  const add = (parentId: string | null) => {
    const next = structuredClone(draft);
    const id = crypto.randomUUID();
    const group = { id, name: "New group" };
    const parent = parentId
      ? flattenGroups(next.groups).find((e) => e.group.id === parentId)
      : null;
    if (parent && parent.depth >= 3) return;
    if (parent) (parent.group.children ??= []).push(group);
    else next.groups.push(group);
    setDraft(next);
    setSelected(id);
    setTarget(id);
    setAll(true);
    setChecked(new Set());
    setError(null);
  };
  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const valid = parseGroupsConfig(jsonMode ? JSON.parse(json) : draft);
      const saved = await persistGroups(valid);
      onSave(saved);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save grouping.");
    } finally {
      setSaving(false);
    }
  };
  const assign = () => {
    setDraft((previous) => {
      const next = structuredClone(previous);
      for (const key of checked) {
        if (target) next.assignments[key] = target;
        else delete next.assignments[key];
      }
      return next;
    });
    setChecked(new Set());
  };
  const chooseGroup = (id: string) => {
    setSelected(id);
    setTarget(id);
    setAll(false);
    setChecked(new Set());
    setQuery("");
    setLimit(40);
  };
  const close = () => {
    if (saving) return;
    onClose();
  };

  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="group-editor-title"
      className={`m-auto max-h-[90dvh] w-[1060px] max-w-[95vw] overflow-hidden rounded-2xl border p-0 text-zinc-800 backdrop:bg-zinc-950/20 backdrop:backdrop-blur-sm dark:text-zinc-200 ${panelGlass}`}
    >
      <div className="flex h-[86dvh] max-h-[850px] min-h-0 flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="grid size-9 place-items-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
            <Icon name="layers" className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="group-editor-title" className="text-sm font-semibold">
              Organize collections
            </h2>
            <p className="mt-1 text-[11px] text-zinc-400">
              Three levels, your structure. Changes apply when you save.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            className={button}
            onClick={() => {
              if (jsonMode) {
                try {
                  setDraft(parseGroupsConfig(JSON.parse(json)));
                  setJsonMode(false);
                  setError(null);
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Invalid JSON");
                }
              } else {
                setJson(JSON.stringify(draft, null, 2));
                setJsonMode(true);
              }
            }}
          >
            {jsonMode ? "Visual editor" : "Edit JSON"}
          </button>
          <button
            type="button"
            onClick={close}
            disabled={saving}
            aria-label="Close group editor"
            className="grid size-8 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Icon name="close" />
          </button>
        </header>
        {error && (
          <div
            role="alert"
            className="shrink-0 border-b border-rose-100 bg-rose-50 px-5 py-3 text-xs text-rose-700 dark:border-rose-950 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {error}
          </div>
        )}
        {jsonMode ? (
          <div className="min-h-0 flex-1 p-4">
            <label htmlFor="group-json" className="mb-2 block text-[11px] text-zinc-500">
              Configuration · stable IDs keep saved layouts intact when you rename groups.
            </label>
            <textarea
              id="group-json"
              value={json}
              onChange={(e) => setJson(e.target.value)}
              spellCheck={false}
              className="h-[calc(100%-24px)] w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 p-4 font-mono text-[11px] leading-relaxed outline-none focus:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <section
              className="flex w-64 shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800"
              aria-label="Group hierarchy"
            >
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Hierarchy
                </span>
                <button
                  type="button"
                  className="flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400"
                  onClick={() => add(null)}
                >
                  <Icon name="plus" className="size-3.5" />
                  New group
                </button>
              </div>
              <label className="mx-3 mb-2 flex items-center gap-2 rounded-lg border border-zinc-200 px-2.5 dark:border-zinc-700">
                <Icon name="search" className="size-3 text-zinc-400" />
                <input
                  aria-label="Find a group"
                  placeholder="Find a group…"
                  value={groupQuery}
                  onChange={(event) => setGroupQuery(event.target.value)}
                  className="h-8 min-w-0 flex-1 bg-transparent text-[11px] outline-none"
                />
              </label>
              <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {entries
                  .filter((entry) =>
                    entry.path.some((group) =>
                      group.name.toLowerCase().includes(groupQuery.toLowerCase()),
                    ),
                  )
                  .map((e) => (
                    <button
                      key={e.group.id}
                      type="button"
                      onClick={() => chooseGroup(e.group.id)}
                      style={{ paddingLeft: 10 + (e.depth - 1) * 14 }}
                      className={`flex w-full items-center gap-2 rounded-lg py-2 pr-2 text-left text-[11px] ${e.group.id === selected ? "bg-teal-50 font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-200" : "text-zinc-500 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-900"}`}
                    >
                      <span
                        className="size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: e.group.color ?? e.path[0]?.color ?? "#a1a1aa" }}
                      />
                      <span className="truncate">{e.group.name || "Untitled group"}</span>
                    </button>
                  ))}
                {!entries.length && (
                  <p className="px-3 py-6 text-xs leading-relaxed text-zinc-400">
                    Add a group, then assign collections to it. You can nest groups up to three
                    levels.
                  </p>
                )}
              </div>
            </section>
            <section className="flex min-w-0 flex-1 flex-col">
              {active ? (
                <div className="shrink-0 border-b border-zinc-100 p-4 dark:border-zinc-800">
                  <div className="mb-3 flex items-center gap-1 text-[10px] text-zinc-400">
                    {active.path.map((g, i) => (
                      <span key={g.id} className="flex min-w-0 items-center gap-1">
                        {i > 0 && <Icon name="chevron" className="size-2.5 shrink-0" />}
                        <span className="truncate">{g.name}</span>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-end gap-3">
                    <label className="min-w-0 flex-1">
                      <span className="mb-1.5 block text-[10px] font-medium text-zinc-500">
                        Group name
                      </span>
                      <input
                        className={input}
                        value={active.group.name}
                        maxLength={80}
                        onChange={(e) => updateName(e.target.value)}
                      />
                    </label>
                    <label className="w-48">
                      <span className="mb-1.5 block text-[10px] font-medium text-zinc-500">
                        Parent group
                      </span>
                      <select
                        className={input}
                        value={active.parentId ?? ""}
                        onChange={(e) => {
                          try {
                            setDraft(moveGroup(draft, active.group.id, e.target.value || null));
                            setError(null);
                          } catch (error) {
                            setError(error instanceof Error ? error.message : "Cannot move group");
                          }
                        }}
                      >
                        <option value="">Top level</option>
                        {entries
                          .filter(
                            (e) => !e.path.some((g) => g.id === active.group.id) && e.depth < 3,
                          )
                          .map((e) => (
                            <option key={e.group.id} value={e.group.id}>
                              {e.path.map((g) => g.name).join(" / ")}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label title="Group color" className="block">
                      <span className="mb-1.5 block text-[10px] font-medium text-zinc-500">
                        Color
                      </span>
                      <input
                        type="color"
                        aria-label="Group color"
                        className="h-9 w-10 cursor-pointer rounded-lg border border-zinc-200 bg-transparent p-1 dark:border-zinc-700"
                        value={
                          [...active.path].reverse().find((group) => group.color)?.color ??
                          "#64748b"
                        }
                        onChange={(e) =>
                          setDraft((previous) => {
                            const next = structuredClone(previous);
                            flattenGroups(next.groups).find(
                              (x) => x.group.id === selected,
                            )!.group.color = e.target.value;
                            return next;
                          })
                        }
                      />
                    </label>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <button
                      type="button"
                      className="flex items-center gap-1 text-[11px] text-teal-700 disabled:text-zinc-300 dark:text-teal-400 dark:disabled:text-zinc-600"
                      disabled={active.depth >= 3}
                      onClick={() => add(active.group.id)}
                    >
                      <Icon name="plus" className="size-3" />
                      Add subgroup{active.depth >= 3 ? " · level 3 reached" : ""}
                    </button>
                    <button
                      type="button"
                      className="text-[10px] text-rose-500 hover:text-rose-700"
                      title="Collections are moved to Ungrouped; no schemas are deleted"
                      onClick={() => {
                        setDraft(removeGroup(draft, active.group.id));
                        setSelected(null);
                        setAll(true);
                        setChecked(new Set());
                        setTarget("");
                      }}
                    >
                      Delete branch
                    </button>
                  </div>
                </div>
              ) : (
                <div className="shrink-0 border-b border-zinc-100 px-4 py-4 dark:border-zinc-800">
                  <h3 className="text-sm font-medium">Assign collections</h3>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    Select a group to rename or move it. Each source file has one primary home.
                  </p>
                </div>
              )}
              <div className="flex shrink-0 items-center gap-3 px-4 py-3">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-zinc-200 px-2.5 dark:border-zinc-700">
                  <Icon name="search" className="size-3.5 text-zinc-400" />
                  <input
                    placeholder="Find collections or module paths…"
                    aria-label="Find collections to assign"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setLimit(40);
                    }}
                    className="h-8 min-w-0 flex-1 bg-transparent text-[11px] outline-none"
                  />
                </label>
                {active && (
                  <label className="flex shrink-0 items-center gap-1.5 text-[10px] text-zinc-500">
                    <input
                      type="checkbox"
                      checked={all}
                      onChange={(e) => {
                        setAll(e.target.checked);
                        setLimit(40);
                      }}
                      className="accent-teal-600"
                    />
                    Browse all
                  </label>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2 border-y border-zinc-100 bg-zinc-50/70 px-4 py-2 text-[10px] text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
                <input
                  type="checkbox"
                  aria-label="Select displayed collections"
                  checked={
                    visible.slice(0, limit).length > 0 &&
                    visible.slice(0, limit).every((t) => checked.has(assignmentKey(t)))
                  }
                  onChange={(e) =>
                    setChecked((previous) => {
                      const next = new Set(previous);
                      for (const t of visible.slice(0, limit))
                        e.target.checked
                          ? next.add(assignmentKey(t))
                          : next.delete(assignmentKey(t));
                      return next;
                    })
                  }
                  className="accent-teal-600"
                />
                <span>{visible.length} collections</span>
                <span className="ml-auto">Assigned group</span>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {visible.slice(0, limit).map((t) => {
                  const key = assignmentKey(t),
                    group = entries.find((e) => e.group.id === draft.assignments[key]);
                  return (
                    <label
                      key={t.name}
                      className="flex cursor-pointer items-center gap-3 border-b border-zinc-100/70 px-4 py-2.5 hover:bg-zinc-50 dark:border-zinc-800/70 dark:hover:bg-zinc-900"
                    >
                      <input
                        type="checkbox"
                        checked={checked.has(key)}
                        onChange={(e) =>
                          setChecked((previous) => {
                            const next = new Set(previous);
                            e.target.checked ? next.add(key) : next.delete(key);
                            return next;
                          })
                        }
                        className="shrink-0 accent-teal-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-medium">{t.name}</div>
                        <div
                          className="mt-0.5 truncate font-mono text-[9px] text-zinc-400"
                          title={t.sourcePath}
                        >
                          {t.sourcePath}
                        </div>
                      </div>
                      <span
                        className="max-w-40 truncate text-[10px] text-zinc-400"
                        title={group?.path.map((g) => g.name).join(" / ") ?? UNGROUPED.name}
                      >
                        {group?.group.name ?? UNGROUPED.name}
                      </span>
                    </label>
                  );
                })}
                {visible.length > limit && (
                  <button
                    type="button"
                    className="w-full py-3 text-[11px] text-teal-700 dark:text-teal-400"
                    onClick={() => setLimit((n) => n + 40)}
                  >
                    Show more collections
                  </button>
                )}
                {!visible.length && (
                  <div className="px-4 py-12 text-center">
                    <p className="text-xs text-zinc-400">No collections in this selection.</p>
                    {active && !all && (
                      <button
                        type="button"
                        onClick={() => setAll(true)}
                        className="mt-3 text-xs text-teal-700 dark:text-teal-400"
                      >
                        Browse all collections to assign some here
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <span className="shrink-0 text-[10px] text-zinc-400">{checked.size} selected</span>
                <select
                  aria-label="Destination group for selected collections"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className={`${input} ml-auto max-w-64`}
                >
                  <option value="">Ungrouped</option>
                  {entries.map((e) => (
                    <option key={e.group.id} value={e.group.id}>
                      {e.path.map((g) => g.name).join(" / ")}
                    </option>
                  ))}
                </select>
                <button type="button" disabled={!checked.size} onClick={assign} className={button}>
                  Assign
                  <Icon name="arrow" className="size-3" />
                </button>
              </div>
            </section>
          </div>
        )}
        <footer className="flex shrink-0 items-center gap-3 border-t border-zinc-200 bg-zinc-50/60 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/40">
          <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-zinc-400">
            Saved in <span className="font-mono">.modelens/groups.json</span> · rename or move
            groups without losing their IDs
            {dirty && <span className="ml-2 text-amber-600">Unsaved changes</span>}
          </p>
          <button
            type="button"
            disabled={saving}
            className={button}
            onClick={async () => {
              try {
                const loaded = await reloadGroups();
                setDraft(loaded);
                setJson(JSON.stringify(loaded, null, 2));
                setSelected(null);
                setError(null);
                onSave(loaded);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Could not reload file.");
              }
            }}
          >
            Reload file
          </button>
          <button type="button" className={button} disabled={saving} onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            {saving ? "Saving…" : "Save groups"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
