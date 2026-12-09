import type { Table } from "./ir";

export interface ScopeGroup {
  id: string;
  name: string;
  color?: string;
  children?: ScopeGroup[];
}
export interface GroupsConfig {
  version: 1;
  groups: ScopeGroup[];
  /** Repository-relative source path → group id. Model name is the fallback key. */
  assignments: Record<string, string>;
}
export interface GroupEntry {
  group: ScopeGroup;
  path: ScopeGroup[];
  depth: number;
  parentId: string | null;
}
export const UNGROUPED: ScopeGroup = { id: "ungrouped", name: "Ungrouped", color: "#64748b" };
export const EMPTY_GROUPS: GroupsConfig = { version: 1, groups: [], assignments: {} };

export function flattenGroups(groups: ScopeGroup[], path: ScopeGroup[] = []): GroupEntry[] {
  return groups.flatMap((group) => {
    const next = [...path, group];
    return [
      { group, path: next, depth: next.length, parentId: path.at(-1)?.id ?? null },
      ...flattenGroups(group.children ?? [], next),
    ];
  });
}

/** Validate configuration before accepting edits or writing it to the repository. */
export function parseGroupsConfig(input: unknown): GroupsConfig {
  if (!input || typeof input !== "object")
    throw new Error("Group configuration must be an object.");
  const value = input as Record<string, unknown>;
  if (value.version !== 1 || !Array.isArray(value.groups))
    throw new Error("Expected version 1 and a groups array.");
  const ids = new Set<string>();
  let count = 0;
  const parseNodes = (nodes: unknown[], depth: number): ScopeGroup[] => {
    if (depth > 3 && nodes.length) throw new Error("Groups can have at most three levels.");
    return nodes.map((raw) => {
      if (!raw || typeof raw !== "object") throw new Error("Each group must be an object.");
      const n = raw as Record<string, unknown>;
      if (
        typeof n.id !== "string" ||
        !/^[a-zA-Z0-9:_-]{1,120}$/.test(n.id) ||
        [UNGROUPED.id, "all"].includes(n.id)
      )
        throw new Error("Each group needs a valid, unique id; ungrouped is reserved.");
      if (ids.has(n.id)) throw new Error(`Duplicate group id: ${n.id}`);
      ids.add(n.id);
      if (++count > 1000) throw new Error("Too many groups (maximum 1000).");
      if (typeof n.name !== "string" || !n.name.trim() || n.name.trim().length > 80)
        throw new Error("Group names must contain 1–80 characters.");
      if (
        n.color !== undefined &&
        (typeof n.color !== "string" || !/^#[0-9a-f]{6}$/i.test(n.color))
      )
        throw new Error(`Invalid color for ${n.name}.`);
      if (n.children !== undefined && !Array.isArray(n.children))
        throw new Error(`Children of ${n.name} must be an array.`);
      return {
        id: n.id,
        name: n.name.trim(),
        ...(n.color ? { color: n.color as string } : {}),
        ...(n.children ? { children: parseNodes(n.children as unknown[], depth + 1) } : {}),
      };
    });
  };
  const groups = parseNodes(value.groups, 1);
  if (
    !value.assignments ||
    typeof value.assignments !== "object" ||
    Array.isArray(value.assignments)
  )
    throw new Error("Assignments must map source paths to group ids.");
  const assignments: Record<string, string> = {};
  for (const [key, id] of Object.entries(value.assignments)) {
    if (!key || key.length > 1000 || typeof id !== "string" || !ids.has(id))
      throw new Error(`Unknown group assignment for ${key}.`);
    assignments[key] = id;
  }
  return { version: 1, groups, assignments };
}

export const assignmentKey = (table: Pick<Table, "name" | "sourcePath">) =>
  table.sourcePath ?? table.name;

export function groupPath(
  table: Pick<Table, "name" | "sourcePath">,
  config: GroupsConfig,
): ScopeGroup[] {
  const id = config.assignments[assignmentKey(table)];
  return flattenGroups(config.groups).find((e) => e.group.id === id)?.path ?? [UNGROUPED];
}

export function normalizedSelection(ids: string[], config: GroupsConfig): string[] {
  const entries = flattenGroups(config.groups);
  const valid = new Set([...entries.map((e) => e.group.id), UNGROUPED.id]);
  const selected = new Set(ids.filter((id) => valid.has(id)));
  return [...selected]
    .filter(
      (id) =>
        !entries
          .find((e) => e.group.id === id)
          ?.path.slice(0, -1)
          .some((g) => selected.has(g.id)),
    )
    .sort();
}

export function moveGroup(config: GroupsConfig, id: string, parentId: string | null): GroupsConfig {
  const next: GroupsConfig = JSON.parse(JSON.stringify(config));
  const entries = flattenGroups(next.groups);
  const entry = entries.find((e) => e.group.id === id);
  if (!entry) throw new Error("Group not found.");
  const parent = parentId ? entries.find((e) => e.group.id === parentId) : null;
  if (parentId && !parent) throw new Error("Destination group not found.");
  if (parent?.path.some((g) => g.id === id))
    throw new Error("A group cannot be moved into itself or its descendants.");
  const siblings = entry.parentId
    ? entries.find((e) => e.group.id === entry.parentId)!.group.children!
    : next.groups;
  siblings.splice(
    siblings.findIndex((g) => g.id === id),
    1,
  );
  const destination = parent ? (parent.group.children ??= []) : next.groups;
  destination.push(entry.group);
  return parseGroupsConfig(next);
}

export function removeGroup(config: GroupsConfig, id: string): GroupsConfig {
  const next: GroupsConfig = JSON.parse(JSON.stringify(config));
  const entry = flattenGroups(next.groups).find((e) => e.group.id === id);
  if (!entry) return next;
  const removed = new Set(flattenGroups([entry.group]).map((e) => e.group.id));
  const strip = (nodes: ScopeGroup[]): ScopeGroup[] =>
    nodes
      .filter((n) => n.id !== id)
      .map((n) => ({ ...n, children: n.children ? strip(n.children) : undefined }));
  next.groups = strip(next.groups);
  for (const [key, group] of Object.entries(next.assignments))
    if (removed.has(group)) delete next.assignments[key];
  return next;
}
