import { getStore, uuid, nowIso } from "./db";
import { createItem, getItem, getItemTagIds, getFieldValues, type ItemInput, type FieldValueInput } from "./items";
import { listChecklistItems, addChecklistItem } from "./checklists";
import { listCustomFields } from "./org";

export interface TemplateRow {
  id: string; kind: string; name: string; payload_json: string; deleted_at: string | null;
}

interface TemplatePayload {
  item: ItemInput & { parent_item_id?: string | null };
  tagIds: string[];
  fieldValues: FieldValueInput[];
  checklist: string[];
  projectDetails?: Record<string, unknown> | null;
}

export async function listTemplates(kind?: string): Promise<TemplateRow[]> {
  const store = await getStore();
  return (await store.list("templates"))
    .filter((r) => !r.deleted_at && (!kind || String(r.kind) === kind)) as unknown as TemplateRow[];
}

export async function createTemplateFromItem(itemId: string, name: string, kind = "item"): Promise<void> {
  const store = await getStore();
  const item = await getItem(itemId);
  if (!item) throw new Error("item_not_found");
  const fields = await listCustomFields(item.type_id);
  const values = await getFieldValues(itemId);
  const fieldValues: FieldValueInput[] = fields
    .filter((f) => f.id in values)
    .map((f) => ({ field_id: f.id, kind: f.kind, value: values[f.id] ?? null }));
  const checklist = (await listChecklistItems(itemId)).map((l) => l.title);
  let projectDetails: Record<string, unknown> | null = null;
  const pd = await store.get("project_details", itemId);
  if (pd) projectDetails = { ...pd };
  const payload: TemplatePayload = {
    item: {
      type_id: item.type_id, space_id: item.space_id, folder_id: item.folder_id,
      title: item.title, notes: item.notes, stage_id: item.stage_id, priority_id: item.priority_id,
      privacy: item.privacy, assignee: item.assignee, start_at: item.start_at, end_at: item.end_at,
      due_at: item.due_at, all_day: item.all_day === 1, timezone: item.timezone,
      estimate_minutes: item.estimate_minutes, location: item.location,
    },
    tagIds: await getItemTagIds(itemId),
    fieldValues,
    checklist,
    projectDetails,
  };
  const now = nowIso();
  await store.put("templates", {
    id: uuid(), kind, name, payload_json: JSON.stringify(payload),
    created_at: now, updated_at: now, deleted_at: null,
  });
}

/** Applies a template: creates a fresh item (new title if given) + checklist lines. Returns new item id. */
export async function applyTemplate(templateId: string, titleOverride?: string): Promise<string> {
  const store = await getStore();
  const tpl = await store.get("templates", templateId);
  if (!tpl) throw new Error("template_not_found");
  const payload = JSON.parse(String(tpl.payload_json)) as TemplatePayload;
  const id = await createItem(
    { ...payload.item, title: titleOverride?.trim() ? titleOverride.trim() : payload.item.title },
    payload.tagIds,
    payload.fieldValues,
  );
  for (const line of payload.checklist) await addChecklistItem(id, line);
  if (payload.projectDetails) {
    const now = nowIso();
    await store.put("project_details", {
      ...payload.projectDetails, item_id: id, created_at: now, updated_at: now,
    });
  }
  return id;
}

export async function deleteTemplate(id: string): Promise<void> {
  const store = await getStore();
  const row = await store.get("templates", id);
  if (!row) return;
  const now = nowIso();
  await store.put("templates", { ...row, deleted_at: now, updated_at: now });
}
