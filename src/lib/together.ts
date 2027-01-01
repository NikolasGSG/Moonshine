import { getStore, getPreference, uuid, nowIso } from "./db";
import { createItem, updateItem, getItem } from "./items";
import { listItemTypes } from "./org";
import type { Row } from "./store";

/* Together (M7): invites (43), help handovers (58), trips (46),
   shared expenses (47), weekly planning sessions (59). */

export const USERS = ["sunshine", "moonshine"] as const;
export type User = (typeof USERS)[number];
export const otherUser = (u: string): User => (u === "sunshine" ? "moonshine" : "sunshine");

export async function localUser(): Promise<User> {
  const u = await getPreference<string>("local_user").catch(() => null);
  return u === "moonshine" ? "moonshine" : "sunshine";
}

/* Invites */
export interface Invite {
  id: string; item_id: string | null; from_user: string; to_user: string;
  status: string; proposed_start: string | null; proposed_end: string | null; message: string;
}
export async function listInvites(): Promise<Invite[]> {
  const store = await getStore();
  return (await store.list("invites")).filter((r) => !r.deleted_at) as unknown as Invite[];
}
export async function createInvite(input: { itemId: string; from: string; to: string; message?: string }): Promise<string> {
  const store = await getStore();
  const now = nowIso();
  const id = uuid();
  await store.put("invites", {
    id, item_id: input.itemId, from_user: input.from, to_user: input.to,
    status: "pending", proposed_start: null, proposed_end: null, message: input.message ?? "",
    created_at: now, updated_at: now, deleted_at: null,
  });
  await updateItem(input.itemId, { assignee: "both" }).catch(() => {});
  return id;
}
export async function respondInvite(id: string, action: "accepted" | "declined" | "proposed", proposedStart?: string | null, proposedEnd?: string | null): Promise<void> {
  const store = await getStore();
  const row = await store.get("invites", id);
  if (!row) return;
  await store.put("invites", {
    ...row, status: action,
    proposed_start: action === "proposed" ? proposedStart ?? null : row.proposed_start,
    proposed_end: action === "proposed" ? proposedEnd ?? null : row.proposed_end,
    updated_at: nowIso(),
  });
}
/** Sender accepts the proposed new time: move the item, mark accepted. */
export async function acceptProposedTime(inviteId: string): Promise<void> {
  const store = await getStore();
  const row = await store.get("invites", inviteId);
  if (!row) return;
  if (row.item_id && row.proposed_start) {
    await updateItem(String(row.item_id), {
      start_at: String(row.proposed_start),
      end_at: row.proposed_end ? String(row.proposed_end) : null,
    }).catch(() => {});
  }
  await store.put("invites", { ...row, status: "accepted", updated_at: nowIso() });
}

/* Help requests (58) */
export interface HelpRequest {
  id: string; item_id: string; from_user: string; to_user: string; status: string; message: string;
}
export async function listHelpRequests(): Promise<HelpRequest[]> {
  const store = await getStore();
  return (await store.list("help_requests")).filter((r) => !r.deleted_at) as unknown as HelpRequest[];
}
export async function createHelpRequest(itemId: string, from: string, to: string, message = ""): Promise<string> {
  const store = await getStore();
  const now = nowIso();
  const id = uuid();
  await store.put("help_requests", {
    id, item_id: itemId, from_user: from, to_user: to, status: "pending", message,
    created_at: now, updated_at: now, deleted_at: null,
  });
  return id;
}
export async function respondHelp(id: string, accept: boolean): Promise<void> {
  const store = await getStore();
  const row = await store.get("help_requests", id);
  if (!row) return;
  const now = nowIso();
  await store.put("help_requests", { ...row, status: accept ? "accepted" : "declined", updated_at: now });
  if (accept) await updateItem(String(row.item_id), { assignee: String(row.to_user) }).catch(() => {});
}

/* Shared expenses (47): payer covers upfront, split equally between both. */
export async function addSharedExpense(title: string, totalCents: number, payer: User, itemId: string | null = null): Promise<void> {
  const store = await getStore();
  const now = nowIso();
  const entryId = uuid();
  await store.put("money_entries", {
    id: entryId, kind: "expense", amount_cents: Math.round(totalCents), currency: "EUR",
    payer_id: payer, project_id: null, item_id: itemId, date: now.slice(0, 10), note: title,
    created_at: now, updated_at: now, deleted_at: null,
  });
  const half = Math.floor(totalCents / 2);
  for (const [user, share] of [["sunshine", half], ["moonshine", totalCents - half]] as const) {
    await store.put("expense_splits", {
      id: uuid(), money_entry_id: entryId, user_id: user, share_cents: share, settled: 0,
      created_at: now, updated_at: now,
    });
  }
}

export interface Balances { sunshinePaid: number; moonshinePaid: number; sunshineShare: number; moonshineShare: number; whoOwes: User | null; amountCents: number }
export async function expenseBalances(): Promise<Balances> {
  const store = await getStore();
  const entries = (await store.list("money_entries")).filter((r) => String(r.kind) === "expense" && !r.deleted_at);
  const splits = await store.list("expense_splits");
  const splitByEntry = new Map<string, Row[]>();
  for (const s of splits) {
    const arr = splitByEntry.get(String(s.money_entry_id)) ?? [];
    arr.push(s); splitByEntry.set(String(s.money_entry_id), arr);
  }
  let sunshinePaid = 0, moonshinePaid = 0, sunshineShare = 0, moonshineShare = 0;
  for (const e of entries) {
    if (String(e.payer_id) === "sunshine") sunshinePaid += Number(e.amount_cents ?? 0);
    else moonshinePaid += Number(e.amount_cents ?? 0);
    for (const s of splitByEntry.get(String(e.id)) ?? []) {
      if (String(s.user_id) === "sunshine") sunshineShare += Number(s.share_cents ?? 0);
      else moonshineShare += Number(s.share_cents ?? 0);
    }
  }
  const netSunshine = sunshinePaid - sunshineShare; // >0 means moonshine owes sunshine
  return {
    sunshinePaid, moonshinePaid, sunshineShare, moonshineShare,
    whoOwes: netSunshine > 0 ? "moonshine" : netSunshine < 0 ? "sunshine" : null,
    amountCents: Math.abs(netSunshine),
  };
}

/* Trips (46): trip item + trip_details; expenses link via item_id. */
export async function createTrip(input: { title: string; destination: string; budgetCents?: number | null; startAt?: string | null; endAt?: string | null }): Promise<string> {
  const types = await listItemTypes();
  const type = types.find((t) => t.key === "trip");
  if (!type) throw new Error("trip_type_missing");
  const id = await createItem({
    type_id: type.id, title: input.title, assignee: "both",
    start_at: input.startAt ?? null, end_at: input.endAt ?? null,
  });
  const store = await getStore();
  const now = nowIso();
  await store.put("trip_details", {
    item_id: id, destination: input.destination, budget_cents: input.budgetCents ?? null,
    created_at: now, updated_at: now,
  });
  return id;
}
export async function getTripDetails(itemId: string): Promise<{ destination: string; budget_cents: number | null } | null> {
  const store = await getStore();
  const row = await store.get("trip_details", itemId);
  if (!row) return null;
  return { destination: String(row.destination ?? ""), budget_cents: row.budget_cents == null ? null : Number(row.budget_cents) };
}
export async function tripSpentCents(itemId: string): Promise<number> {
  const store = await getStore();
  return (await store.list("money_entries"))
    .filter((r) => String(r.item_id) === itemId && !r.deleted_at)
    .reduce((s, r) => s + Number(r.amount_cents ?? 0), 0);
}

/* Weekly planning session (59) */
export async function savePlanningSession(notes: string, outcome: Record<string, unknown>): Promise<void> {
  const store = await getStore();
  const user = await localUser();
  const now = nowIso();
  await store.put("planning_sessions", {
    id: uuid(), user_id: user, date: now.slice(0, 10), notes,
    outcome_json: JSON.stringify(outcome), created_at: now, updated_at: now, deleted_at: null,
  });
}
export async function listPlanningSessions(): Promise<Row[]> {
  const store = await getStore();
  return (await store.list("planning_sessions")).filter((r) => !r.deleted_at)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export { getItem };
