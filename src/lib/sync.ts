import { createClient, type SupabaseClient, type Session } from "@supabase/supabase-js";
import { getStore, getPreference, setPreference, withSuspendedHistory, nowIso } from "./db";
import type { Row } from "./store";

/* Sync engine (M2): field-level later-wins is approximated per-row by
   updated_at for tables with timestamps; item child collections
   (tags, field values, recurrence) are replaced wholesale when their
   item is pushed/pulled. Tombstones (deleted_at) sync like updates.
   Conflict detail lives in change_history (server triggers, schema.sql).
   Offline: all local writes stay queued implicitly by updated_at and are
   pushed on the next successful syncNow(). */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) client = createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

export async function getSession(): Promise<Session | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

export async function signIn(email: string, password: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("supabase_not_configured");
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}
export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut();
}

interface SyncState { push: Record<string, string>; pull: Record<string, string>; lastSync: string | null; settingsUpdated?: string }
const EPOCH = "1970-01-01T00:00:00.000Z";

async function state(): Promise<SyncState> {
  return (await getPreference<SyncState>("sync_state").catch(() => null)) ?? { push: {}, pull: {}, lastSync: null };
}
async function saveState(s: SyncState): Promise<void> {
  await setPreference("sync_state", s);
}

const PUSH_ORDER = [
  "spaces", "folders", "tags", "priorities", "item_types", "custom_fields", "stages",
  "items", "clients", "project_details", "project_blockers", "project_ideas", "project_decisions",
  "project_journal", "time_entries", "money_entries", "expense_splits", "grade_results",
  "attendance_records", "habit_logs", "routine_logs", "checklist_items", "item_dependencies",
  "templates", "attachments", "invites", "help_requests", "trip_details", "planning_sessions",
  "notifications", "reminder_rules", "reminder_deliveries", "devices",
];

const CHILD_TABLES = ["item_tags", "item_field_values", "recurrence_rules", "recurrence_exceptions"] as const;

async function replaceChildrenRemote(sb: SupabaseClient, itemId: string): Promise<number> {
  const store = await getStore();
  let n = 0;
  for (const table of CHILD_TABLES) {
    const { error } = await sb.from(table).delete().eq("item_id", itemId);
    if (error) throw new Error(error.message);
    const rows = (await store.list(table)).filter((r) => String(r.item_id) === itemId);
    if (rows.length) {
      const { error: insErr } = await sb.from(table).upsert(rows);
      if (insErr) throw new Error(insErr.message);
      n += rows.length;
    }
  }
  return n;
}

async function replaceChildrenLocal(sb: SupabaseClient, itemId: string): Promise<void> {
  const store = await getStore();
  for (const table of CHILD_TABLES) {
    const { data, error } = await sb.from(table).select("*").eq("item_id", itemId);
    if (error) throw new Error(error.message);
    for (const r of await store.list(table)) {
      if (String(r.item_id) !== itemId) continue;
      if (table === "item_tags") await store.remove(table, [String(r.item_id), String(r.tag_id)]);
      else await store.remove(table, String(r.id ?? ""));
    }
    for (const row of (data ?? []) as Row[]) {
      if (table === "item_tags") await store.put(table, { item_id: itemId, tag_id: String(row.tag_id) });
      else await store.put(table, row);
    }
  }
}

/** Field-level merge for rows changed on both sides since last pull (F-05). */
async function mergeFields(sb: SupabaseClient, table: string, id: string, local: Row, remote: Row, since: string): Promise<Row> {
  const store = await getStore();
  const localLatest = new Map<string, string>();
  for (const h of await store.list("change_history")) {
    if (String(h.entity_table) !== table || String(h.entity_id) !== id) continue;
    const f = String(h.field); const t = String(h.changed_at);
    if (!localLatest.has(f) || t > (localLatest.get(f) ?? "")) localLatest.set(f, t);
  }
  const remoteLatest = new Map<string, string>();
  const { data } = await sb.from("change_history").select("field,changed_at")
    .eq("entity_table", table).eq("entity_id", id).gt("changed_at", since)
    .order("changed_at", { ascending: true }).limit(1000);
  for (const h of (data ?? []) as Row[]) remoteLatest.set(String(h.field), String(h.changed_at));
  const merged: Row = { ...local };
  for (const field of Object.keys(remote)) {
    if (field === "id" || field === "created_at") continue;
    const lt = localLatest.get(field) ?? "";
    const rt = remoteLatest.get(field) ?? "";
    if (rt >= lt) merged[field] = remote[field];
  }
  merged.updated_at = String(remote.updated_at ?? "") >= String(local.updated_at ?? "") ? remote.updated_at : local.updated_at;
  return merged;
}

const SETTINGS_KEYS = ["locale", "theme", "pass_mark", "dashboard_layout"] as const;

async function syncSettings(sb: SupabaseClient, session: Session, st: SyncState): Promise<number> {
  const store = await getStore();
  const { data: profile } = await sb.from("profiles").select("display_name,settings_json").eq("auth_id", session.user.id).maybeSingle();
  if (!profile?.display_name) return 0;
  let remote: Record<string, unknown> = {};
  try { remote = JSON.parse(String(profile.settings_json ?? "{}")) as Record<string, unknown>; } catch { remote = {}; }
  const remoteUpdated = typeof remote.__updated === "string" ? remote.__updated : "";
  const marker = st.settingsUpdated ?? "";
  const values: Record<string, unknown> = {};
  let localMax = "";
  for (const key of SETTINGS_KEYS) {
    const row = await store.get("preferences", key);
    if (row) {
      try { values[key] = JSON.parse(String(row.value_json)); } catch { continue; }
      localMax = String(row.updated_at ?? "") > localMax ? String(row.updated_at) : localMax;
    }
  }
  if (localMax && localMax > remoteUpdated && localMax > marker) {
    const payload = { ...values, __updated: localMax };
    const { error } = await sb.from("profiles").update({ settings_json: JSON.stringify(payload) }).eq("auth_id", session.user.id);
    if (!error) { st.settingsUpdated = localMax; return 0; }
  }
  if (remoteUpdated && remoteUpdated > marker) {
    for (const key of SETTINGS_KEYS) {
      if (key in remote) await setPreference(key, remote[key]).catch(() => {});
    }
    st.settingsUpdated = remoteUpdated;
    return 1;
  }
  return 0;
}

export interface SyncResult { pushed: number; pulled: number; lastSync: string }

export async function syncNow(): Promise<SyncResult> {
  const sb = getSupabase();
  if (!sb) throw new Error("supabase_not_configured");
  const session = await getSession();
  if (!session) throw new Error("not_signed_in");
  const store = await getStore();
  const st = await state();
  let pushed = 0;
  let pulled = 0;

  // PUSH (local -> server), in dependency order.
  for (const table of PUSH_ORDER) {
    const since = st.push[table] ?? EPOCH;
    const rows = (await store.list(table)).filter((r) => typeof r.updated_at === "string" && String(r.updated_at) > since);
    if (!rows.length) continue;
    const { error } = await sb.from(table).upsert(rows);
    if (error) throw new Error(`${table}: ${error.message}`);
    pushed += rows.length;
    if (table === "items") {
      for (const r of rows) pushed += await replaceChildrenRemote(sb, String(r.id));
    }
    st.push[table] = rows.reduce((m, r) => (String(r.updated_at) > m ? String(r.updated_at) : m), since);
  }

  // PULL (server -> local), paginated; field-level merge on genuine conflicts.
  await withSuspendedHistory(async () => {
    for (const table of PUSH_ORDER) {
      const since = st.pull[table] ?? EPOCH;
      let offset = 0;
      let maxSeen = since;
      for (;;) {
        const { data, error } = await sb.from(table).select("*").gt("updated_at", since)
          .order("updated_at", { ascending: true }).range(offset, offset + 999);
        if (error) throw new Error(`${table}: ${error.message}`);
        const rows = (data ?? []) as Row[];
        for (const remote of rows) {
          const id = String(remote.id ?? remote.item_id ?? "");
          if (!id) continue;
          const local = await store.get(table, id);
          const localUpdated = local ? String(local.updated_at ?? "") : "";
          const remoteUpdated = String(remote.updated_at ?? "");
          if (!local || remoteUpdated >= localUpdated) {
            const bothChanged = !!local && localUpdated > since && remoteUpdated > since && remoteUpdated !== localUpdated;
            const toPut = bothChanged ? await mergeFields(sb, table, id, local, remote, since) : remote;
            await store.put(table, toPut);
            pulled++;
            if (table === "items") await replaceChildrenLocal(sb, id);
          }
        }
        if (rows.length) maxSeen = rows.reduce((m, r) => (String(r.updated_at) > m ? String(r.updated_at) : m), maxSeen);
        if (rows.length < 1000) break;
        offset += 1000;
      }
      if (maxSeen > since) st.pull[table] = maxSeen;
    }

    // History (mirror for the in-app history view), paginated too.
    {
      const since = st.pull["change_history"] ?? EPOCH;
      let offset = 0;
      let maxSeen = since;
      for (;;) {
        const { data, error } = await sb.from("change_history").select("*").gt("changed_at", since)
          .order("changed_at", { ascending: true }).range(offset, offset + 999);
        if (error) throw new Error(`change_history: ${error.message}`);
        const rows = (data ?? []) as Row[];
        for (const row of rows) {
          await store.put("change_history", row);
          pulled++;
        }
        if (rows.length) maxSeen = rows.reduce((m, r) => (String(r.changed_at) > m ? String(r.changed_at) : m), maxSeen);
        if (rows.length < 1000) break;
        offset += 1000;
      }
      if (maxSeen > since) st.pull["change_history"] = maxSeen;
    }
  });

  pulled += await syncSettings(sb, session, st).catch(() => 0);

  st.lastSync = nowIso();
  await saveState(st);
  return { pushed, pulled, lastSync: st.lastSync };
}

/** Best-effort auto-sync at startup when configured + signed in. */
export async function maybeAutoSync(): Promise<SyncResult | null> {
  try {
    if (!(await getSession())) return null;
    return await syncNow();
  } catch {
    return null;
  }
}

export async function lastSyncAt(): Promise<string | null> {
  return (await state()).lastSync;
}
