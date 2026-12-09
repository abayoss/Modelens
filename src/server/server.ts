import { readFile } from "node:fs/promises";
import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import path from "node:path";
import { EMPTY_GROUPS, type IRSchema } from "../core";
import { loadGroups, saveGroups } from "./group-storage";
import { type LayoutFile, type Position, loadLayout, saveLayout } from "./layout";
import { resolveWebDist } from "./web-assets";

const HTML_MIME = "text/html; charset=utf-8";
const JSON_MIME = "application/json; charset=utf-8";

const MIME: Record<string, string> = {
  ".html": HTML_MIME,
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": JSON_MIME,
  ".svg": "image/svg+xml",
  ".map": JSON_MIME,
};

/** Max body size accepted on POST /api/layout (guards against runaway input). */
const MAX_BODY_BYTES = 1_000_000;

/** A local server serving the schema loaded at startup. */
export interface ModelensServer {
  readonly port: number;
  close(): Promise<void>;
}

/**
 * Serve the web canvas and expose:
 *  - GET  /api/layout  → saved node positions
 *  - POST /api/layout  → persist node positions to .modelens/layout.json
 *
 * The initial schema and saved layout are injected into index.html so the first
 * paint has data without a round-trip.
 */
export async function startServer(
  initial: IRSchema,
  port: number,
  projectPath: string,
): Promise<ModelensServer> {
  const distDir = resolveWebDist();

  const httpServer = createServer((req, res) => {
    // Restrict hosts independently of Origin to prevent DNS rebinding.
    const address = req.socket.localPort;
    const allowedHosts = new Set([`localhost:${address}`, `127.0.0.1:${address}`]);
    if (!req.headers.host || !allowedHosts.has(req.headers.host.toLowerCase())) {
      res.writeHead(403).end("forbidden");
      return;
    }
    if (
      (req.headers.origin !== undefined &&
        req.headers.origin !== `http://${req.headers.host}`) ||
      req.headers["sec-fetch-site"] === "cross-site"
    ) {
      res.writeHead(403).end("forbidden");
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    handleHttp(req, res, { distDir, projectPath, schema: initial }).catch(() => {
      if (!res.headersSent) res.statusCode = 500;
      res.end("internal error");
    });
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (err: Error) => reject(err);
    httpServer.once("error", onError);
    httpServer.listen(port, "127.0.0.1", () => {
      httpServer.removeListener("error", onError);
      resolve();
    });
  });

  const address = httpServer.address();
  // Report the port actually bound, not the requested one — `--port 0` asks the
  // OS to pick, and printing "localhost:0" is a dead link.
  const boundPort = typeof address === "object" && address !== null ? address.port : port;

  return {
    port: boundPort,
    async close() {
      await new Promise<void>((resolve, reject) =>
        httpServer.close((err) => (err ? reject(err) : resolve())),
      );
    },
  };
}

async function buildIndexHtml(
  distDir: string,
  schema: IRSchema,
  layout: LayoutFile,
  projectPath: string,
): Promise<string> {
  const raw = await readFile(path.join(distDir, "index.html"), "utf8");
  let groups = EMPTY_GROUPS;
  let groupsError: string | null = null;
  try {
    groups = await loadGroups(projectPath);
  } catch (error) {
    groupsError = error instanceof Error ? error.message : "Could not load groups.json";
  }
  const inject =
    `<script>window.__MODELENS_SCHEMA__ = ${serialize(schema)};` +
    `window.__MODELENS_LAYOUT__ = ${serialize(layout.positions)};` +
    `window.__MODELENS_PROJECT__ = ${serialize(projectPath)};` +
    `window.__MODELENS_GROUPS__ = ${serialize(groups)};` +
    `window.__MODELENS_GROUPS_ERROR__ = ${serialize(groupsError)};</script>`;
  return raw.replace("</head>", `${inject}</head>`);
}

/** Serialize JSON safely for inline <script> injection. */
function serialize(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

interface HandlerCtx {
  distDir: string;
  projectPath: string;
  schema: IRSchema;
}

async function handleHttp(
  req: IncomingMessage,
  res: ServerResponse,
  ctx: HandlerCtx,
): Promise<void> {
  let pathname: string;
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.statusCode = 400;
    res.end("bad request");
    return;
  }

  if (pathname === "/api/groups") {
    await handleGroupsApi(req, res, ctx);
    return;
  }

  // Layout API.
  if (pathname === "/api/layout") {
    await handleLayoutApi(req, res, ctx);
    return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    // Build index per-request so the injected layout reflects the current
    // .modelens/layout.json (a POST earlier this session must be visible on
    // refresh without restarting the server).
    const layout = await loadLayout(ctx.projectPath);
    const html = await buildIndexHtml(ctx.distDir, ctx.schema, layout, ctx.projectPath);
    res.setHeader("Content-Type", HTML_MIME);
    res.end(html);
    return;
  }

  // Prevent path traversal: resolve against distDir and verify the result stays
  // inside it using a path-boundary-aware check (startsWith alone is unsafe:
  // "/dist-evil" starts with "/dist").
  const resolved = path.resolve(ctx.distDir, `.${pathname}`);
  const rel = path.relative(ctx.distDir, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    res.statusCode = 403;
    res.end("forbidden");
    return;
  }

  try {
    const data = await readFile(resolved);
    const ext = path.extname(resolved);
    res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
    res.end(data);
  } catch {
    // SPA fallback.
    const layout = await loadLayout(ctx.projectPath);
    const html = await buildIndexHtml(ctx.distDir, ctx.schema, layout, ctx.projectPath);
    res.setHeader("Content-Type", HTML_MIME);
    res.end(html);
  }
}

/** Browser writes must use JSON; cross-site forms cannot set this content type. */
function isCrossOriginWrite(req: IncomingMessage): boolean {
  const contentType = (req.headers["content-type"] ?? "").split(";", 1)[0]?.trim().toLowerCase();
  return contentType !== "application/json";
}

async function handleLayoutApi(
  req: IncomingMessage,
  res: ServerResponse,
  ctx: HandlerCtx,
): Promise<void> {
  if (req.method === "GET") {
    const layout = await loadLayout(ctx.projectPath);
    res.setHeader("Content-Type", JSON_MIME);
    res.end(JSON.stringify(layout));
    return;
  }

  if (req.method === "POST") {
    if (isCrossOriginWrite(req)) {
      res.statusCode = 403;
      res.end("forbidden");
      return;
    }
    const positions = await readLayoutBody(req, res);
    if (positions === null) return; // response already sent

    // Only persist positions for tables that currently exist in the schema —
    // stale or bogus keys never reach the committed layout file.
    const known = new Set(ctx.schema.tables.map((t) => t.name));
    const filtered: Record<string, Position> = {};
    for (const [name, pos] of Object.entries(positions)) {
      if (known.has(name)) filtered[name] = pos;
    }

    await saveLayout(ctx.projectPath, filtered);
    res.statusCode = 204;
    res.end();
    return;
  }

  res.statusCode = 405;
  res.setHeader("Allow", "GET, POST");
  res.end("method not allowed");
}

/** Read + validate a POST body into a positions map, or send an error and return null. */
async function readLayoutBody(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<Record<string, Position> | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) {
      res.statusCode = 413;
      res.end("payload too large");
      return null;
    }
    chunks.push(chunk as Buffer);
  }

  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const raw = (parsed?.positions ?? parsed) as unknown;
    if (typeof raw !== "object" || raw === null) throw new Error("invalid");

    const positions: Record<string, Position> = {};
    for (const [name, pos] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof pos !== "object" || pos === null) continue;
      const p = pos as Record<string, unknown>;
      if (
        typeof p.x === "number" &&
        typeof p.y === "number" &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y)
      ) {
        positions[name] = { x: p.x, y: p.y };
      }
    }
    return positions;
  } catch {
    res.statusCode = 400;
    res.end("bad request");
    return null;
  }
}

/** Group edits are configuration-only; schema files are never written. */
async function handleGroupsApi(
  req: IncomingMessage,
  res: ServerResponse,
  ctx: HandlerCtx,
): Promise<void> {
  res.setHeader("Content-Type", JSON_MIME);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    try {
      res.end(JSON.stringify(await loadGroups(ctx.projectPath)));
    } catch (error) {
      res.statusCode = 422;
      res.end(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Could not read groups.json",
        }),
      );
    }
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, POST");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }
  if (isCrossOriginWrite(req)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: "Cross-origin group edits are not allowed" }));
    return;
  }
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > MAX_BODY_BYTES) {
      res.statusCode = 413;
      res.end(JSON.stringify({ error: "Group configuration is too large" }));
      return;
    }
    chunks.push(bytes);
  }
  try {
    const config = await saveGroups(
      ctx.projectPath,
      JSON.parse(Buffer.concat(chunks).toString("utf8")),
    );
    res.end(JSON.stringify(config));
  } catch (error) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({ error: error instanceof Error ? error.message : "Could not save groups" }),
    );
  }
}
