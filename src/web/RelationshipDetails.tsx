import { panelGlass } from "./glass";
import { groupPath, type GroupsConfig, type IRSchema, type Relation } from "../core";
import { Icon } from "./Icon";

export function RelationshipDetails({
  relation,
  schema,
  groups,
  onClose,
  onNavigate,
}: {
  relation: Relation;
  schema: IRSchema;
  groups: GroupsConfig;
  onClose: () => void;
  onNavigate: (name: string) => void;
}) {
  const source = schema.tables.find((table) => table.name === relation.fromTable);
  const target = schema.tables.find((table) => table.name === relation.toTable);
  // Array references omit endpoints in the IR; their stable ID includes the owning field.
  const fieldNames = relation.fromColumns.length
    ? relation.fromColumns
    : (source?.columns
        .filter((field) => `${relation.fromTable}_${field.name}` === relation.name)
        .map((field) => field.name) ?? []);
  const fields = fieldNames.map((name) => source?.columns.find((field) => field.name === name));
  const field = fields[0];
  const multiple = field?.isList ?? relation.cardinality === "many-to-many";
  const targetFields = relation.toColumns.length ? relation.toColumns : ["_id"];
  const fieldLabel = fieldNames.join(", ") || "Reference field unavailable";
  const button =
    "rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

  return (
    <aside
      aria-label="Relationship details"
      className={`absolute inset-y-3 right-3 z-20 flex w-88 max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-xl border ${panelGlass}`}
    >
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2 dark:border-zinc-800">
        <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
          Relationship details
        </span>
        <button
          type="button"
          className={button}
          aria-label="Close relationship details"
          title="Close details"
          onClick={onClose}
        >
          <Icon name="close" className="size-3.5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-md bg-teal-50 px-2 py-1 text-[10px] font-medium text-teal-700 dark:bg-teal-950/50 dark:text-teal-400">
            <Icon name="link" className="size-3" />
            {multiple ? "List of references" : "Single reference"}
          </div>
          <h2 className="break-words text-base font-semibold tracking-tight">
            {relation.fromTable} → {relation.toTable}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Each{" "}
            <strong className="font-medium text-zinc-700 dark:text-zinc-200">
              {relation.fromTable}
            </strong>{" "}
            document stores {multiple ? "a list of IDs" : "an ID"} in{" "}
            <strong className="break-all font-mono font-medium text-zinc-700 dark:text-zinc-200">
              {fieldLabel}
            </strong>
            , referencing {multiple ? "documents" : "a document"} in{" "}
            <strong className="font-medium text-zinc-700 dark:text-zinc-200">
              {relation.toTable}
            </strong>
            .
          </p>
        </div>

        <div className="space-y-2">
          {[
            { label: "Stored on", name: relation.fromTable, table: source, names: fieldNames },
            { label: "References", name: relation.toTable, table: target, names: targetFields },
          ].map((endpoint, index) => (
            <div key={endpoint.label}>
              {index === 1 && (
                <div className="flex items-center gap-2 py-1 pl-4 text-[10px] text-zinc-400">
                  <Icon name="arrow" className="size-3 rotate-90" />
                  {multiple ? "IDs resolve to" : "ID resolves to"}
                </div>
              )}
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
                <div className="mb-2 text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                  {endpoint.label}
                </div>
                <button
                  type="button"
                  disabled={!endpoint.table}
                  onClick={() => onNavigate(endpoint.name)}
                  className="flex w-full items-start justify-between gap-2 text-left text-xs font-semibold text-zinc-800 hover:text-teal-700 disabled:cursor-default dark:text-zinc-100 dark:hover:text-teal-400"
                >
                  <span className="break-all">{endpoint.name}</span>
                  {endpoint.table && <Icon name="arrow" className="size-3.5 shrink-0" />}
                </button>
                <p className="mt-1.5 break-all font-mono text-[10px] text-teal-700 dark:text-teal-400">
                  {endpoint.names.join(", ") || "Unknown field"}
                  {index === 0 && multiple ? "[]" : ""}
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-zinc-400">
                  {endpoint.table
                    ? groupPath(endpoint.table, groups)
                        .map((group) => group.name)
                        .join(" / ")
                    : "Unresolved model · schema not found"}
                </p>
                {endpoint.table?.sourcePath && (
                  <p className="mt-1 break-all font-mono text-[9px] leading-relaxed text-zinc-400">
                    {endpoint.table.sourcePath}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div>
          <h3 className="mb-3 text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
            Field rules
          </h3>
          <dl className="space-y-3 text-[11px]">
            {[
              ["Storage", field ? `${field.rawType}${multiple ? "[]" : ""}` : "Not available"],
              ["Required", field ? (field.nullable ? "No" : "Yes") : "Not available"],
              ["Unique", field ? (field.isUnique ? "Yes" : "No") : "Not available"],
              ...(field?.default !== null && field?.default !== undefined
                ? [["Default", field.default]]
                : []),
            ].map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-zinc-400">{label}</dt>
                <dd className="break-all text-right font-mono text-zinc-600 dark:text-zinc-300">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {field?.comment && (
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">{field.comment}</p>
          )}
        </div>
        <div className="rounded-lg bg-zinc-50 p-3 text-[10px] leading-relaxed text-zinc-500 dark:bg-zinc-950/50 dark:text-zinc-400">
          {multiple
            ? "An array reference can hold multiple document IDs. It does not imply a reciprocal array on the target model."
            : field?.isUnique
              ? "The source field declares uniqueness. MongoDB enforces this through its unique index."
              : "Multiple source documents can reference the same target document."}
          <p className="mt-2">
            Mongoose refs identify models for population; they do not enforce foreign keys in
            MongoDB.
          </p>
        </div>
        <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <p className="text-[9px] uppercase tracking-wider text-zinc-400">Relationship ID</p>
          <p className="mt-1 break-all font-mono text-[9px] text-zinc-400">{relation.name}</p>
        </div>
      </div>
    </aside>
  );
}
