/* Storage abstraction (M2): one repository API over SQLite (Tauri desktop,
   via @tauri-apps/plugin-sql) and IndexedDB (phone PWA / browser).
   Tables mirror docs/data-model.md. Rows are plain objects; filters/sorts
   happen in the repositories (data volumes are tiny: two users). */

export type Row = Record<string, unknown>;

export interface Store {
  list(table: string): Promise<Row[]>;
  get(table: string, id: string): Promise<Row | undefined>;
  put(table: string, row: Row): Promise<void>;
  remove(table: string, key: string | string[]): Promise<void>;
  clear(table: string): Promise<void>;
}

/** keyField for single-key tables; keyFields for composite junctions. */
export const TABLES: Record<string, { keyField?: string; keyFields?: string[] }> = {
  app_meta: { keyField: "key" },
  preferences: { keyField: "key" },
  spaces: { keyField: "id" },
  folders: { keyField: "id" },
  tags: { keyField: "id" },
  priorities: { keyField: "id" },
  item_types: { keyField: "id" },
  custom_fields: { keyField: "id" },
  stages: { keyField: "id" },
  items: { keyField: "id" },
  item_tags: { keyFields: ["item_id", "tag_id"] },
  item_field_values: { keyField: "id" },
  recurrence_rules: { keyField: "id" },
  recurrence_exceptions: { keyField: "id" },
  change_history: { keyField: "id" },
  // M3–M8 tables (created in SQLite migration v2 / IDB v2):
  project_details: { keyField: "item_id" },
  clients: { keyField: "id" },
  project_blockers: { keyField: "id" },
  project_ideas: { keyField: "id" },
  project_decisions: { keyField: "id" },
  project_journal: { keyField: "id" },
  time_entries: { keyField: "id" },
  money_entries: { keyField: "id" },
  expense_splits: { keyField: "id" },
  grade_results: { keyField: "id" },
  attendance_records: { keyField: "id" },
  habit_logs: { keyField: "id" },
  routine_logs: { keyField: "id" },
  checklist_items: { keyField: "id" },
  item_dependencies: { keyField: "id" },
  templates: { keyField: "id" },
  attachments: { keyField: "id" },
  invites: { keyField: "id" },
  help_requests: { keyField: "id" },
  trip_details: { keyField: "item_id" },
  planning_sessions: { keyField: "id" },
  notifications: { keyField: "id" },
  reminder_rules: { keyField: "id" },
  reminder_deliveries: { keyField: "id" },
  devices: { keyField: "id" },
};

function keyOf(table: string, row: Row): string | string[] {
  const cfg = TABLES[table];
  if (cfg?.keyFields) return cfg.keyFields.map((f) => String(row[f]));
  const field = cfg?.keyField ?? "id";
  return String(row[field]);
}

/* ---------------- SQLite (Tauri) ---------------- */

type SqlDb = {
  execute: (query: string, params?: unknown[]) => Promise<unknown>;
  select: <T>(query: string, params?: unknown[]) => Promise<T>;
};

export class SqliteStore implements Store {
  private db: SqlDb;
  constructor(db: SqlDb) { this.db = db; }
  async list(table: string): Promise<Row[]> {
    return this.db.select<Row[]>(`SELECT * FROM ${table}`);
  }
  async get(table: string, id: string): Promise<Row | undefined> {
    const field = TABLES[table]?.keyField ?? "id";
    const rows = await this.db.select<Row[]>(`SELECT * FROM ${table} WHERE ${field} = $1`, [id]);
    return rows[0];
  }
  async put(table: string, row: Row): Promise<void> {
    const cfg = TABLES[table];
    const cols = Object.keys(row).filter((c) => row[c] !== undefined);
    const keyCols = cfg?.keyFields ?? [cfg?.keyField ?? "id"];
    const updates = cols.filter((c) => !keyCols.includes(c));
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
    const conflict = keyCols.join(", ");
    const updateSql = updates.length ? ` DO UPDATE SET ${updates.map((c) => `${c} = excluded.${c}`).join(", ")}` : " DO NOTHING";
    await this.db.execute(
      `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT(${conflict})${updateSql}`,
      cols.map((c) => row[c]),
    );
  }
  async remove(table: string, key: string | string[]): Promise<void> {
    const cfg = TABLES[table];
    if (cfg?.keyFields) {
      const keys = Array.isArray(key) ? key : [key];
      await this.db.execute(
        `DELETE FROM ${table} WHERE ${cfg.keyFields.map((f, i) => `${f} = $${i + 1}`).join(" AND ")}`,
        keys,
      );
    } else {
      await this.db.execute(`DELETE FROM ${table} WHERE ${cfg?.keyField ?? "id"} = $1`, [Array.isArray(key) ? key[0] : key]);
    }
  }
  async clear(table: string): Promise<void> {
    await this.db.execute(`DELETE FROM ${table}`);
  }
}

/* ---------------- IndexedDB (PWA / browser) ---------------- */

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function idbTx(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export class IdbStore implements Store {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private name: string;
  private version: number;
  constructor(name = "moonshine", version = 2) { this.name = name; this.version = version; }
  private open(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(this.name, this.version);
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const [table, cfg] of Object.entries(TABLES)) {
            if (db.objectStoreNames.contains(table)) continue;
            if (cfg.keyFields) db.createObjectStore(table, { keyPath: cfg.keyFields });
            else db.createObjectStore(table, { keyPath: cfg.keyField ?? "id" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbPromise;
  }
  private async tx(table: string, mode: IDBTransactionMode) {
    const db = await this.open();
    return db.transaction(table, mode).objectStore(table);
  }
  async list(table: string): Promise<Row[]> {
    const store = await this.tx(table, "readonly");
    return (await idbRequest(store.getAll())) as Row[];
  }
  async get(table: string, id: string): Promise<Row | undefined> {
    const store = await this.tx(table, "readonly");
    return (await idbRequest(store.get(id))) as Row | undefined;
  }
  async put(table: string, row: Row): Promise<void> {
    const store = await this.tx(table, "readwrite");
    store.put(row, keyOf(table, row) as never);
    await idbTx(store.transaction);
  }
  async remove(table: string, key: string | string[]): Promise<void> {
    const store = await this.tx(table, "readwrite");
    store.delete(key as never);
    await idbTx(store.transaction);
  }
  async clear(table: string): Promise<void> {
    const store = await this.tx(table, "readwrite");
    store.clear();
    await idbTx(store.transaction);
  }
}

/* ---------------- In-memory (tests / no-IDB fallback) ---------------- */

export class MemoryStore implements Store {
  private data = new Map<string, Row[]>();
  private rows(table: string) {
    if (!this.data.has(table)) this.data.set(table, []);
    return this.data.get(table)!;
  }
  async list(table: string): Promise<Row[]> { return [...this.rows(table)]; }
  async get(table: string, id: string): Promise<Row | undefined> {
    return this.rows(table).find((r) => String(keyOf(table, r)) === id || JSON.stringify(keyOf(table, r)) === id);
  }
  async put(table: string, row: Row): Promise<void> {
    const k = JSON.stringify(keyOf(table, row));
    const rows = this.rows(table);
    const idx = rows.findIndex((r) => JSON.stringify(keyOf(table, r)) === k);
    if (idx >= 0) rows[idx] = { ...row }; else rows.push({ ...row });
  }
  async remove(table: string, key: string | string[]): Promise<void> {
    const k = JSON.stringify(key);
    this.data.set(table, this.rows(table).filter((r) => JSON.stringify(keyOf(table, r)) !== k && String(keyOf(table, r)) !== String(key)));
  }
  async clear(table: string): Promise<void> { this.data.set(table, []); }
}

/* ---------------- History-logging wrapper (field-level sync, AUDIT F-05) ----------------
   Records per-field changes into change_history on every put (except while
   suspended, and except meta/history tables). Sync uses these timestamps
   to merge conflicting rows field-by-field instead of whole-row wins. */

function oid(): string {
  const c = globalThis.crypto;
  if (c && "randomUUID" in c) return c.randomUUID();
  const b = new Uint8Array(16); globalThis.crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const NO_HISTORY = new Set(["change_history", "preferences", "app_meta", "item_tags"]);

export class HistoryStore implements Store {
  private suspendDepth = 0;
  private deviceIdCache: string | null = null;
  private inner: Store;
  constructor(inner: Store) { this.inner = inner; }
  suspend(): void { this.suspendDepth++; }
  resume(): void { this.suspendDepth = Math.max(0, this.suspendDepth - 1); }
  private async viewerAndDevice(): Promise<{ user: string; device: string }> {
    let user = "sunshine";
    try {
      const row = await this.inner.get("preferences", "local_user");
      const v = row ? (JSON.parse(String(row.value_json)) as string) : null;
      if (v === "sunshine" || v === "moonshine") user = v;
    } catch { /* default sunshine */ }
    if (!this.deviceIdCache) {
      try {
        const drow = await this.inner.get("preferences", "device_id");
        const dv = drow ? (JSON.parse(String(drow.value_json)) as string) : null;
        this.deviceIdCache = dv && typeof dv === "string" ? dv : oid();
        if (!dv) await this.inner.put("preferences", { key: "device_id", value_json: JSON.stringify(this.deviceIdCache), updated_at: new Date().toISOString() });
      } catch { this.deviceIdCache = oid(); }
    }
    return { user, device: this.deviceIdCache };
  }
  list(table: string): Promise<Row[]> { return this.inner.list(table); }
  get(table: string, id: string): Promise<Row | undefined> { return this.inner.get(table, id); }
  remove(table: string, key: string | string[]): Promise<void> { return this.inner.remove(table, key); }
  clear(table: string): Promise<void> { return this.inner.clear(table); }
  async put(table: string, row: Row): Promise<void> {
    const cfg = TABLES[table];
    const keyField = cfg?.keyField;
    if (this.suspendDepth > 0 || !keyField || NO_HISTORY.has(table)) {
      await this.inner.put(table, row);
      return;
    }
    const id = String(row[keyField]);
    const existing = await this.inner.get(table, id).catch(() => undefined);
    await this.inner.put(table, row);
    if (!id || id === "undefined") return;
    const { user, device } = await this.viewerAndDevice();
    const now = new Date().toISOString();
    const fields = new Set([...Object.keys(row), ...(existing ? Object.keys(existing) : [])]);
    for (const field of fields) {
      if (field === "updated_at" || field === "created_at" || field === keyField) continue;
      const oldV = existing ? existing[field] : undefined;
      const newV = row[field];
      if (JSON.stringify(oldV ?? null) === JSON.stringify(newV ?? null)) continue;
      await this.inner.put("change_history", {
        id: oid(), entity_table: table, entity_id: id, field,
        old_json: oldV === undefined ? null : JSON.stringify(oldV),
        new_json: newV === undefined ? null : JSON.stringify(newV),
        changed_by: user, changed_at: now, device_id: device, change_id: oid(),
      }).catch(() => {});
    }
  }
}
