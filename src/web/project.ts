import type { IRSchema } from "../core";

/** Saved node positions keyed by table name. */
export type Positions = Record<string, { x: number; y: number }>;

/**
 * Read the schema loaded by the server at startup.
 */
export function readInitialSchema(): IRSchema | null {
  const injected = (window as unknown as { __MODELENS_SCHEMA__?: IRSchema }).__MODELENS_SCHEMA__;
  return injected ?? null;
}

/** Read the saved layout the CLI injected for the first paint. */
export function readInitialLayout(): Positions {
  const injected = (window as unknown as { __MODELENS_LAYOUT__?: Positions }).__MODELENS_LAYOUT__;
  return injected ?? {};
}

/**
 * Persist node positions to the CLI, which writes .modelens/layout.json.
 * Fire-and-forget: a failed save must never break the canvas.
 */
export async function saveLayout(positions: Positions): Promise<void> {
  try {
    await fetch("/api/layout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ positions }),
    });
  } catch {
    // ignore — layout persistence is best-effort
  }
}
