#!/usr/bin/env node
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Command } from "commander";
import { mongooseParser } from "../mongoose";
import { startServer } from "./server";

const manifest = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
const program = new Command()
  .name("modelens")
  .description("Explore Mongoose model files as an interactive schema diagram.")
  .version(manifest.version)
  .option("-r, --root <directory>", "backend repository containing Mongoose models", ".")
  .option("-p, --port <number>", "local server port (0 selects an available port)", "5173")
  .allowExcessArguments(false);

const args = process.argv.slice(2);
if (args[0] === "--") args.shift();
await program.parseAsync(args, { from: "user" });
const options = program.opts<{ root: string; port: string }>();

try {
  const root = path.resolve(options.root);
  const port = Number(options.port);
  if (!options.port.trim() || !Number.isInteger(port) || port < 0 || port > 65535)
    throw new Error("--port must be an integer between 0 and 65535.");
  const directory = await stat(root).catch(() => null);
  if (!directory?.isDirectory())
    throw new Error(`--root must point to an existing backend directory: ${root}`);
  console.log(`Reading Mongoose schemas from ${root}…`);
  const result = await mongooseParser.parse({ projectPath: root });
  for (const warning of result.warnings) console.warn(warning);
  if (!result.schema.tables.length)
    throw new Error("No Mongoose schema definitions found. Pass --root /path/to/your/backend.");
  const server = await startServer(result.schema, port, root);
  const models = result.schema.tables.filter((table) => table.kind !== "embedded").length;
  console.log(`\nModelens · http://localhost:${server.port}`);
  console.log(
    `${models} models · ${result.schema.relations.length} relationships · ${result.schema.tables.length - models} embedded definitions`,
  );
  console.log("Restart to reload model files; grouping edits apply immediately.");
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await server.close();
    process.exit(0);
  };
  process.once("SIGINT", () => void stop());
  process.once("SIGTERM", () => void stop());
} catch (error) {
  if ((error as NodeJS.ErrnoException).code === "EADDRINUSE")
    console.error(`Port ${options.port} is busy. Use --port 5174 or --port 0.`);
  else console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
