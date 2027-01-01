import Database from "@tauri-apps/plugin-sql";
import { SqliteStore, IdbStore, MemoryStore, HistoryStore, type Store, type Row } from "./store";

/* Local storage layer (M1 desktop SQLite; M2 IndexedDB on phone/browser).
   The active backend is chosen once: Tauri → SQLite, else IndexedDB
   (falling back to memory where IDB is unavailable). */

export interface Space { id: string; name: string; color: string; icon: string; sort_order: number; deleted_at: string | null }
export interface Priority { id: string; key: string; name_en: string; name_pt: string; color: string; rank: number; deleted_at: string | null }
export interface ItemType { id: string; key: string; name_en: string; name_pt: string; icon: string; color: string; builtin: number; sort_order: number; deleted_at: string | null }
export interface Stage { id: string; item_type_id: string | null; name_en: string; name_pt: string; color: string; sort_order: number; is_done: number; deleted_at: string | null }

export function uuid(): string {
  const c = globalThis.crypto;
  if (c && "randomUUID" in c) return c.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const nowIso = () => new Date().toISOString();
export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

let storePromise: Promise<Store> | null = null;

async function seedDefaults(store: Store): Promise<void> {
  const now = nowIso();
  const base = { created_at: now, updated_at: now, deleted_at: null };
  const spaces: Row[] = [
    { id: "10000000-0000-4000-8000-000000000001", name: "School", color: "#7c3aed", icon: "", sort_order: 1, ...base },
    { id: "10000000-0000-4000-8000-000000000002", name: "Work", color: "#6d28d9", icon: "", sort_order: 2, ...base },
    { id: "10000000-0000-4000-8000-000000000003", name: "Personal", color: "#9333ea", icon: "", sort_order: 3, ...base },
  ];
  for (const row of spaces) if (!(await store.get("spaces", String(row.id)))) await store.put("spaces", row);

  const priorities: Row[] = [
    { id: "20000000-0000-4000-8000-000000000001", key: "high", name_en: "High", name_pt: "Alta", color: "#b91c1c", rank: 1, ...base },
    { id: "20000000-0000-4000-8000-000000000002", key: "medium", name_en: "Medium", name_pt: "Média", color: "#b45309", rank: 2, ...base },
    { id: "20000000-0000-4000-8000-000000000003", key: "low", name_en: "Low", name_pt: "Baixa", color: "#15803d", rank: 3, ...base },
  ];
  for (const row of priorities) if (!(await store.get("priorities", String(row.id)))) await store.put("priorities", row);

  const types: [string, string, string][] = [
    ["task", "Task", "Tarefa"], ["event", "Event", "Evento"], ["assignment", "Assignment", "Trabalho"],
    ["exam", "Exam", "Exame"], ["habit", "Habit", "Hábito"], ["bill", "Bill", "Conta"],
    ["important_date", "Important date", "Data importante"], ["meeting_note", "Meeting note", "Nota de reunião"],
    ["milestone", "Milestone", "Marco"], ["trip", "Trip", "Viagem"], ["checklist", "Checklist", "Lista"],
    ["note", "Note", "Nota"], ["deadline", "Deadline", "Prazo"], ["project", "Project", "Projeto"],
    ["study_session", "Study session", "Sessão de estudo"],
  ];
  for (const [i, [key, en, pt]] of types.entries()) {
    const id = `30000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
    if (!(await store.get("item_types", id))) {
      await store.put("item_types", { id, key, name_en: en, name_pt: pt, icon: "", color: "#6d28d9", builtin: 1, sort_order: i + 1, ...base });
    }
  }
  const taskTypeId = "30000000-0000-4000-8000-000000000001";
  const stages: Row[] = [
    { id: "40000000-0000-4000-8000-000000000001", item_type_id: taskTypeId, name_en: "To do", name_pt: "A fazer", color: "#8b5cf6", sort_order: 1, is_done: 0, ...base },
    { id: "40000000-0000-4000-8000-000000000002", item_type_id: taskTypeId, name_en: "Doing", name_pt: "A decorrer", color: "#8b5cf6", sort_order: 2, is_done: 0, ...base },
    { id: "40000000-0000-4000-8000-000000000003", item_type_id: taskTypeId, name_en: "Done", name_pt: "Feito", color: "#8b5cf6", sort_order: 3, is_done: 1, ...base },
  ];
  for (const row of stages) if (!(await store.get("stages", String(row.id)))) await store.put("stages", row);
}

export function getStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = (async (): Promise<Store> => {
      let store: Store;
      if (isTauri()) {
        const db = await Database.load("sqlite:moonshine.db");
        store = new SqliteStore(db);
      } else if (typeof indexedDB !== "undefined") {
        store = new IdbStore("moonshine", 3); // bump whenever TABLES gains a table (AUDIT F-19)
        // Probe: throws if IDB is unusable (e.g. blocked).
        await store.list("items");
      } else {
        store = new MemoryStore();
      }
      store = new HistoryStore(store);
      await seedDefaults(store);
      return store;
    })();
    storePromise.catch(() => { storePromise = null; });
  }
  return storePromise;
}

/** Back-compat: resolves once the store is ready. */
export function initDb(): Promise<Store> { return getStore(); }

/** Run fn with history logging suspended (sync pull applies, backup restore). */
export async function withSuspendedHistory<T>(fn: () => Promise<T>): Promise<T> {
  const store = await getStore();
  const hs = store instanceof HistoryStore ? store : null;
  hs?.suspend();
  try { return await fn(); } finally { hs?.resume(); }
}

export async function getPreference<T>(key: string): Promise<T | null> {
  const store = await getStore();
  const row = await store.get("preferences", key);
  if (!row) return null;
  return JSON.parse(String(row.value_json)) as T;
}

export async function setPreference(key: string, value: unknown): Promise<void> {
  const store = await getStore();
  await store.put("preferences", { key, value_json: JSON.stringify(value), updated_at: nowIso() });
}
