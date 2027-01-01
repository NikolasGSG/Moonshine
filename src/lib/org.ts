import { getStore, uuid, nowIso, type Space, type Priority, type ItemType, type Stage } from "./db";
import { slugify } from "./util";
import type { Row } from "./store";
export { slugify };

export interface Folder { id: string; space_id: string | null; parent_id: string | null; name: string; color: string; sort_order: number; deleted_at: string | null }
export interface Tag { id: string; name: string; color: string; deleted_at: string | null }
export interface CustomField { id: string; item_type_id: string | null; key: string; name_en: string; name_pt: string; kind: string; options_json: string; required: number; sort_order: number; deleted_at: string | null }

const active = <T,>(rows: Row[]) => rows.filter((r) => !r.deleted_at) as unknown as T[];
const bySort = (a: Row, b: Row) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(a.name_en ?? a.name ?? "").localeCompare(String(b.name_en ?? b.name ?? ""));

async function list<T>(table: string): Promise<T[]> {
  const store = await getStore();
  return active<T>(await store.list(table)).sort((a, b) => bySort(a as unknown as Row, b as unknown as Row));
}
async function patch(table: string, id: string, changes: Row): Promise<void> {
  const store = await getStore();
  const row = await store.get(table, id);
  if (!row) return;
  await store.put(table, { ...row, ...changes, updated_at: nowIso() });
}
async function softDelete(table: string, id: string): Promise<void> {
  const now = nowIso();
  await patch(table, id, { deleted_at: now, updated_at: now });
}
async function nextSort(table: string, field: string): Promise<number> {
  const rows = await list<Row>(table);
  return rows.reduce((m, r) => Math.max(m, Number(r[field] ?? 0)), 0) + 1;
}

/* Spaces */
export const listSpaces = () => list<Space>("spaces");
export async function createSpace(name: string, color: string): Promise<void> {
  const store = await getStore(); const now = nowIso();
  await store.put("spaces", { id: uuid(), name, color, icon: "", sort_order: await nextSort("spaces", "sort_order"), created_at: now, updated_at: now, deleted_at: null });
}
export const updateSpace = (id: string, name: string, color: string) => patch("spaces", id, { name, color });
export const deleteSpace = (id: string) => softDelete("spaces", id);

/* Folders */
export const listFolders = () => list<Folder>("folders");
export async function createFolder(name: string, color: string, spaceId: string | null, parentId: string | null): Promise<void> {
  const store = await getStore(); const now = nowIso();
  await store.put("folders", { id: uuid(), space_id: spaceId, parent_id: parentId, name, color, sort_order: await nextSort("folders", "sort_order"), created_at: now, updated_at: now, deleted_at: null });
}
export const updateFolder = (id: string, name: string, color: string) => patch("folders", id, { name, color });
export const deleteFolder = (id: string) => softDelete("folders", id);

/* Tags */
export const listTags = async () => (await list<Tag>("tags")).sort((a, b) => a.name.localeCompare(b.name));
export async function createTag(name: string, color: string): Promise<void> {
  const existing = (await listTags()).filter((t) => t.name.toLowerCase() === name.toLowerCase());
  if (existing.length) throw new Error("tag_exists");
  const store = await getStore(); const now = nowIso();
  await store.put("tags", { id: uuid(), name, color, created_at: now, updated_at: now, deleted_at: null });
}
export const updateTag = (id: string, name: string, color: string) => patch("tags", id, { name, color });
export async function deleteTag(id: string): Promise<void> {
  const store = await getStore();
  for (const r of await store.list("item_tags")) if (String(r.tag_id) === id) await store.remove("item_tags", [String(r.item_id), String(r.tag_id)]);
  await softDelete("tags", id);
}

/* Priorities */
export const listPriorities = async () => (await list<Priority>("priorities")).sort((a, b) => a.rank - b.rank);
export async function createPriority(nameEn: string, namePt: string, color: string): Promise<void> {
  const store = await getStore(); const now = nowIso();
  await store.put("priorities", { id: uuid(), key: slugify(nameEn) + "_" + uuid().slice(0, 6), name_en: nameEn, name_pt: namePt, color, rank: await nextSort("priorities", "rank"), created_at: now, updated_at: now, deleted_at: null });
}
export const updatePriority = (id: string, nameEn: string, namePt: string, color: string, rank: number) =>
  patch("priorities", id, { name_en: nameEn, name_pt: namePt, color, rank });
export const deletePriority = (id: string) => softDelete("priorities", id);

/* Item types */
export const listItemTypes = () => list<ItemType>("item_types");
export async function createItemType(key: string, nameEn: string, namePt: string, color: string): Promise<void> {
  const store = await getStore();
  const cleanKey = slugify(key);
  const all = await store.list("item_types");
  if (all.some((t) => String(t.key) === cleanKey)) throw new Error("type_exists");
  const now = nowIso();
  await store.put("item_types", { id: uuid(), key: cleanKey, name_en: nameEn, name_pt: namePt, icon: "", color, builtin: 0, sort_order: await nextSort("item_types", "sort_order"), created_at: now, updated_at: now, deleted_at: null });
}
export const updateItemType = (id: string, nameEn: string, namePt: string, color: string) =>
  patch("item_types", id, { name_en: nameEn, name_pt: namePt, color });
export async function deleteItemType(id: string): Promise<void> {
  const store = await getStore();
  const row = await store.get("item_types", id);
  if (Number(row?.builtin ?? 0) === 1) throw new Error("builtin_type");
  await softDelete("item_types", id);
}

/* Custom fields */
export async function listCustomFields(typeId: string | null): Promise<CustomField[]> {
  const rows = await list<CustomField>("custom_fields");
  if (typeId) return rows.filter((f) => f.item_type_id == null || f.item_type_id === typeId);
  return rows;
}
export async function createCustomField(typeId: string | null, nameEn: string, namePt: string, kind: string, options: string[]): Promise<void> {
  const store = await getStore(); const now = nowIso();
  await store.put("custom_fields", { id: uuid(), item_type_id: typeId, key: slugify(nameEn), name_en: nameEn, name_pt: namePt, kind, options_json: JSON.stringify(options), required: 0, sort_order: await nextSort("custom_fields", "sort_order"), created_at: now, updated_at: now, deleted_at: null });
}
export const updateCustomField = (id: string, nameEn: string, namePt: string) => patch("custom_fields", id, { name_en: nameEn, name_pt: namePt });
export const deleteCustomField = (id: string) => softDelete("custom_fields", id);

/* Stages */
export async function listStages(typeId: string | null): Promise<Stage[]> {
  const rows = await list<Stage>("stages");
  if (typeId) return rows.filter((s) => s.item_type_id == null || s.item_type_id === typeId);
  return rows;
}
export async function createStage(typeId: string | null, nameEn: string, namePt: string, color: string, isDone: boolean): Promise<void> {
  const store = await getStore(); const now = nowIso();
  await store.put("stages", { id: uuid(), item_type_id: typeId, name_en: nameEn, name_pt: namePt, color, sort_order: await nextSort("stages", "sort_order"), is_done: isDone ? 1 : 0, created_at: now, updated_at: now, deleted_at: null });
}
export const updateStage = (id: string, nameEn: string, namePt: string) => patch("stages", id, { name_en: nameEn, name_pt: namePt });
export const deleteStage = (id: string) => softDelete("stages", id);
