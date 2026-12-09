import { fieldReferences } from "../field-references";
import type { Relation } from "../../core";
import type { IRSchema } from "../../core";
import type { Edge, Node } from "@xyflow/react";
import type { EnumNodeData } from "./EnumNode";
import type { TableNodeData } from "./TableNode";

/** Approximate node dimensions used for layout seeding. */
export const NODE_WIDTH = 300;
export const ROW_HEIGHT = 32;
export const HEADER_HEIGHT = 60;

export function nodeHeight(rowCount: number): number {
  return HEADER_HEIGHT + rowCount * ROW_HEIGHT + 36;
}

/** Discriminated React Flow node types. */
export type TableFlowNode = Node<TableNodeData, "table">;
export type EnumFlowNode = Node<EnumNodeData, "enum">;
export type ModelensNode = TableFlowNode | EnumFlowNode;

export type HandleSide = "left" | "right";

/**
 * Handle id for a column's connection point. Only columns that participate in a
 * relation render handles; each such column exposes a source and a target
 * handle on BOTH sides, and the edge resolver picks the side facing the peer.
 */
export function columnHandle(column: string, role: "source" | "target", side: HandleSide): string {
  return `${column}::${role}::${side}`;
}

/** Node-level fallback handle ids (both sides) for edges with no scalar FK (m2m). */
export const DEFAULT_SOURCE_HANDLE_LEFT = "node::source::left";
export const DEFAULT_SOURCE_HANDLE_RIGHT = "node::source::right";
export const DEFAULT_TARGET_HANDLE_LEFT = "node::target::left";
export const DEFAULT_TARGET_HANDLE_RIGHT = "node::target::right";

/** Endpoint columns carried on an edge so we can resolve handle sides later. */
export interface EdgeColumns {
  fromTable: string;
  toTable: string;
  fromColumn?: string;
  toColumn?: string;
}

/** Map an IR schema to React Flow nodes and edges (positions filled by layout). */
export function schemaToGraph(
  schema: IRSchema,
  relations: Relation[] = schema.relations,
): {
  nodes: ModelensNode[];
  edges: Edge[];
} {
  const references = fieldReferences(relations);
  const foreignKeyColumns = new Map<string, Set<string>>();
  // Columns that take part in ANY relation (either end) — only these need
  // rendered handles, keeping the DOM light on wide schemas.
  const relationColumns = new Map<string, Set<string>>();
  const addRelationCol = (table: string, col: string) => {
    const set = relationColumns.get(table) ?? new Set<string>();
    set.add(col);
    relationColumns.set(table, set);
  };

  for (const rel of schema.relations) {
    // Array refs have no scalar columns but still need endpoint nodes.
    if (!relationColumns.has(rel.fromTable)) relationColumns.set(rel.fromTable, new Set());
    if (!relationColumns.has(rel.toTable)) relationColumns.set(rel.toTable, new Set());
    for (const c of rel.fromColumns) {
      const set = foreignKeyColumns.get(rel.fromTable) ?? new Set<string>();
      set.add(c);
      foreignKeyColumns.set(rel.fromTable, set);
      addRelationCol(rel.fromTable, c);
    }
    for (const c of rel.toColumns) addRelationCol(rel.toTable, c);
  }

  const tableNodes: TableFlowNode[] = schema.tables.map((table) => {
    const fks = foreignKeyColumns.get(table.name) ?? new Set<string>();
    const rels = relationColumns.get(table.name) ?? new Set<string>();
    return {
      id: table.name,
      type: "table",
      position: { x: 0, y: 0 },
      data: {
        name: table.name,
        comment: table.comment,
        columns: table.columns.map((col) => ({
          ...col,
          isForeignKey: fks.has(col.name) || !!references.get(table.name)?.has(col.name),
          references: references.get(table.name)?.get(col.name),
          // Only render handles for columns that actually connect to something.
          hasHandles: rels.has(col.name),
        })),
      },
    };
  });

  // Mongoose refs can name models outside the parsed files. ELK rejects edges
  // to missing nodes, so keep those references visible as explicit placeholders.
  const knownTables = new Set(tableNodes.map((node) => node.id));
  for (const [name, columns] of relationColumns) {
    if (knownTables.has(name)) continue;
    tableNodes.push({
      id: name,
      type: "table",
      position: { x: 0, y: 0 },
      data: {
        name,
        unresolved: true,
        comment:
          "Unresolved reference: no model schema was found for this exact name. Fields shown are reference endpoints, not an inferred schema.",
        columns: [...columns].map((column) => ({
          name: column,
          type: "unknown",
          rawType: "Unknown",
          nullable: true,
          isPrimaryKey: false,
          isUnique: false,
          isList: false,
          default: null,
          comment: null,
          isForeignKey: false,
          hasHandles: true,
        })),
      },
    });
    knownTables.add(name);
  }

  const enumNodes: EnumFlowNode[] = schema.enums.map((e) => ({
    id: `enum:${e.name}`,
    type: "enum",
    position: { x: 0, y: 0 },
    data: { name: e.name, values: e.values },
  }));

  const edges: Edge[] = schema.relations.map((rel) => {
    const fromColumn = rel.fromColumns[0];
    const toColumn = rel.toColumns[0];
    return {
      id: rel.name,
      source: rel.fromTable,
      target: rel.toTable,
      sourceHandle: fromColumn
        ? columnHandle(fromColumn, "source", "right")
        : DEFAULT_SOURCE_HANDLE_RIGHT,
      targetHandle: toColumn
        ? columnHandle(toColumn, "target", "left")
        : DEFAULT_TARGET_HANDLE_LEFT,
      label:
        rel.cardinality === "many-to-many"
          ? "N:N"
          : rel.cardinality === "one-to-one"
            ? "1:1"
            : "1:N",
      animated: false,
      type: "smoothstep",
      pathOptions: { borderRadius: 12, offset: 28 },
      data: { fromTable: rel.fromTable, toTable: rel.toTable, fromColumn, toColumn },
      // Theme tokens, not hex: `var()` in an inline style still resolves
      // against the active `data-theme` scope, so edges follow the theme
      // without re-deriving the graph.
      style: { stroke: "var(--edge)", strokeWidth: 1.2 },
      labelStyle: { fill: "var(--edge-label)", fontSize: 9 },
      labelBgStyle: { fill: "var(--edge-label-bg)" },
    };
  });

  return { nodes: [...tableNodes, ...enumNodes], edges };
}

/**
 * Given current node positions, choose the handle side (left/right) for each
 * edge so the FK line leaves the source on the side facing the target and
 * enters the target on the side facing the source. Handles both column-level
 * and node-level (m2m) edges. Returns a new array only when something changed.
 */
export function resolveEdgeHandles(edges: Edge[], nodes: ModelensNode[]): Edge[] {
  const centerX = new Map<string, number>();
  for (const n of nodes) {
    const w = n.measured?.width ?? NODE_WIDTH;
    centerX.set(n.id, n.position.x + w / 2);
  }

  let changed = false;
  const next = edges.map((e) => {
    const cols = e.data as unknown as EdgeColumns | undefined;
    if (!cols) return e;

    const from = centerX.get(e.source);
    const to = centerX.get(e.target);
    if (from === undefined || to === undefined) return e;

    const sourceSide: HandleSide = to >= from ? "right" : "left";
    const targetSide: HandleSide = to >= from ? "left" : "right";

    const sourceNode = nodes.find((n) => n.id === e.source);
    const targetNode = nodes.find((n) => n.id === e.target);
    const sourceColumnVisible =
      sourceNode?.type === "table" &&
      sourceNode.data.columns.some((c) => c.name === cols.fromColumn);
    const targetColumnVisible =
      targetNode?.type === "table" && targetNode.data.columns.some((c) => c.name === cols.toColumn);
    const sourceHandle =
      cols.fromColumn && sourceColumnVisible
        ? columnHandle(cols.fromColumn, "source", sourceSide)
        : sourceSide === "right"
          ? DEFAULT_SOURCE_HANDLE_RIGHT
          : DEFAULT_SOURCE_HANDLE_LEFT;
    const targetHandle =
      cols.toColumn && targetColumnVisible
        ? columnHandle(cols.toColumn, "target", targetSide)
        : targetSide === "left"
          ? DEFAULT_TARGET_HANDLE_LEFT
          : DEFAULT_TARGET_HANDLE_RIGHT;

    if (e.sourceHandle === sourceHandle && e.targetHandle === targetHandle) return e;

    changed = true;
    return { ...e, sourceHandle, targetHandle };
  });

  return changed ? next : edges;
}
