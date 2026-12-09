import { EMPTY_GROUPS, parseGroupsConfig, type GroupsConfig } from "../core";

export function readInitialGroups(): GroupsConfig {
  try {
    return parseGroupsConfig(
      (window as unknown as { __MODELENS_GROUPS__?: unknown }).__MODELENS_GROUPS__ ?? EMPTY_GROUPS,
    );
  } catch {
    return EMPTY_GROUPS;
  }
}
export async function reloadGroups(): Promise<GroupsConfig> {
  const response = await fetch("/api/groups");
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Could not read grouping configuration.");
  return parseGroupsConfig(body);
}
export async function persistGroups(config: GroupsConfig): Promise<GroupsConfig> {
  const response = await fetch("/api/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Could not save groups.");
  return parseGroupsConfig(body);
}
