import { EMPTY_GROUPS, groupPath, type GroupsConfig, type IRSchema, type Table } from "../core";

export function domainOf(
  table: Pick<Table, "name" | "sourcePath">,
  config: GroupsConfig = EMPTY_GROUPS,
) {
  const path = groupPath(table, config);
  const root = path[0]!;
  return { ...root, color: [...path].reverse().find((group) => group.color)?.color ?? "#64748b" };
}

export const isEmbedded = (table: Table) =>
  table.kind === "embedded" || !!table.comment?.startsWith("Embedded schema definition");

export type ViewOptions = {
  domains: string[];
  focus: string | null;
  depth: number;
  added: string[];
  embedded: boolean;
  external: boolean;
  enums: boolean;
};

export function scopeSchema(
  schema: IRSchema,
  options: ViewOptions,
  config: GroupsConfig = EMPTY_GROUPS,
) {
  const eligible = schema.tables.filter((t) => options.embedded || !isEmbedded(t));
  const known = new Map(eligible.map((t) => [t.name, t]));
  let primary = new Set(
    eligible
      .filter(
        (t) =>
          !options.domains.length ||
          groupPath(t, config).some((group) => options.domains.includes(group.id)),
      )
      .map((t) => t.name),
  );
  if (options.focus) {
    const neighbours = new Set([options.focus]);
    let frontier = new Set([options.focus]);
    for (let depth = 0; depth < options.depth; depth++) {
      const next = new Set<string>();
      for (const r of schema.relations) {
        if (frontier.has(r.fromTable) && known.has(r.toTable)) next.add(r.toTable);
        if (frontier.has(r.toTable) && known.has(r.fromTable)) next.add(r.fromTable);
      }
      frontier = new Set(
        [...next].filter((n) => !neighbours.has(n) && (primary.has(n) || n === options.focus)),
      );
      for (const name of frontier) neighbours.add(name);
    }
    primary = new Set([...neighbours].filter((n) => known.has(n)));
  }
  for (const name of options.added) if (known.has(name)) primary.add(name);
  const relations = schema.relations.filter((r) => {
    if (!primary.has(r.fromTable) && !primary.has(r.toTable)) return false;
    return options.external || (primary.has(r.fromTable) && primary.has(r.toTable));
  });
  const boundary = new Set<string>();
  const referenceColumns = new Map<string, Set<string>>();
  for (const r of relations) {
    for (const [name, fields] of [
      [r.fromTable, r.fromColumns],
      [r.toTable, r.toColumns],
    ] as const) {
      if (!primary.has(name)) boundary.add(name);
      const columns = referenceColumns.get(name) ?? new Set();
      for (const f of fields) columns.add(f);
      referenceColumns.set(name, columns);
    }
  }
  const tables = eligible
    .filter((t) => primary.has(t.name) || boundary.has(t.name))
    .map((t) =>
      boundary.has(t.name)
        ? {
            ...t,
            columns: t.columns.filter(
              (c) => c.isPrimaryKey || referenceColumns.get(t.name)?.has(c.name),
            ),
          }
        : t,
    );
  const usedEnums = new Set(
    tables
      .filter((t) => primary.has(t.name))
      .flatMap((t) => t.columns.filter((c) => c.type === "enum").map((c) => c.rawType)),
  );
  return {
    schema: {
      ...schema,
      tables,
      relations,
      enums: options.enums ? schema.enums.filter((e) => usedEnums.has(e.name)) : [],
    },
    primary,
    boundary,
  };
}
