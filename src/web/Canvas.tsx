import { panelGlass } from "./glass";
import { groupPath, type GroupsConfig, type IRSchema } from "../core";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  Panel,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TableNode, type TableNodeData } from "./canvas/TableNode";
import { EnumNode } from "./canvas/EnumNode";
import { schemaToGraph, resolveEdgeHandles, type ModelensNode } from "./canvas/graph";
import { layoutGraph } from "./canvas/layout";
import { exportSvg } from "./canvas/export";
import { domainOf } from "./scopes";
import { readInitialLayout, saveLayout, type Positions } from "./project";
import { useUrlState, isCamera, isFlag, isExpansion, type Camera } from "./url-state";
import { Icon } from "./Icon";

const nodeTypes = { table: TableNode, enum: EnumNode };
const control =
  "grid size-8 place-items-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white";
function storedLayout(key: string, global: boolean): Positions {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {}
  return global ? readInitialLayout() : {};
}

export function Canvas({
  schema,
  groups,
  fullSchema,
  boundary,
  layoutKey,
  globalView,
  compact,
  snap,
  selected,
  selectedRelation,
  onSelectRelation,
  jump,
  focus,
  onSelect,
  onFocus,
  onExpand,
  project,
}: {
  schema: IRSchema;
  groups: GroupsConfig;
  fullSchema: IRSchema;
  boundary: Set<string>;
  layoutKey: string;
  globalView: boolean;
  compact: boolean;
  snap: boolean;
  selected: string | null;
  selectedRelation: string | null;
  onSelectRelation: (name: string) => void;
  jump: { name: string; serial: number } | null;
  focus: string | null;
  onSelect: (name: string | null) => void;
  onFocus: (name: string) => void;
  onExpand: (name: string) => void;
  project: string;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<ModelensNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [expansion, setExpansion] = useUrlState("expanded", {}, isExpansion);
  const expanded = useMemo(() => new Map(Object.entries(expansion)), [expansion]);
  const [camera, setCamera] = useUrlState<Camera | null>("camera", null, isCamera);
  const initialCamera = useRef(camera?.scope === layoutKey ? camera : null);
  const [status, setStatus] = useState<string | null>("Arranging collections…");
  const [arrange, setArrange] = useState(0);
  const [miniMap, setMiniMap] = useUrlState("minimap", false, isFlag);
  const [zoom, setZoom] = useState(initialCamera.current?.zoom ?? 1);
  const { getNodes, getEdges, getViewport, setViewport, fitView, setCenter, zoomIn, zoomOut } =
    useReactFlow();
  useEffect(() => {
    if (!camera || camera.scope !== layoutKey) return;
    const current = getViewport();
    if (current.x !== camera.x || current.y !== camera.y || current.zoom !== camera.zoom)
      void setViewport(camera);
  }, [camera, layoutKey, getViewport, setViewport]);
  const storageKey = `modelens:layout:${project}:${layoutKey}`;
  const pinned = useRef(storedLayout(storageKey, globalView));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstLayout = useRef(true);
  const lastArrange = useRef(arrange);
  const frontCard = useRef<string | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const persist = useCallback(
    (current: Node[]) => {
      const positions: Positions = {};
      for (const n of current) positions[n.id] = { x: n.position.x, y: n.position.y };
      pinned.current = positions;
      try {
        localStorage.setItem(storageKey, JSON.stringify(positions));
      } catch {}
      if (timer.current) clearTimeout(timer.current);
      if (globalView)
        timer.current = setTimeout(() => {
          void saveLayout(positions);
        }, 400);
    },
    [storageKey, globalView],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const graph = schemaToGraph(schema, fullSchema.relations);
    const fullByName = new Map(fullSchema.tables.map((t) => [t.name, t]));
    const decorated = graph.nodes.map((node) => {
      if (node.type !== "table") return { ...node, draggable: false };
      const table = fullByName.get(node.id);
      const domain = domainOf(table ?? { name: node.id }, groups);
      const allColumns = node.data.columns;
      const isExpanded = expanded.get(node.id) ?? !compact;
      const keyColumns = allColumns.filter((c) => c.isPrimaryKey || c.isForeignKey || c.hasHandles);
      const visible = isExpanded
        ? allColumns
        : (keyColumns.length ? keyColumns : allColumns).slice(0, 6);
      return {
        ...node,
        draggable: selectedRef.current === node.id,
        zIndex: isExpanded ? (frontCard.current === node.id ? 20 : 10) : 0,
        data: {
          ...node.data,
          columns: visible,
          allColumns,
          expanded: isExpanded,
          domainColor: domain.color,
          domainName: groupPath(table ?? { name: node.id }, groups).at(-1)?.name ?? domain.name,
          external: boundary.has(node.id) && !node.data.unresolved,
          embedded: table?.kind === "embedded",
          onToggle: () => {
            if (!isExpanded) frontCard.current = node.id;
            setExpansion((previous) => ({
              ...previous,
              [node.id]: !(previous[node.id] ?? !compact),
            }));
          },
          onFocus: () => onFocus(node.id),
          onExpand: () => onExpand(node.id),
          selected: selectedRef.current === node.id,
        },
      };
    }) as ModelensNode[];
    const reset = lastArrange.current !== arrange;
    lastArrange.current = arrange;
    const positions = reset
      ? {}
      : firstLayout.current
        ? pinned.current
        : Object.fromEntries(getNodes().map((n) => [n.id, n.position]));
    setStatus("Arranging collections…");
    const finish = (placed: ModelensNode[], message: string | null) => {
      if (cancelled) return;
      setNodes(placed);
      setEdges(resolveEdgeHandles(graph.edges, placed));
      setStatus(message);
      if ((firstLayout.current && !initialCamera.current) || reset) {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (!cancelled) {
              const target = focus ? placed.find((n) => n.id === focus) : null;
              if (target)
                setCenter(target.position.x + 150, target.position.y + 80, {
                  zoom: 0.85,
                  duration: 250,
                });
              else void fitView({ padding: 0.12, duration: 250, maxZoom: 1 });
            }
          }),
        );
      }
      firstLayout.current = false;
      if (reset) persist(placed);
    };
    layoutGraph(decorated, graph.edges, positions)
      .then((placed) => finish(placed, null))
      .catch((error) => {
        console.error("Modelens layout failed", error);
        let top = 0;
        const fallback: ModelensNode[] = [];
        for (let offset = 0; offset < decorated.length; offset += 5) {
          const row = decorated.slice(offset, offset + 5);
          row.forEach((node, column) =>
            fallback.push({ ...node, position: { x: column * 400, y: top } }),
          );
          top +=
            Math.max(
              ...row.map(
                (n) =>
                  100 +
                  ((n.data as { columns?: unknown[]; values?: unknown[] }).columns?.length ??
                    (n.data as { values?: unknown[] }).values?.length ??
                    1) *
                    32,
              ),
            ) + 80;
        }
        finish(fallback, "Automatic layout unavailable. Showing a draggable grid.");
      });
    return () => {
      cancelled = true;
    };
  }, [
    schema,
    fullSchema,
    groups,
    boundary,
    compact,
    expanded,
    arrange,
    getNodes,
    fitView,
    setCenter,
    setNodes,
    setEdges,
    persist,
    onFocus,
    onExpand,
    focus,
  ]);

  useEffect(() => {
    setNodes((current) =>
      current.map((n) =>
        n.type === "table"
          ? { ...n, draggable: n.id === selected, data: { ...n.data, selected: n.id === selected } }
          : { ...n, draggable: false },
      ),
    );
    setEdges((current) =>
      current.map((e) => ({
        ...e,
        animated: false,
        style: {
          ...e.style,
          stroke:
            e.id === selectedRelation ||
            (selected && (e.source === selected || e.target === selected))
              ? "var(--edge-active)"
              : "var(--edge)",
          strokeWidth:
            e.id === selectedRelation ||
            (selected && (e.source === selected || e.target === selected))
              ? 2
              : 1.2,
        },
      })),
    );
  }, [selected, selectedRelation, nodes.length, edges.length, setNodes, setEdges]);

  useEffect(() => {
    if (!jump) return;
    const node = getNodes().find((n) => n.id === jump.name);
    if (node)
      setCenter(
        node.position.x + (node.measured?.width ?? 300) / 2,
        node.position.y + (node.measured?.height ?? 200) / 2,
        { zoom: 1, duration: 350 },
      );
  }, [jump, getNodes, setCenter, nodes.length]);

  const onDragStop = useCallback(() => {
    const current = getNodes() as ModelensNode[];
    persist(current);
    setEdges((es) => resolveEdgeHandles(es, current));
  }, [getNodes, persist, setEdges]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      onNodeDragStop={onDragStop}
      onNodeClick={(_, n) => {
        if (n.type === "table") onSelect(n.id);
      }}
      onEdgeClick={(event, edge) => {
        event.stopPropagation();
        onSelectRelation(edge.id);
      }}
      onPaneClick={() => onSelect(null)}
      defaultViewport={initialCamera.current ?? undefined}
      onMove={(_, viewport) => setZoom(viewport.zoom)}
      onMoveEnd={(_, viewport) => setCamera({ scope: layoutKey, ...viewport })}
      snapToGrid={snap}
      snapGrid={[20, 20]}
      minZoom={0.015}
      maxZoom={2}
      onlyRenderVisibleElements
      nodesDraggable={false}
      selectNodesOnDrag={false}
      panOnDrag
      paneClickDistance={4}
      nodeClickDistance={4}
      elevateNodesOnSelect={false}
      nodesConnectable={false}
      edgesReconnectable={false}
      deleteKeyCode={null}
      proOptions={{ hideAttribution: true }}
      className="bg-[#f8f9fb] dark:bg-[#111214]"
      defaultEdgeOptions={{ type: "smoothstep", interactionWidth: 24 }}
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--grid-dot)" />
      {status && (
        <Panel position="top-center">
          <div
            role="status"
            className="mt-3 flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs text-zinc-600 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <span className="size-1.5 animate-pulse rounded-full bg-teal-600" />
            {status}
          </div>
        </Panel>
      )}
      {!status && !nodes.length && (
        <Panel position="top-center">
          <div className="mt-20 rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Icon name="search" className="mx-auto mb-3 size-6 text-zinc-400" />
            <p className="text-sm font-medium">No collections in this view</p>
            <p className="mt-1 text-xs text-zinc-500">
              Choose another domain or include embedded schemas.
            </p>
          </div>
        </Panel>
      )}
      <Panel position="bottom-left">
        <div className={`mb-1 ml-1 flex items-center gap-1 rounded-xl border p-1.5 ${panelGlass}`}>
          <button
            className={control}
            type="button"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => zoomOut({ duration: 150 })}
          >
            <Icon name="minus" />
          </button>
          <span className="w-11 text-center font-mono text-[11px] text-zinc-500">
            {Math.round(zoom * 100)}%
          </span>
          <button
            className={control}
            type="button"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => zoomIn({ duration: 150 })}
          >
            <Icon name="plus" />
          </button>
          <span className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
          <button
            className={control}
            type="button"
            title="Fit diagram"
            aria-label="Fit diagram"
            onClick={() => fitView({ padding: 0.12, duration: 300 })}
          >
            <Icon name="focus" />
          </button>
          <button
            className={control}
            type="button"
            title="Arrange this view"
            aria-label="Arrange this view"
            disabled={!!status}
            onClick={() => setArrange((n) => n + 1)}
          >
            <Icon name="grid" />
          </button>
          <button
            className={control}
            type="button"
            title="Toggle minimap"
            aria-label="Toggle minimap"
            aria-pressed={miniMap}
            onClick={() => setMiniMap((v) => !v)}
          >
            <Icon name="panel" />
          </button>
          <span className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
          <button
            className={control}
            type="button"
            title="Export this view as SVG"
            aria-label="Export this view as SVG"
            onClick={() => exportSvg(schema, getNodes(), getEdges())}
          >
            <Icon name="download" />
          </button>
        </div>
      </Panel>
      <Panel position="bottom-right">
        <div className="mb-2 mr-2 hidden items-center gap-4 rounded-lg border border-zinc-200/70 bg-white/95 px-3 py-2 text-[10px] text-zinc-400 md:flex dark:border-zinc-800 dark:bg-zinc-900/95">
          <span className="flex items-center gap-1.5">
            <Icon name="key" className="size-3 text-amber-500" />
            Primary key
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="link" className="size-3 text-teal-600" />
            Reference
          </span>
          <span>Drag to pan · select a card to move it · click a line for details</span>
        </div>
      </Panel>
      {miniMap && (
        <MiniMap
          position="top-right"
          pannable
          zoomable
          nodeColor="var(--minimap-node)"
          maskColor="var(--minimap-mask)"
          style={{
            height: 110,
            width: 180,
            borderRadius: 12,
            border: "1px solid var(--panel-border)",
            background: "var(--panel-bg)",
          }}
        />
      )}
    </ReactFlow>
  );
}
