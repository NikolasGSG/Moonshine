import { useCallback, useEffect, useState } from "react";
import { exportBackup, downloadBackup, importBackup } from "../lib/backup";
import { listTrashed, restoreItem, purgeItem, type ItemRow } from "../lib/items";
import { getStore } from "../lib/db";
import { supabaseConfigured, getSession, signIn, signOut, syncNow, lastSyncAt } from "../lib/sync";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");

export default function SettingsData({ t, lang, onChanged }: { t: T; lang: Lang; onChanged: () => void }) {
  const [trashed, setTrashed] = useState<ItemRow[]>([]);
  const [msg, setMsg] = useState("");
  const [syncEmail, setSyncEmail] = useState("");
  const [syncPass, setSyncPass] = useState("");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncMsg, setSyncMsg] = useState("");

  useEffect(() => {
    getSession().then((s) => setSessionEmail(s?.user?.email ?? null)).catch(() => {});
    lastSyncAt().then(setLastSync).catch(() => {});
  }, []);

  const doSignIn = async () => {
    setSyncMsg("");
    try { await signIn(syncEmail.trim(), syncPass); setSyncPass(""); setSessionEmail(syncEmail.trim()); }
    catch (e) { setSyncMsg(t("sync.failed") + " " + (e instanceof Error ? e.message : "")); }
  };
  const doSync = async () => {
    setSyncMsg("");
    try {
      const r = await syncNow();
      setLastSync(r.lastSync);
      setSyncMsg(t("sync.done").replace("{p}", String(r.pushed)).replace("{n}", String(r.pulled)));
      onChanged();
    } catch (e) { setSyncMsg(t("sync.failed") + " " + (e instanceof Error ? e.message : "")); }
  };

  const [history, setHistory] = useState<{ id: string; entity_table: string; entity_id: string; field: string; old_json: string | null; new_json: string | null; changed_by: string; changed_at: string }[]>([]);
  const [confirmPurgeId, setConfirmPurgeId] = useState("");
  const reloadTrash = useCallback(async () => {
    setTrashed(await listTrashed());
    const store = await getStore().catch(() => null);
    if (store) {
      const rows = await store.list("change_history").catch(() => []);
      rows.sort((a, b) => String(b.changed_at).localeCompare(String(a.changed_at)));
      setHistory(rows.slice(0, 50) as never[]);
    }
  }, []);
  useEffect(() => { reloadTrash().catch(() => setTrashed([])); }, [reloadTrash]);

  const doExport = async () => {
    try {
      downloadBackup(await exportBackup());
      setMsg(t("backup.exported"));
    } catch { setMsg(t("backup.failed")); }
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      const n = await importBackup(data);
      setMsg(t("backup.imported").replace("{n}", String(n)));
      await reloadTrash();
      onChanged();
    } catch { setMsg(t("backup.failed")); }
  };

  return (
    <>
      <div className="ms-card" style={{ gridColumn: "1 / -1" }}>
        <h3>{t("settings.backup")}</h3>
        <p className="ms-meta">{t("settings.weeklyAuto")}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="ms-btn small" onClick={() => doExport().catch(() => {})}>{t("settings.exportNow")}</button>
          <label className="ms-btn ghost small" style={{ cursor: "pointer" }}>
            {t("backup.import")}
            <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; doImport(f).catch(() => {}); }} />
          </label>
        </div>
        {msg && <p className="ms-meta">{msg}</p>}
      </div>
      <div className="ms-card" style={{ gridColumn: "1 / -1" }}>
        <h3>{t("sync.title")}</h3>
        {!supabaseConfigured && <p className="ms-meta">{t("sync.notConfigured")}</p>}
        {supabaseConfigured && !sessionEmail && (
          <>
            <p className="ms-meta">{t("sync.hint")}</p>
            <div className="ms-formgrid">
              <div className="ms-field"><label>{t("sync.email")}</label><input className="ms-input" type="email" autoComplete="username" value={syncEmail} onChange={(e) => setSyncEmail(e.target.value)} /></div>
              <div className="ms-field"><label>{t("sync.password")}</label><input className="ms-input" type="password" autoComplete="current-password" value={syncPass} onChange={(e) => setSyncPass(e.target.value)} /></div>
            </div>
            <button type="button" className="ms-btn small" disabled={!syncEmail.trim() || !syncPass} onClick={() => doSignIn().catch(() => {})}>{t("sync.signIn")}</button>
          </>
        )}
        {supabaseConfigured && sessionEmail && (
          <>
            <p className="ms-meta">{sessionEmail} · {t("sync.last")}: {lastSync ?? "—"}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="ms-btn small" onClick={() => doSync().catch(() => {})}>{t("sync.now")}</button>
              <button type="button" className="ms-btn ghost small" onClick={() => { signOut().then(() => setSessionEmail(null)).catch(() => {}); }}>{t("sync.signOut")}</button>
            </div>
          </>
        )}
        {syncMsg && <p className="ms-meta">{syncMsg}</p>}
      </div>
      <div className="ms-card" style={{ gridColumn: "1 / -1" }}>
        <h3>{t("trash.title")}</h3>
        {trashed.length === 0 && <p className="ms-meta">{t("trash.empty")}</p>}
        {trashed.map((i) => (
          <div className="ms-row" key={i.id}>
            <div className="grow">
              <b>{i.title}</b> <span className="ms-chip">{loc(lang, i.type_name_en, i.type_name_pt)}</span>
              <span className="ms-meta"> · {i.deleted_at?.slice(0, 10) ?? ""}</span>
            </div>
            <button type="button" className="ms-btn ghost small" onClick={() => restoreItem(i.id).then(reloadTrash).then(onChanged).catch(() => {})}>{t("trash.restore")}</button>
            {confirmPurgeId === i.id ? (
              <>
                <span className="ms-meta">{t("trash.purgeConfirm")}</span>
                <button type="button" className="ms-btn small" onClick={() => purgeItem(i.id).then(() => { setConfirmPurgeId(""); return reloadTrash(); }).then(onChanged).catch(() => {})}>{t("trash.purge")}</button>
                <button type="button" className="ms-btn ghost small" onClick={() => setConfirmPurgeId("")}>{t("common.cancel")}</button>
              </>
            ) : (
              <button type="button" className="ms-btn ghost small" onClick={() => setConfirmPurgeId(i.id)}>{t("trash.purge")}</button>
            )}
          </div>
        ))}
      </div>
      <div className="ms-card" style={{ gridColumn: "1 / -1" }}>
        <h3>{t("history.title")}</h3>
        {history.length === 0 && <p className="ms-meta">{t("history.empty")}</p>}
        {history.map((h) => (
          <div className="ms-row" key={h.id}>
            <div className="grow">
              <span className="ms-chip">{h.entity_table}.{h.field}</span>{" "}
              <span className="ms-meta">{h.old_json ?? "—"} → {h.new_json ?? "—"}</span>
            </div>
            <span className="ms-meta">{h.changed_by} · {String(h.changed_at).slice(0, 16).replace("T", " ")}</span>
          </div>
        ))}
      </div>
    </>
  );
}
