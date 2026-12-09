import type { Column } from "../core";

export function FieldType({ field, references = [] }: { field: Column; references?: string[] }) {
  const type = `${field.type === "enum" ? "enum" : field.rawType}${field.isList ? "[]" : ""}`;
  const target = references.join(", ");
  return (
    <span
      className="min-w-0 max-w-[48%] shrink text-right font-mono leading-tight"
      title={target ? `${type} → ${target}` : type}
    >
      <span className="block truncate text-[9px] text-zinc-400 dark:text-zinc-500">{type}</span>
      {target && (
        <span className="mt-0.5 block truncate text-[10px] text-teal-700 dark:text-teal-400">
          → {target}
        </span>
      )}
    </span>
  );
}
