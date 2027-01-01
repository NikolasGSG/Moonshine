import { getStore, uuid, nowIso } from "./db";
import type { Row } from "./store";

export interface ChecklistItem {
  id: string; item_id: string; title: string; done: number; assignee: string | null;
  sort_order: number; deleted_at: string | null;
}

export async function listChecklistItems(itemId: string): Promise<ChecklistItem[]> {
  const store = await getStore();
  return (await store.list("checklist_items"))
    .filter((r) => String(r.item_id) === itemId && !r.deleted_at)
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)) as unknown as ChecklistItem[];
}

export async function addChecklistItem(itemId: string, title: string, assignee?: string | null): Promise<void> {
  const store = await getStore();
  const now = nowIso();
  const existing = await listChecklistItems(itemId);
  await store.put("checklist_items", {
    id: uuid(), item_id: itemId, title, done: 0, assignee: assignee ?? null,
    sort_order: existing.length, created_at: now, updated_at: now, deleted_at: null,
  });
}

async function patchLine(id: string, changes: Row): Promise<void> {
  const store = await getStore();
  const row = await store.get("checklist_items", id);
  if (!row) return;
  await store.put("checklist_items", { ...row, ...changes, updated_at: nowIso() });
}

export const setChecklistDone = (id: string, done: boolean) => patchLine(id, { done: done ? 1 : 0 });
export const renameChecklistItem = (id: string, title: string) => patchLine(id, { title });

export async function deleteChecklistItem(id: string): Promise<void> {
  const now = nowIso();
  await patchLine(id, { deleted_at: now, updated_at: now });
}

export async function moveChecklistItem(id: string, dir: -1 | 1): Promise<void> {
  const store = await getStore();
  const row = await store.get("checklist_items", id);
  if (!row) return;
  const siblings = await listChecklistItems(String(row.item_id));
  const idx = siblings.findIndex((s) => s.id === id);
  const swap = siblings[idx + dir];
  if (!swap) return;
  await patchLine(id, { sort_order: swap.sort_order });
  await patchLine(swap.id, { sort_order: Number(row.sort_order ?? 0) });
}

export function checklistProgress(lines: ChecklistItem[]): { done: number; total: number; ratio: number } {
  const done = lines.filter((l) => l.done === 1).length;
  return { done, total: lines.length, ratio: lines.length ? done / lines.length : 0 };
}
