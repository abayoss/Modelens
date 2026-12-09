import type { IRSchema } from "../../core";
import type { Edge, Node } from "@xyflow/react";
import type { TableNodeData } from "./TableNode";

const esc = (s: unknown) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
/** Export only the current view, including compact fields and boundary cards. */
export function exportSvg(_schema: IRSchema, nodes: Node[], edges: Edge[] = []): void {
  if (!nodes.length) return;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const minX = Math.min(...nodes.map((n) => n.position.x)) - 40;
  const minY = Math.min(...nodes.map((n) => n.position.y)) - 40;
  const heightOf = (n: Node) =>
    n.measured?.height ??
    96 +
      ((n.data as TableNodeData).columns?.length ??
        (n.data as { values?: string[] }).values?.length ??
        0) *
        32;
  const maxX = Math.max(...nodes.map((n) => n.position.x + (n.measured?.width ?? 300))) + 40;
  const maxY = Math.max(...nodes.map((n) => n.position.y + heightOf(n))) + 40;
  const dark = document.documentElement.dataset.theme === "dark";
  const bg = dark ? "#111214" : "#f8f9fb",
    panel = dark ? "#18181b" : "#ffffff",
    border = dark ? "#3f3f46" : "#e4e4e7",
    text = dark ? "#e4e4e7" : "#27272a",
    muted = dark ? "#a1a1aa" : "#71717a";
  const paths = edges
    .flatMap((e) => {
      const a = byId.get(e.source),
        b = byId.get(e.target);
      if (!a || !b) return [];
      const forward = b.position.x >= a.position.x;
      const rowY = (n: Node, column: string | undefined) => {
        const index = (n.data as TableNodeData).columns?.findIndex((c) => c.name === column) ?? -1;
        return n.position.y + (index < 0 ? 30 : 60 + index * 32 + 16);
      };
      const data = e.data as { fromColumn?: string; toColumn?: string } | undefined;
      const x1 = a.position.x + (forward ? 300 : 0),
        y1 = rowY(a, data?.fromColumn),
        x2 = b.position.x + (forward ? 0 : 300),
        y2 = rowY(b, data?.toColumn);
      const middle = (x1 + x2) / 2;
      return `<path d="M${x1} ${y1} H${middle} V${y2} H${x2}" fill="none" stroke="${dark ? "#52525b" : "#b9c2ce"}" stroke-width="1.3"/>`;
    })
    .join("");
  const cards = nodes
    .map((n) => {
      const d = n.data as TableNodeData,
        x = n.position.x,
        y = n.position.y;
      const rows =
        n.type === "enum"
          ? (n.data as { values: string[] }).values.map((v) => ({ name: v, type: "", key: false }))
          : d.columns.map((c) => ({
              name: c.name + (c.nullable ? "?" : ""),
              type: (c.type === "enum" ? "enum" : c.rawType) + (c.isList ? "[]" : ""),
              key: c.isPrimaryKey,
            }));
      const fields = rows
        .map(
          (r, i) =>
            `<line x1="${x}" x2="${x + 300}" y1="${y + 60 + i * 32}" y2="${y + 60 + i * 32}" stroke="${border}"/><text x="${x + 14}" y="${y + 81 + i * 32}" font-family="monospace" font-size="10" fill="${r.key ? "#b45309" : text}">${esc(r.name.length > 29 ? r.name.slice(0, 27) + "…" : r.name)}</text><text x="${x + 286}" y="${y + 81 + i * 32}" text-anchor="end" font-family="monospace" font-size="9" fill="${muted}">${esc(r.type.length > 16 ? r.type.slice(0, 14) + "…" : r.type)}</text>`,
        )
        .join("");
      return `<g><rect x="${x}" y="${y}" width="300" height="${heightOf(n)}" rx="12" fill="${panel}" stroke="${border}" ${d.external || d.unresolved ? 'stroke-dasharray="5 3"' : ""}/><text x="${x + 14}" y="${y + 26}" font-size="12" font-weight="600" fill="${text}">${esc(d.name?.length > 37 ? d.name.slice(0, 35) + "…" : d.name)}</text><text x="${x + 14}" y="${y + 44}" font-size="10" fill="${d.domainColor ?? muted}">${esc(d.unresolved ? "Unresolved reference" : d.external ? "External reference" : n.type === "enum" ? "Enum" : (d.domainName ?? "Collection"))}</text>${fields}</g>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}" font-family="Arial,sans-serif"><rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="${bg}"/>${paths}${cards}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "schema-view.svg";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
