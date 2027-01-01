import { getStore, uuid, nowIso } from "./db";
import type { ItemRow } from "./items";

export interface Dependency { id: string; item_id: string; depends_on_id: string }

export async function listDependencies(): Promise<Dependency[]> {
  const store = await getStore();
  return (await store.list("item_dependencies")) as unknown as Dependency[];
}

export async function addDependency(itemId: string, dependsOnId: string): Promise<void> {
  if (itemId === dependsOnId) throw new Error("self_dependency");
  const store = await getStore();
  const now = nowIso();
  await store.put("item_dependencies", { id: uuid(), item_id: itemId, depends_on_id: dependsOnId, created_at: now, updated_at: now });
}

export async function removeDependency(id: string): Promise<void> {
  const store = await getStore();
  await store.remove("item_dependencies", id);
}

/** An item is blocked while any dependency is not in a done stage. */
export function blockedBy(itemId: string, deps: Dependency[], items: ItemRow[], doneStageIds: Set<string>): ItemRow[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return deps
    .filter((d) => d.item_id === itemId)
    .map((d) => byId.get(d.depends_on_id))
    .filter((i): i is ItemRow => !!i && !(i.stage_id && doneStageIds.has(i.stage_id)));
}

export function dependentsOf(itemId: string, deps: Dependency[]): string[] {
  return deps.filter((d) => d.depends_on_id === itemId).map((d) => d.item_id);
}
