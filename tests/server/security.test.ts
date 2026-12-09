import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { Server } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startServer, type ModelensServer } from "../../src/server/server";

const fixture = vi.hoisted(() => ({ distDir: "" }));
vi.mock("../../src/server/web-assets", () => ({ resolveWebDist: () => fixture.distDir }));

let directory: string;
let server: ModelensServer;
const listen = vi.spyOn(Server.prototype, "listen");

function send(route: string, headers: Record<string, string> = {}, body?: string) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const req = request({
      hostname: "127.0.0.1",
      port: server.port,
      path: route,
      method: body === undefined ? "GET" : "POST",
      headers,
    }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { text += chunk; });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: text }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "modelens-security-"));
  fixture.distDir = path.join(directory, "web");
  await mkdir(fixture.distDir);
  await writeFile(path.join(fixture.distDir, "index.html"), "<html><head></head></html>");
  server = await startServer({ version: 2, tables: [], enums: [], relations: [] }, 0, directory);
});
afterAll(async () => {
  await server?.close();
  listen.mockRestore();
  await rm(directory, { recursive: true, force: true });
});

describe("local server security boundary", () => {
  it("binds only to IPv4 loopback, including an OS-selected port", () => {
    expect(listen).toHaveBeenCalledWith(0, "127.0.0.1", expect.any(Function));
    expect(server.port).toBeGreaterThan(0);
  });
  it("serves the UI through supported local hosts", async () => {
    for (const host of ["localhost", "127.0.0.1"]) {
      const result = await send("/", { Host: `${host}:${server.port}` });
      expect(result.status).toBe(200);
      expect(result.body).toContain("window.__MODELENS_SCHEMA__");
    }
  });
  it("rejects rebinding hosts for reads and writes even with matching Origin", async () => {
    const host = `attacker.example:${server.port}`;
    expect((await send("/", { Host: host })).status).toBe(403);
    expect((await send("/api/groups", {
      Host: host, Origin: `http://${host}`, "Content-Type": "application/json",
    }, '{"version":1,"groups":[],"assignments":{}}')).status).toBe(403);
  });
  it("rejects foreign, null, wrong-scheme and wrong-port origins", async () => {
    for (const origin of ["https://attacker.example", "null", `https://127.0.0.1:${server.port}`, "http://127.0.0.1:1"]) {
      expect((await send("/api/layout", { Origin: origin })).status).toBe(403);
    }
  });
  it("rejects cross-site browser requests without Origin", async () => {
    expect((await send("/", { "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  });
  it("persists legitimate same-origin group and layout changes", async () => {
    const headers = { Origin: `http://127.0.0.1:${server.port}`, "Content-Type": "application/json; charset=utf-8" };
    const groups = { version: 1, groups: [{ id: "demo", name: "Demo" }], assignments: {} };
    expect((await send("/api/groups", headers, JSON.stringify(groups))).status).toBe(200);
    expect(JSON.parse(await readFile(path.join(directory, ".modelens/groups.json"), "utf8"))).toEqual(groups);
    expect((await send("/api/layout", headers, '{"positions":{}}')).status).toBe(204);
    expect(JSON.parse(await readFile(path.join(directory, ".modelens/layout.json"), "utf8"))).toEqual({ version: 1, positions: {} });
  });
  it("rejects form and misleading JSON content types", async () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "text/plain; application/json"]) {
      for (const route of ["/api/layout", "/api/groups"]) {
        expect((await send(route, { "Content-Type": type }, "{}")).status).toBe(403);
      }
    }
  });
});
