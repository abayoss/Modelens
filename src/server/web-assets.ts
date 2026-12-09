import { fileURLToPath } from "node:url";

/** Source and bundled server entrypoints both sit two levels below the root. */
export function resolveWebDist(): string {
  return fileURLToPath(new URL("../../dist/web/", import.meta.url));
}
