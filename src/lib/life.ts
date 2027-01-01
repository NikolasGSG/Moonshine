import { getStore, uuid, nowIso } from "./db";
import { listCustomFields, createCustomField } from "./org";
import { getFieldValues } from "./items";

/** Bills: amount lives in a global custom field (kind money, key 'amount'). */
export async function ensureBillAmountField(): Promise<string> {
  const fields = await listCustomFields(null);
  const existing = fields.find((f) => f.key === "amount" && f.kind === "money" && f.item_type_id == null);
  if (existing) return existing.id;
  await createCustomField(null, "Amount", "Valor", "money", []);
  const after = await listCustomFields(null);
  return after.find((f) => f.key === "amount" && f.kind === "money" && f.item_type_id == null)?.id ?? "";
}

export async function getBillAmountCents(itemId: string, fieldId: string): Promise<number | null> {
  const vals = await getFieldValues(itemId);
  const v = vals[fieldId];
  return typeof v === "number" ? Math.round(v) : null;
}

export async function recordBillPayment(itemId: string, amountCents: number, payer = "sunshine"): Promise<void> {
  const store = await getStore();
  const now = nowIso();
  await store.put("money_entries", {
    id: uuid(), kind: "bill_payment", amount_cents: amountCents, currency: "EUR",
    payer_id: payer, project_id: null, item_id: itemId, date: now.slice(0, 10),
    note: "", created_at: now, updated_at: now, deleted_at: null,
  });
}

/** Next yearly occurrence of a month/day (important dates, birthdays). */
export function nextYearly(fromIso: string, now = new Date()): Date {
  const base = new Date(fromIso);
  const thisYear = new Date(now.getFullYear(), base.getMonth(), base.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return thisYear >= today ? thisYear : new Date(now.getFullYear() + 1, base.getMonth(), base.getDate());
}

export function daysUntil(d: Date, now = new Date()): number {
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((a - b) / 86400000);
}

/* Habit / routine logs */
export async function getHabitDone(itemId: string, userId: string, dateKey: string): Promise<boolean> {
  const store = await getStore();
  const row = (await store.list("habit_logs")).find(
    (r) => String(r.item_id) === itemId && String(r.user_id) === userId && String(r.date) === dateKey,
  );
  return Number(row?.done ?? 0) === 1;
}

export async function toggleHabit(itemId: string, userId: string, dateKey: string): Promise<boolean> {
  const store = await getStore();
  const rows = await store.list("habit_logs");
  const existing = rows.find((r) => String(r.item_id) === itemId && String(r.user_id) === userId && String(r.date) === dateKey);
  const now = nowIso();
  const done = !(existing && Number(existing.done ?? 0) === 1);
  if (existing) {
    await store.put("habit_logs", { ...existing, done: done ? 1 : 0, updated_at: now });
  } else {
    await store.put("habit_logs", {
      id: uuid(), item_id: itemId, user_id: userId, date: dateKey, done: done ? 1 : 0,
      value: null, note: "", created_at: now, updated_at: now,
    });
  }
  return done;
}

/* Routine logs (27): checklist-type items act as routines (morning/evening/weekly). */
export async function toggleRoutineDone(itemId: string, userId: string, dateKey: string): Promise<boolean> {
  const store = await getStore();
  const existing = (await store.list("routine_logs")).find(
    (r) => String(r.item_id) === itemId && String(r.user_id) === userId && String(r.date) === dateKey,
  );
  const now = nowIso();
  const done = !(existing && Number(existing.completed ?? 0) === 1);
  if (existing) await store.put("routine_logs", { ...existing, completed: done ? 1 : 0, updated_at: now });
  else await store.put("routine_logs", { id: uuid(), item_id: itemId, user_id: userId, date: dateKey, completed: done ? 1 : 0, created_at: now, updated_at: now });
  return done;
}
export async function listRoutineDoneKeys(itemId: string, userId: string): Promise<Set<string>> {
  const store = await getStore();
  const out = new Set<string>();
  for (const r of await store.list("routine_logs")) {
    if (String(r.item_id) === itemId && String(r.user_id) === userId && Number(r.completed ?? 0) === 1) out.add(String(r.date));
  }
  return out;
}

export async function listHabitDoneKeys(itemId: string, userId: string): Promise<Set<string>> {
  const store = await getStore();
  const out = new Set<string>();
  for (const r of await store.list("habit_logs")) {
    if (String(r.item_id) === itemId && String(r.user_id) === userId && Number(r.done ?? 0) === 1) out.add(String(r.date));
  }
  return out;
}
