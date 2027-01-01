import { getStore, getPreference, withSuspendedHistory } from "./db";
import { TABLES, type Row } from "./store";
import { visibilityOf, canSee } from "./privacy";

/* Backup & export (feature 38): a JSON snapshot of every table.
   Weekly automatic export to the desktop is wired in the testing phase
   (needs the Tauri fs/dialog plugins); manual export/import works now.
   Import safety (AUDIT F-04): validate everything first, snapshot the
   current database to localStorage, then restore — rolling back from the
   snapshot if anything fails mid-import. */

export interface BackupFile {
  app: "moonshine";
  version: 1;
  exported_at: string;
  tables: Record<string, Row[]>;
}

const BACKUP_TABLES = Object.keys(TABLES);
const SAFETY_KEY = "moonshine_preimport_safety_backup";

export async function exportBackup(): Promise<BackupFile> {
  const store = await getStore();
  const me = (await getPreference<string>("local_user").catch(() => null)) ?? "sunshine";
  const tables: Record<string, Row[]> = {};
  for (const t of BACKUP_TABLES) {
    let rows = await store.list(t);
    if (t === "items") {
      // Privacy: never export another person's private items, and mask busy ones.
      rows = rows
        .filter((r) => canSee(r as never, me))
        .map((r) => (visibilityOf(r as never, me) === "busy" ? { ...r, title: "Busy", notes: "" } : r));
    }
    tables[t] = rows;
  }
  return { app: "moonshine", version: 1, exported_at: new Date().toISOString(), tables };
}

export function downloadBackup(backup: BackupFile): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `moonshine-backup-${backup.exported_at.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function keyFieldOf(table: string): string[] {
  const cfg = TABLES[table];
  return cfg?.keyFields ?? [cfg?.keyField ?? "id"];
}

function validateBackup(data: unknown): BackupFile {
  const b = data as BackupFile;
  if (!b || b.app !== "moonshine" || b.version !== 1 || typeof b.tables !== "object" || b.tables === null) {
    throw new Error("invalid_backup");
  }
  for (const table of BACKUP_TABLES) {
    const rows = b.tables[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new Error("invalid_backup");
    const keyFields = keyFieldOf(table);
    for (const row of rows) {
      if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("invalid_backup");
      for (const f of keyFields) {
        const v = (row as Row)[f];
        if (v === undefined || v === null || v === "") throw new Error("invalid_backup");
      }
    }
  }
  return b;
}

async function restoreTables(tables: Record<string, Row[]>): Promise<number> {
  return withSuspendedHistory(async () => {
    const store = await getStore();
    let restored = 0;
    for (const table of BACKUP_TABLES) {
      const rows = Array.isArray(tables[table]) ? tables[table] : [];
      await store.clear(table);
      for (const row of rows) {
        await store.put(table, row);
        restored++;
      }
    }
    return restored;
  });
}

export async function importBackup(data: unknown): Promise<number> {
  const backup = validateBackup(data); // validate EVERYTHING before touching data
  // Safety snapshot of the current database (best effort, localStorage).
  let safety: string | null = null;
  try {
    safety = JSON.stringify(await exportBackup());
    localStorage.setItem(SAFETY_KEY, safety);
  } catch { /* snapshot is best-effort; validation above already passed */ }
  try {
    return await restoreTables(backup.tables);
  } catch (err) {
    // Roll back from the safety snapshot so a failed import cannot wipe data.
    try {
      const raw = localStorage.getItem(SAFETY_KEY);
      if (raw) await restoreTables((JSON.parse(raw) as BackupFile).tables);
    } catch { /* keep original error */ }
    throw err;
  }
}
