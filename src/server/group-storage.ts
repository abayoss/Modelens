import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { EMPTY_GROUPS, parseGroupsConfig, type GroupsConfig } from "../core";

export async function loadGroups(projectPath: string): Promise<GroupsConfig> {
  try {
    return parseGroupsConfig(
      JSON.parse(await readFile(path.join(projectPath, ".modelens", "groups.json"), "utf8")),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return EMPTY_GROUPS;
    throw error;
  }
}

export async function saveGroups(projectPath: string, input: unknown): Promise<GroupsConfig> {
  const config = parseGroupsConfig(input);
  const sorted = {
    ...config,
    assignments: Object.fromEntries(
      Object.entries(config.assignments).sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
  const dir = path.join(projectPath, ".modelens");
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, "groups.json"),
    temp = `${target}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, JSON.stringify(sorted, null, 2) + "\n", "utf8");
    await rename(temp, target);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
  return sorted;
}
