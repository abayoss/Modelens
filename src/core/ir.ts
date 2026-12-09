import { z } from "zod";
import { CANONICAL_TYPES, type CanonicalType } from "./types";

/** Shared Mongoose schema representation used by the parser and canvas. */
export const Cardinality = z.enum(["one-to-one", "one-to-many", "many-to-many"]);
export type Cardinality = z.infer<typeof Cardinality>;
export const CanonicalTypeSchema = z.enum(CANONICAL_TYPES);
export type { CanonicalType };

/** A model field. Raw types preserve the original Mongoose constructor. */
export const Column = z.object({
  name: z.string().min(1),
  /**
   * Normalized display type; rawType retains the original source text.
   */
  type: CanonicalTypeSchema,
  /** Original Mongoose type text, retained for display. */
  rawType: z.string().min(1),
  nullable: z.boolean(),
  isPrimaryKey: z.boolean(),
  isUnique: z.boolean(),
  /** Whether the field is an array. */
  isList: z.boolean(),
  /** Rendered default expression, or null when there is none. */
  default: z.string().nullable(),
  comment: z.string().nullable(),
});
export type Column = z.infer<typeof Column>;

/** A foreign-key / relationship edge between two tables. */
export const Relation = z.object({
  /** Stable identifier for this edge (used as the diagram edge id). */
  name: z.string().min(1),
  fromTable: z.string().min(1),
  /**
   * Owning-side reference fields. Empty for array refs without scalar endpoints.
   */
  fromColumns: z.array(z.string().min(1)),
  toTable: z.string().min(1),
  toColumns: z.array(z.string().min(1)),
  cardinality: Cardinality,
});
export type Relation = z.infer<typeof Relation>;

/** A Mongoose model or embedded schema definition. */
export const Table = z.object({
  name: z.string().min(1),
  /** Repository-relative model source for domain grouping and navigation. */
  sourcePath: z.string().optional(),
  kind: z.enum(["model", "embedded"]).optional(),
  columns: z.array(Column),
  comment: z.string().nullable(),
});
export type Table = z.infer<typeof Table>;

/** An enum declared by a Mongoose string field. */
export const Enum = z.object({
  name: z.string().min(1),
  values: z.array(z.string()),
});
export type Enum = z.infer<typeof Enum>;

/**
 * A parsed schema and its relationships. Version identifies the serialized format.
 */
export const IRSchema = z.object({
  version: z.literal(2),
  tables: z.array(Table),
  enums: z.array(Enum),
  relations: z.array(Relation),
});
export type IRSchema = z.infer<typeof IRSchema>;

/** Current IR format version. */
export const IR_VERSION = 2 as const;

/** Build an empty, valid IR schema. */
export function emptySchema(): IRSchema {
  return { version: IR_VERSION, tables: [], enums: [], relations: [] };
}

/** Validate the parsed schema before it reaches the canvas. */
export function parseSchema(value: unknown): IRSchema {
  return IRSchema.parse(value);
}
