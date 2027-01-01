import { getStore, getPreference, uuid, nowIso } from "./db";
import { visibilityOf } from "./privacy";
import type { Row } from "./store";
import type { RecurrenceRule, RecurrenceException } from "./recurrence";

export interface ItemRow {
  id: string; type_id: string; space_id: string | null; folder_id: string | null;
  project_id: string | null; parent_item_id: string | null; title: string; notes: string;
  stage_id: string | null; priority_id: string | null; privacy: string; assignee: string;
  start_at: string | null; end_at: string | null; due_at: string | null; all_day: number;
  timezone: string; estimate_minutes: number | null; travel_before_min: number;
  travel_after_min: number; location: string; energy_level: number | null;
  created_at: string; updated_at: string; deleted_at: string | null; owner_id?: string; source_item_id?: string | null;
  type_key?: string; type_name_en?: string; type_name_pt?: string; type_color?: string;
  priority_name_en?: string; priority_name_pt?: string; priority_color?: string;
  space_name?: string; tag_names?: string;
}

export interface ItemInput {
  type_id: string; space_id?: string | null; folder_id?: string | null;
  parent_item_id?: string | null; title: string; notes?: string;
  stage_id?: string | null; priority_id?: string | null; privacy?: string;
  assignee?: string; start_at?: string | null; end_at?: string | null;
  due_at?: string | null; all_day?: boolean; timezone?: string;
  estimate_minutes?: number | null; location?: string;
  travel_before_min?: number; travel_after_min?: number;
  project_id?: string | null; source_item_id?: string | null;
}

export interface FieldValueInput { field_id: string; kind: string; value: string | number | boolean | null }

async function loadMaps() {
  const store = await getStore();
  const [types, priorities, spaces, tags, itemTags] = await Promise.all([
    store.list("item_types"), store.list("priorities"), store.list("spaces"), store.list("tags"), store.list("item_tags"),
  ]);
  const byId = (rows: Row[]) => new Map(rows.map((r) => [String(r.id), r]));
  return { types: byId(types), priorities: byId(priorities), spaces: byId(spaces), tags: byId(tags), itemTags };
}

function compose(row: Row, maps: Awaited<ReturnType<typeof loadMaps>>): ItemRow {
  const type = maps.types.get(String(row.type_id));
  const priority = row.priority_id ? maps.priorities.get(String(row.priority_id)) : undefined;
  const space = row.space_id ? maps.spaces.get(String(row.space_id)) : undefined;
  const tagNames = maps.itemTags
    .filter((it) => String(it.item_id) === String(row.id))
    .map((it) => maps.tags.get(String(it.tag_id))?.name)
    .filter(Boolean)
    .join(",");
  return {
    ...(row as unknown as ItemRow),
    type_key: type ? String(type.key) : undefined,
    type_name_en: type ? String(type.name_en) : undefined,
    type_name_pt: type ? String(type.name_pt) : undefined,
    type_color: type ? String(type.color) : undefined,
    priority_name_en: priority ? String(priority.name_en) : undefined,
    priority_name_pt: priority ? String(priority.name_pt) : undefined,
    priority_color: priority ? String(priority.color) : undefined,
    space_name: space ? String(space.name) : undefined,
    tag_names: tagNames || undefined,
  };
}

const orderKey = (r: Row) => String(r.due_at ?? r.start_at ?? r.created_at ?? "");

async function viewer(): Promise<string> {
  return (await getPreference<string>("local_user").catch(() => null)) ?? "sunshine";
}

/** Mask an item copy for display: busy hides title/notes, private is excluded by callers. */
export function maskForViewer(item: ItemRow, viewerName: string): ItemRow {
  const vis = visibilityOf(item, viewerName);
  if (vis === "full") return item;
  return { ...item, title: BUSY_PLACEHOLDER, notes: "" };
}
export const BUSY_PLACEHOLDER = "Busy";

export async function listItems(): Promise<ItemRow[]> {
  const store = await getStore();
  const maps = await loadMaps();
  const me = await viewer();
  return (await store.list("items"))
    .filter((r) => !r.deleted_at)
    .map((r) => compose(r, maps))
    .filter((i) => visibilityOf(i, me) !== "private")
    .map((i) => maskForViewer(i, me))
    .sort((a, b) => orderKey(a as unknown as Row).localeCompare(orderKey(b as unknown as Row)));
}
export async function getItem(id: string): Promise<ItemRow | null> {
  const store = await getStore();
  const row = await store.get("items", id);
  if (!row) return null;
  const item = compose(row, await loadMaps());
  const me = await viewer();
  // Editing loads unmasked only for the owner/co-owned; others get the masked copy.
  return visibilityOf(item, me) === "full" ? item : maskForViewer(item, me);
}

/** Unmasked read for sync/internal logic (still local-device only). */
export async function getItemRaw(id: string): Promise<ItemRow | null> {
  const store = await getStore();
  const row = await store.get("items", id);
  if (!row) return null;
  return compose(row, await loadMaps());
}

export async function createItem(input: ItemInput, tagIds: string[] = [], fieldValues: FieldValueInput[] = []): Promise<string> {
  const store = await getStore();
  const localUser = (await getPreference<string>("local_user").catch(() => null)) ?? "sunshine";
  const id = uuid();
  const now = nowIso();
  await store.put("items", {
    id, type_id: input.type_id, space_id: input.space_id ?? null, folder_id: input.folder_id ?? null,
    project_id: input.project_id ?? null, source_item_id: input.source_item_id ?? null,
    parent_item_id: input.parent_item_id ?? null, title: input.title, notes: input.notes ?? "",
    stage_id: input.stage_id ?? null, priority_id: input.priority_id ?? null,
    privacy: input.privacy ?? "full", assignee: input.assignee ?? "sunshine", owner_id: localUser,
    start_at: input.start_at ?? null, end_at: input.end_at ?? null, due_at: input.due_at ?? null,
    all_day: input.all_day ? 1 : 0, timezone: input.timezone ?? "Europe/Lisbon",
    estimate_minutes: input.estimate_minutes ?? null,
    travel_before_min: input.travel_before_min ?? 0, travel_after_min: input.travel_after_min ?? 0,
    location: input.location ?? "", energy_level: null,
    created_at: now, updated_at: now, deleted_at: null,
  });
  await setItemTags(id, tagIds);
  await setFieldValues(id, fieldValues);
  return id;
}

const UPDATABLE = ["type_id","space_id","folder_id","parent_item_id","title","notes","stage_id","priority_id","privacy","assignee","start_at","end_at","due_at","all_day","timezone","estimate_minutes","location","energy_level","travel_before_min","travel_after_min","project_id","source_item_id"] as const;

export async function updateItem(id: string, patch: Partial<ItemInput> & { energy_level?: number | null }): Promise<void> {
  const store = await getStore();
  const row = await store.get("items", id);
  if (!row) return;
  const next: Row = { ...row, updated_at: nowIso() };
  for (const c of UPDATABLE) {
    if (c in patch) {
      const v = (patch as Record<string, unknown>)[c];
      next[c] = c === "all_day" ? (v ? 1 : 0) : v ?? null;
    }
  }
  await store.put("items", next);
}

export async function setItemTags(itemId: string, tagIds: string[]): Promise<void> {
  const store = await getStore();
  for (const r of await store.list("item_tags")) if (String(r.item_id) === itemId) await store.remove("item_tags", [String(r.item_id), String(r.tag_id)]);
  for (const tagId of [...new Set(tagIds)]) await store.put("item_tags", { item_id: itemId, tag_id: tagId });
}
export async function getItemTagIds(itemId: string): Promise<string[]> {
  const store = await getStore();
  return (await store.list("item_tags")).filter((r) => String(r.item_id) === itemId).map((r) => String(r.tag_id));
}

export async function setFieldValues(itemId: string, values: FieldValueInput[]): Promise<void> {
  const store = await getStore();
  for (const r of await store.list("item_field_values")) if (String(r.item_id) === itemId) await store.remove("item_field_values", String(r.id));
  for (const fv of values) {
    await store.put("item_field_values", {
      id: uuid(), item_id: itemId, field_id: fv.field_id,
      value_text: fv.kind === "text" || fv.kind === "select" ? fv.value : null,
      value_number: fv.kind === "number" || fv.kind === "money" || fv.kind === "grade" ? fv.value : null,
      value_date: fv.kind === "date" ? fv.value : null,
      value_bool: fv.kind === "boolean" ? (fv.value ? 1 : 0) : null,
    });
  }
}
export async function getFieldValues(itemId: string): Promise<Record<string, string | number | boolean | null>> {
  const store = await getStore();
  const rows = (await store.list("item_field_values")).filter((r) => String(r.item_id) === itemId);
  const out: Record<string, string | number | boolean | null> = {};
  for (const r of rows) {
    out[String(r.field_id)] = (r.value_text ?? r.value_number ?? r.value_date ?? (r.value_bool == null ? null : Number(r.value_bool) === 1)) as string | number | boolean | null;
  }
  return out;
}

async function setDeleted(id: string, deleted: boolean): Promise<void> {
  const store = await getStore();
  const row = await store.get("items", id);
  if (!row) return;
  const now = nowIso();
  await store.put("items", { ...row, deleted_at: deleted ? now : null, updated_at: now });
}
export const trashItem = (id: string) => setDeleted(id, true);
export const restoreItem = (id: string) => setDeleted(id, false);
export async function purgeItem(id: string): Promise<void> {
  const store = await getStore();
  for (const r of await store.list("items")) if (String(r.parent_item_id) === id) await setDeleted(String(r.id), true);
  for (const r of await store.list("item_tags")) if (String(r.item_id) === id) await store.remove("item_tags", [String(r.item_id), String(r.tag_id)]);
  for (const r of await store.list("item_field_values")) if (String(r.item_id) === id) await store.remove("item_field_values", String(r.id));
  for (const r of await store.list("recurrence_rules")) if (String(r.item_id) === id) await store.remove("recurrence_rules", String(r.id));
  for (const r of await store.list("recurrence_exceptions")) if (String(r.item_id) === id) await store.remove("recurrence_exceptions", String(r.id));
  await store.remove("items", id);
}
export async function listTrashed(): Promise<ItemRow[]> {
  const store = await getStore();
  const maps = await loadMaps();
  return (await store.list("items")).filter((r) => r.deleted_at).map((r) => compose(r, maps)).sort((a, b) => String(b.deleted_at).localeCompare(String(a.deleted_at)));
}

export async function searchItems(query: string): Promise<ItemRow[]> {
  const q = query.trim().toLowerCase();
  const all = await listItems();
  if (!q) return all;
  return all.filter((i) =>
    i.title.toLowerCase().includes(q) ||
    (i.notes ?? "").toLowerCase().includes(q) ||
    (i.tag_names ?? "").toLowerCase().includes(q),
  );
}

/* Recurrence storage */
export interface RecurrenceRow { id: string; item_id: string; freq: string; interval: number; weekdays_json: string; until_date: string | null; count_limit: number | null; timezone: string }

export function ruleToRow(rule: RecurrenceRule): Omit<RecurrenceRow, "id"> {
  return { item_id: "", freq: rule.freq, interval: rule.interval, weekdays_json: JSON.stringify(rule.weekdays), until_date: rule.until, count_limit: rule.count, timezone: "Europe/Lisbon" };
}
export function rowToRule(r: RecurrenceRow): RecurrenceRule {
  return { freq: r.freq as RecurrenceRule["freq"], interval: r.interval, weekdays: JSON.parse(r.weekdays_json || "[]") as number[], until: r.until_date, count: r.count_limit };
}

export async function setRecurrence(itemId: string, rule: RecurrenceRule | null, timezone = "Europe/Lisbon"): Promise<void> {
  const store = await getStore();
  for (const r of await store.list("recurrence_rules")) if (String(r.item_id) === itemId) await store.remove("recurrence_rules", String(r.id));
  if (rule) {
    await store.put("recurrence_rules", {
      id: uuid(), item_id: itemId, freq: rule.freq, interval: Math.max(1, rule.interval),
      weekdays_json: JSON.stringify(rule.weekdays), until_date: rule.until, count_limit: rule.count, timezone,
    });
  }
}
export async function getRecurrence(itemId: string): Promise<RecurrenceRow | null> {
  const store = await getStore();
  const rows = (await store.list("recurrence_rules")).filter((r) => String(r.item_id) === itemId);
  return (rows[0] as unknown as RecurrenceRow) ?? null;
}
export async function listRecurrences(): Promise<RecurrenceRow[]> {
  const store = await getStore();
  return (await store.list("recurrence_rules")) as unknown as RecurrenceRow[];
}
export async function addRecurrenceException(itemId: string, ex: RecurrenceException): Promise<void> {
  const store = await getStore();
  const existing = (await store.list("recurrence_exceptions")).find((r) => String(r.item_id) === itemId && String(r.occurrence_date) === ex.occurrence_date);
  await store.put("recurrence_exceptions", {
    id: existing ? String(existing.id) : uuid(), item_id: itemId,
    occurrence_date: ex.occurrence_date, action: ex.action, new_start_at: ex.new_start_at,
  });
}
export async function listRecurrenceExceptions(itemId: string): Promise<RecurrenceException[]> {
  const store = await getStore();
  return (await store.list("recurrence_exceptions"))
    .filter((r) => String(r.item_id) === itemId)
    .map((r) => ({ occurrence_date: String(r.occurrence_date), action: String(r.action) as RecurrenceException["action"], new_start_at: (r.new_start_at as string | null) ?? null }))
    .sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
}
