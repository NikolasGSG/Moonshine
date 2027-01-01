import { getStore, getPreference, setPreference, uuid, nowIso } from "./db";
import { listItems, type ItemRow } from "./items";
import { visibilityOf, BUSY_TITLE } from "./privacy";
import { dateKey } from "./util";
import type { Row } from "./store";

/* Reminders (feature 5, M3): rules -> due calculation -> inbox rows.
   The same windows are re-implemented by the Apps Script emailer
   (appsscript/Code.gs) so emails arrive with computers off. */

export interface ReminderPrefs {
  quiet: { start: string; end: string } | null; // "HH:MM" local
  dailySummary: string | null; // "HH:MM" local
  triggers: number[]; // minutes before due/start
}

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  quiet: null, dailySummary: "08:00", triggers: [1440, 60, 0],
};

export async function getReminderPrefs(): Promise<ReminderPrefs> {
  const p = await getPreference<Partial<ReminderPrefs>>("reminder_prefs").catch(() => null);
  return { ...DEFAULT_REMINDER_PREFS, ...(p ?? {}) };
}
export async function setReminderPrefs(p: ReminderPrefs): Promise<void> {
  await setPreference("reminder_prefs", p);
}

export function inQuietHours(now: Date, quiet: ReminderPrefs["quiet"]): boolean {
  if (!quiet) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = quiet.start.split(":").map(Number);
  const [eh, em] = quiet.end.split(":").map(Number);
  const s = sh * 60 + sm; const e = eh * 60 + em;
  return s <= e ? cur >= s && cur < e : cur >= s || cur < e;
}

export interface DueReminder {
  item: ItemRow; fireAt: Date; minutesBefore: number; dedupKey: string; maskedTitle: string;
}

/** Reminders whose fire time falls in (now - windowMs, now]. */
export function computeDue(
  items: ItemRow[], now: Date, triggers: number[], viewer: string, windowMs = 10 * 60000,
): DueReminder[] {
  const out: DueReminder[] = [];
  for (const item of items) {
    const baseIso = item.due_at ?? item.start_at;
    if (!baseIso || item.deleted_at) continue;
    const vis = visibilityOf(item, viewer);
    if (vis === "private") continue;
    const base = new Date(baseIso);
    for (const mins of triggers) {
      const fireAt = new Date(base.getTime() - mins * 60000);
      if (fireAt.getTime() <= now.getTime() && fireAt.getTime() > now.getTime() - windowMs) {
        out.push({
          item, fireAt, minutesBefore: mins,
          dedupKey: `${item.id}:${mins}:${dateKey(base)}`,
          maskedTitle: vis === "busy" ? BUSY_TITLE : item.title,
        });
      }
    }
  }
  return out;
}

export interface NotificationRow {
  id: string; user_id: string; item_id: string | null; kind: string;
  payload_json: string; read_at: string | null; created_at: string; updated_at: string;
}

export async function listNotifications(userId: string): Promise<NotificationRow[]> {
  const store = await getStore();
  return (await store.list("notifications"))
    .filter((r) => String(r.user_id) === userId)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as unknown as NotificationRow[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const store = await getStore();
  const row = await store.get("notifications", id);
  if (!row) return;
  const now = nowIso();
  await store.put("notifications", { ...row, read_at: now, updated_at: now });
}
export async function markAllNotificationsRead(userId: string): Promise<void> {
  for (const n of await listNotifications(userId)) if (!n.read_at) await markNotificationRead(n.id);
}

/** Per-item overrides stored in reminder_rules (trigger_key='before'). */
export async function getItemTriggerMinutes(itemId: string): Promise<number[] | null> {
  const store = await getStore();
  const rules = (await store.list("reminder_rules")).filter(
    (r) => String(r.item_id) === itemId && String(r.trigger_key) === "before" && !r.deleted_at,
  );
  if (!rules.length) return null;
  return rules.map((r) => Number(r.minutes_before ?? 0)).sort((a, b) => b - a);
}
export async function setItemTriggerMinutes(itemId: string, minutes: number[] | null): Promise<void> {
  const store = await getStore();
  for (const r of await store.list("reminder_rules")) {
    if (String(r.item_id) === itemId && String(r.trigger_key) === "before") {
      await store.put("reminder_rules", { ...r, deleted_at: nowIso(), updated_at: nowIso() });
    }
  }
  if (minutes) {
    const now = nowIso();
    for (const m of minutes) {
      await store.put("reminder_rules", {
        id: uuid(), user_id: "sunshine", item_id: itemId, trigger_key: "before",
        minutes_before: m, channels_json: JSON.stringify(["email", "inbox"]), enabled: 1,
        created_at: now, updated_at: now, deleted_at: null,
      });
    }
  }
}

/**
 * Generate inbox notifications for reminders due in the last 10 minutes
 * (deduped), plus the daily summary once at the chosen time.
 * Returns how many were created. Recipient: the local user ("sunshine"
 * default; the other user's copies are created by sync/Apps Script).
 */
function lisbonHHMM(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h}:${m}`;
}

export async function runReminders(now = new Date(), userId = "sunshine"): Promise<number> {
  const prefs = await getReminderPrefs();
  if (inQuietHours(now, prefs.quiet)) return 0;
  const store = await getStore();
  const items = await listItems();
  // Catch-up window: since the last successful run (10 min floor, 24h cap) — F-14.
  const lastRunIso = await getPreference<string>("reminder_last_run").catch(() => null);
  const sinceMs = lastRunIso ? now.getTime() - new Date(lastRunIso).getTime() : 10 * 60000;
  const windowMs = Math.min(24 * 3600000, Math.max(10 * 60000, Number.isFinite(sinceMs) ? sinceMs : 10 * 60000));
  // Batch-load per-item rules once (F-14: was one query per item).
  const rulesByItem = new Map<string, number[]>();
  for (const r of await store.list("reminder_rules")) {
    if (String(r.trigger_key) !== "before" || r.deleted_at || Number(r.enabled ?? 1) !== 1) continue;
    const arr = rulesByItem.get(String(r.item_id)) ?? [];
    arr.push(Number(r.minutes_before ?? 0));
    rulesByItem.set(String(r.item_id), arr);
  }
  const existing = new Set<string>();
  for (const r of await store.list("notifications")) {
    try {
      const p = JSON.parse(String(r.payload_json)) as Row;
      if (typeof p.dedupKey === "string") existing.add(p.dedupKey);
    } catch { /* ignore */ }
  }
  let created = 0;
  const mk = async (kind: string, itemId: string | null, payload: Row) => {
    const key = String(payload.dedupKey ?? "");
    if (key && existing.has(key)) return;
    if (key) existing.add(key);
    const ts = nowIso();
    await store.put("notifications", {
      id: uuid(), user_id: userId, item_id: itemId, kind,
      payload_json: JSON.stringify(payload), read_at: null, created_at: ts, updated_at: ts,
    });
    created++;
  };

  for (const item of items) {
    const triggers = rulesByItem.get(item.id) ?? prefs.triggers;
    for (const due of computeDue([item], now, triggers, userId, windowMs)) {
      await mk("reminder", item.id, {
        title: due.maskedTitle, minutesBefore: due.minutesBefore,
        at: due.item.due_at ?? due.item.start_at, dedupKey: due.dedupKey,
      });
    }
  }

  if (prefs.dailySummary) {
    const hhmm = lisbonHHMM(now); // daily summary follows the Europe/Lisbon clock (F-20)
    if (hhmm === prefs.dailySummary) {
      const todayKey = dateKey(now);
      const todays = items.filter((i) => {
        const base = i.due_at ?? i.start_at;
        return base && dateKey(new Date(base)) === todayKey && visibilityOf(i, userId) !== "private";
      });
      await mk("daily_summary", null, {
        title: "Today", itemIds: todays.map((i) => i.id), dedupKey: `daily:${userId}:${todayKey}`,
      });
    }
  }
  await setPreference("reminder_last_run", now.toISOString()).catch(() => {});
  return created;
}
