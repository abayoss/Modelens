import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
const root = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root: path.join(root, "src/web"),
  base: "./",
  plugins: [react(), tailwindcss()],
  build: { outDir: path.join(root, "dist/web"), emptyOutDir: true },
});
