import type { Relation } from "../core";

/** Index scalar and array refs, including refs whose targets are outside the current view. */
export function fieldReferences(relations: Relation[]) {
  const index = new Map<string, Map<string, string[]>>();
  for (const relation of relations) {
    const fields = relation.fromColumns.length
      ? relation.fromColumns
      : relation.name.startsWith(`${relation.fromTable}_`)
        ? [relation.name.slice(relation.fromTable.length + 1)]
        : [];
    const table = index.get(relation.fromTable) ?? new Map<string, string[]>();
    index.set(relation.fromTable, table);
    for (const field of fields) {
      const targets = table.get(field) ?? [];
      if (!targets.includes(relation.toTable)) targets.push(relation.toTable);
      table.set(field, targets);
    }
  }
  return index;
}
