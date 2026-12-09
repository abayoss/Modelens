/** Display categories used by the Mongoose parser and collection cards. */
export const CANONICAL_TYPES = [
  "string",
  "int",
  "bigint",
  "float",
  "decimal",
  "boolean",
  "datetime",
  "date",
  "time",
  "json",
  "bytes",
  "uuid",
  "enum",
  "object",
  "array",
  "unknown",
] as const;
export type CanonicalType = (typeof CANONICAL_TYPES)[number];
const canonical = new Set<string>(CANONICAL_TYPES);
export function isCanonicalType(value: string): value is CanonicalType {
  return canonical.has(value);
}

/** Preserve the original constructor in rawType; unknown schema fragments stay unknown. */
export function mapToCanonicalType(rawType: string): CanonicalType {
  const value = rawType.trim();
  if (isCanonicalType(value)) return value;
  switch (value.toLowerCase()) {
    case "string":
    case "objectid":
      return "string";
    case "number":
    case "int32":
      return "int";
    case "bigint":
      return "bigint";
    case "double":
      return "float";
    case "decimal128":
      return "decimal";
    case "boolean":
      return "boolean";
    case "date":
      return "date";
    case "buffer":
      return "bytes";
    case "uuid":
      return "uuid";
    case "mixed":
    case "map":
      return "json";
    case "object":
      return "object";
    case "array":
      return "array";
    default:
      return "unknown";
  }
}
