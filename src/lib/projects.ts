import { getStore, getPreference, uuid, nowIso } from "./db";
import { listItems, createItem, type ItemRow } from "./items";
import { listItemTypes } from "./org";
import type { Row } from "./store";

export interface ProjectDetails {
  item_id: string; client_id: string | null; goal: string; scope: string;
  definition_of_done: string; where_left_off: string; next_step_item_id: string | null;
  focus_mode: number; time_budget_minutes: number | null; health_override: string | null;
  health_reason: string;
}

export interface Client { id: string; name: string; contact: string; notes: string }

async function rowsWhere(table: string, field: string, value: string): Promise<Row[]> {
  const store = await getStore();
  return (await store.list(table)).filter((r) => String(r[field]) === value && !r.deleted_at);
}
async function putRow(table: string, row: Row): Promise<void> {
  const store = await getStore();
  await store.put(table, row);
}
async function softDelete(table: string, id: string): Promise<void> {
  const store = await getStore();
  const row = await store.get(table, id);
  if (!row) return;
  const now = nowIso();
  await store.put(table, { ...row, deleted_at: now, updated_at: now });
}

export async function createProject(input: {
  title: string; clientId?: string | null; goal?: string; scope?: string;
  definitionOfDone?: string; timeBudgetMinutes?: number | null; assignee?: string;
}): Promise<string> {
  const types = await listItemTypes();
  const projectType = types.find((t) => t.key === "project");
  if (!projectType) throw new Error("project_type_missing");
  const id = await createItem({
    type_id: projectType.id, title: input.title, assignee: input.assignee ?? "sunshine",
  });
  const now = nowIso();
  await putRow("project_details", {
    item_id: id, client_id: input.clientId ?? null,
    goal: input.goal ?? "", scope: input.scope ?? "", definition_of_done: input.definitionOfDone ?? "",
    where_left_off: "", next_step_item_id: null, focus_mode: 0,
    time_budget_minutes: input.timeBudgetMinutes ?? null, health_override: null, health_reason: "",
    created_at: now, updated_at: now,
  });
  return id;
}

export async function listProjects(): Promise<{ item: ItemRow; details: ProjectDetails }[]> {
  const store = await getStore();
  const [details, items] = await Promise.all([
    store.list("project_details"),
    listItems(),
  ]);
  const byId = new Map(items.map((i) => [i.id, i]));
  return details
    .map((d) => ({ item: byId.get(String(d.item_id)), details: d as unknown as ProjectDetails }))
    .filter((x): x is { item: ItemRow; details: ProjectDetails } => !!x.item)
    .sort((a, b) => a.item.title.localeCompare(b.item.title));
}

export async function getProjectDetails(projectId: string): Promise<ProjectDetails | null> {
  const store = await getStore();
  const row = await store.get("project_details", projectId);
  return (row as unknown as ProjectDetails) ?? null;
}

export async function updateProjectDetails(projectId: string, patch: Partial<ProjectDetails>): Promise<void> {
  const cur = await getProjectDetails(projectId);
  if (!cur) throw new Error("project_not_found");
  await putRow("project_details", { ...cur, ...patch, item_id: projectId, updated_at: nowIso() });
}

export async function listMilestones(projectId: string): Promise<ItemRow[]> {
  return (await listItems()).filter((i) => i.project_id === projectId && i.type_key === "milestone");
}

export async function createMilestone(projectId: string, title: string, dueAt?: string | null, stageId?: string | null): Promise<string> {
  const types = await listItemTypes();
  const type = types.find((t) => t.key === "milestone");
  if (!type) throw new Error("milestone_type_missing");
  return createItem({ type_id: type.id, title, project_id: projectId, due_at: dueAt ?? null, stage_id: stageId ?? null, assignee: "both" });
}

/* Clients */
export async function listClients(): Promise<Client[]> {
  const store = await getStore();
  return (await store.list("clients")).filter((r) => !r.deleted_at) as unknown as Client[];
}
export async function createClient(name: string, contact = "", notes = ""): Promise<string> {
  const id = uuid(); const now = nowIso();
  await putRow("clients", { id, name, contact, notes, created_at: now, updated_at: now, deleted_at: null });
  return id;
}
export const deleteClient = (id: string) => softDelete("clients", id);

/* Project log collections: blockers / ideas / decisions / journal */
export interface Blocker { id: string; kind: string; text: string; waiting_on: string; resolved: number }
export async function listBlockers(projectId: string): Promise<Blocker[]> {
  return (await rowsWhere("project_blockers", "project_id", projectId)) as unknown as Blocker[];
}
export async function addBlocker(projectId: string, text: string, kind: "blocker" | "waiting" = "blocker", waitingOn = ""): Promise<void> {
  const now = nowIso();
  await putRow("project_blockers", {
    id: uuid(), project_id: projectId, kind, text, item_id: null, waiting_on: waitingOn,
    resolved: 0, created_at: now, updated_at: now, deleted_at: null,
  });
}
export async function resolveBlocker(id: string, resolved: boolean): Promise<void> {
  const store = await getStore();
  const row = await store.get("project_blockers", id);
  if (row) await store.put("project_blockers", { ...row, resolved: resolved ? 1 : 0, updated_at: nowIso() });
}

export async function listSimpleLog(table: string, projectId: string): Promise<Row[]> {
  return rowsWhere(table, "project_id", projectId);
}
export async function addSimpleLog(table: string, projectId: string, fields: Row): Promise<void> {
  const now = nowIso();
  await putRow(table, { id: uuid(), project_id: projectId, ...fields, created_at: now, updated_at: now, deleted_at: null });
}
export const deleteLogRow = (table: string, id: string) => softDelete(table, id);

/* Time tracking (24) */
export async function addTimeEntry(projectId: string, minutes: number, note = "", itemId: string | null = null): Promise<void> {
  const store = await getStore();
  const user = (await getPreference<string>("local_user").catch(() => null)) ?? "sunshine";
  const now = nowIso();
  await store.put("time_entries", {
    id: uuid(), item_id: itemId, project_id: projectId, user_id: user,
    start_at: null, end_at: null, minutes: Math.max(0, Math.round(minutes)), note,
    created_at: now, updated_at: now, deleted_at: null,
  });
}
export async function listTimeEntries(projectId: string): Promise<Row[]> {
  return rowsWhere("time_entries", "project_id", projectId);
}
export async function totalTimeMinutes(projectId: string): Promise<number> {
  return (await listTimeEntries(projectId)).reduce((s, r) => s + Number(r.minutes ?? 0), 0);
}

/* Money (70) */
export async function listMoneyEntries(projectId: string): Promise<Row[]> {
  return rowsWhere("money_entries", "project_id", projectId);
}
export async function addMoneyEntry(projectId: string, kind: "project_cost" | "income", amountCents: number, note = ""): Promise<void> {
  const store = await getStore();
  const now = nowIso();
  await store.put("money_entries", {
    id: uuid(), kind, amount_cents: Math.round(amountCents), currency: "EUR",
    payer_id: null, project_id: projectId, item_id: null, date: now.slice(0, 10), note,
    created_at: now, updated_at: now, deleted_at: null,
  });
}
export async function projectMoneyTotals(projectId: string): Promise<{ costs: number; income: number }> {
  const rows = await listMoneyEntries(projectId);
  return {
    costs: rows.filter((r) => r.kind === "project_cost").reduce((s, r) => s + Number(r.amount_cents ?? 0), 0),
    income: rows.filter((r) => r.kind === "income").reduce((s, r) => s + Number(r.amount_cents ?? 0), 0),
  };
}

/* Meeting notes -> tasks (25) */
export async function listMeetingNotes(projectId: string): Promise<ItemRow[]> {
  return (await listItems()).filter((i) => i.project_id === projectId && i.type_key === "meeting_note");
}
export async function createMeetingNote(projectId: string, title: string, body: string): Promise<string> {
  const types = await listItemTypes();
  const type = types.find((t) => t.key === "meeting_note");
  if (!type) throw new Error("meeting_type_missing");
  return createItem({ type_id: type.id, title, notes: body, project_id: projectId, assignee: "both" });
}
/** Each non-empty line of the note body becomes a task linked to the note. */
export async function tasksFromMeetingNote(noteId: string): Promise<string[]> {
  const all = await listItems();
  const note = all.find((i) => i.id === noteId);
  if (!note) throw new Error("note_not_found");
  const types = await listItemTypes();
  const taskType = types.find((t) => t.key === "task");
  if (!taskType) return [];
  const ids: string[] = [];
  for (const line of note.notes.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    ids.push(await createItem({
      type_id: taskType.id, title: line, project_id: note.project_id,
      source_item_id: note.id, assignee: note.assignee,
    }));
  }
  return ids;
}

/* Per-project custom stages (62): stage rows scoped by project_id. */
export interface ProjectStage { id: string; name_en: string; name_pt: string; color: string; sort_order: number; is_done: number }
export async function listProjectStages(projectId: string): Promise<ProjectStage[]> {
  const store = await getStore();
  return (await store.list("stages"))
    .filter((r) => String(r.project_id ?? "") === projectId && !r.deleted_at)
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)) as unknown as ProjectStage[];
}
export async function createProjectStage(projectId: string, nameEn: string, namePt: string, color: string, isDone: boolean): Promise<void> {
  const store = await getStore();
  const existing = await listProjectStages(projectId);
  const now = nowIso();
  await store.put("stages", {
    id: uuid(), item_type_id: null, project_id: projectId, name_en: nameEn, name_pt: namePt,
    color, sort_order: existing.length + 1, is_done: isDone ? 1 : 0,
    created_at: now, updated_at: now, deleted_at: null,
  });
}
