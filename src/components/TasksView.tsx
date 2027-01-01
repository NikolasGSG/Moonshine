import { useCallback, useEffect, useMemo, useState } from "react";
import { listItems, updateItem, trashItem, restoreItem, listRecurrences, type ItemRow } from "../lib/items";
import { listStages } from "../lib/org";
import { listDependencies, addDependency, removeDependency, blockedBy, type Dependency } from "../lib/deps";
import { listTemplates, createTemplateFromItem, applyTemplate, deleteTemplate, type TemplateRow } from "../lib/templates";
import type { Stage } from "../lib/db";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");
const fmtDate = (lang: Lang, iso: string | null) => (iso ? new Date(iso).toLocaleString(lang === "pt" ? "pt-PT" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

export default function TasksView({ t, lang, onEdit, onAddSubtask, refreshKey }: {
  t: T; lang: Lang; onEdit: (id: string) => void; onAddSubtask: (parentId: string) => void; refreshKey: number;
}) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [recurring, setRecurring] = useState<Set<string>>(new Set());
  const [deps, setDeps] = useState<Dependency[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [depItem, setDepItem] = useState(""); const [depOn, setDepOn] = useState("");
  const [tplItem, setTplItem] = useState(""); const [tplName, setTplName] = useState("");
  const [view, setView] = useState<"list" | "kanban" | "timeline">("list");
  const [dragId, setDragId] = useState("");
  const [undoItem, setUndoItem] = useState<{ id: string; title: string } | null>(null);
  useEffect(() => {
    if (!undoItem) return;
    const id = setTimeout(() => setUndoItem(null), 12000);
    return () => clearTimeout(id);
  }, [undoItem]);
  const doTrash = (i: ItemRow) => {
    setUndoItem({ id: i.id, title: i.title });
    trashItem(i.id).then(reload).catch(() => setUndoItem(null));
  };

  const reload = useCallback(async () => {
    const [all, taskStages, recs] = await Promise.all([
      listItems(),
      listStages(null),
      listRecurrences(),
    ]);
    setItems(all);
    setStages(taskStages);
    setRecurring(new Set(recs.map((r) => r.item_id)));
    setDeps(await listDependencies().catch(() => []));
    setTemplates(await listTemplates().catch(() => []));
  }, []);

  useEffect(() => { reload().catch(() => setItems([])); }, [reload, refreshKey]);

  const topLevel = useMemo(() => items.filter((i) => !i.parent_item_id), [items]);
  const subtasksOf = useCallback((parentId: string) => items.filter((i) => i.parent_item_id === parentId), [items]);
  const doneStageIds = useMemo(() => new Set(stages.filter((s) => s.is_done === 1).map((s) => s.id)), [stages]);
  const isDone = (i: ItemRow) => i.stage_id != null && doneStageIds.has(i.stage_id);

  const setStage = async (id: string, stageId: string | null) => {
    await updateItem(id, { stage_id: stageId });
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, stage_id: stageId } : i)));
  };
  const toggleDone = async (i: ItemRow) => {
    const done = stages.find((s) => s.is_done === 1 && (s.item_type_id == null || s.item_type_id === i.type_id));
    const first = stages.find((s) => s.item_type_id == null || s.item_type_id === i.type_id);
    await setStage(i.id, isDone(i) ? (first?.id ?? null) : (done?.id ?? null));
  };

  const row = (i: ItemRow, indent = false) => {
    const overdue = i.due_at && new Date(i.due_at) < new Date() && !isDone(i);
    return (
      <div className="ms-row" key={i.id} style={indent ? { marginLeft: 24 } : undefined}>
        <button type="button" className={"ms-check" + (isDone(i) ? " on" : "")} onClick={() => toggleDone(i).catch(() => {})} aria-label={i.title}>
          {isDone(i) ? "✓" : ""}
        </button>
        <div className="grow">
          <span className={isDone(i) ? "done-text" : ""}>
            <b>{i.title}</b>
          </span>{" "}
          <span className="ms-chip">{loc(lang, i.type_name_en, i.type_name_pt)}</span>
          {i.priority_name_en && <span className="ms-chip" style={{ background: i.priority_color ?? undefined, color: "#fff" }}>{loc(lang, i.priority_name_en, i.priority_name_pt)}</span>}
          {recurring.has(i.id) && <span className="ms-chip">↻</span>}
          {blockedBy(i.id, deps, items, doneStageIds).length > 0 && <span className="ms-chip warn">{t("tasks.blocked")}</span>}
          {i.tag_names && <span className="ms-meta">{i.tag_names}</span>}
          <div className="ms-meta">
            {i.space_name && <>{i.space_name} · </>}
            {fmtDate(lang, i.due_at ?? i.start_at)}
            {overdue && <span className="ms-chip warn">{t("today.overdue")}</span>}
          </div>
        </div>
        <select className="ms-select" style={{ width: 130 }} value={i.stage_id ?? ""} onChange={(e) => setStage(i.id, e.target.value || null).catch(() => {})}>
          <option value="">{t("common.none")}</option>
          {stages.filter((s) => s.item_type_id == null || s.item_type_id === i.type_id).map((s) => (
            <option key={s.id} value={s.id}>{loc(lang, s.name_en, s.name_pt)}</option>
          ))}
        </select>
        <button type="button" className="ms-btn ghost small" onClick={() => onAddSubtask(i.id)}>+ {t("task.subtask")}</button>
        <button type="button" className="ms-btn ghost small" onClick={() => onEdit(i.id)}>{t("common.edit")}</button>
        <button type="button" className="ms-btn ghost small" onClick={() => doTrash(i)}>{t("common.delete")}</button>
      </div>
    );
  };

  const kanbanStages = stages.filter((s) => topLevel.some((i) => i.type_id === s.item_type_id || s.item_type_id == null));

  return (
    <div>
      <div className="ms-seg" style={{ marginBottom: 14 }}>
        <button type="button" className={view === "list" ? "active" : ""} onClick={() => setView("list")}>{t("tasks.list")}</button>
        <button type="button" className={view === "kanban" ? "active" : ""} onClick={() => setView("kanban")}>{t("tasks.kanban")}</button>
        <button type="button" className={view === "timeline" ? "active" : ""} onClick={() => setView("timeline")}>{t("tasks.timeline")}</button>
      </div>
      {undoItem && (
        <div className="ms-card" style={{ marginBottom: 12 }}>
          <div className="ms-row">
            <div className="grow"><b>{undoItem.title}</b> <span className="ms-meta">{t("undo.text")}</span></div>
            <button type="button" className="ms-btn small" onClick={() => restoreItem(undoItem.id).then(() => { setUndoItem(null); reload(); }).catch(() => {})}>{t("common.undo")}</button>
          </div>
        </div>
      )}
      {view === "list" && (
        <div className="ms-card">
          {topLevel.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {topLevel.map((i) => (
            <div key={i.id}>
              {row(i)}
              {subtasksOf(i.id).map((s) => row(s, true))}
            </div>
          ))}
        </div>
      )}
      {view === "kanban" && (
        <div className="ms-kanban">
          {kanbanStages.map((s) => (
            <div className="col" key={s.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); if (dragId) setStage(dragId, s.id).catch(() => {}); }}>
              <b>{loc(lang, s.name_en, s.name_pt)}</b>
              {topLevel.filter((i) => i.stage_id === s.id).map((i) => (
                <div className="kcard" key={i.id} draggable onDragStart={() => setDragId(i.id)} onClick={() => onEdit(i.id)} style={{ cursor: "pointer" }}>
                  <b>{i.title}</b>
                  <div className="ms-meta">{fmtDate(lang, i.due_at ?? i.start_at)}{i.priority_name_en ? " · " + loc(lang, i.priority_name_en, i.priority_name_pt) : ""}</div>
                </div>
              ))}
            </div>
          ))}
          <div className="col">
            <b>{t("common.none")}</b>
            {topLevel.filter((i) => !i.stage_id).map((i) => (
              <div className="kcard" key={i.id} draggable onDragStart={() => setDragId(i.id)} onClick={() => onEdit(i.id)} style={{ cursor: "pointer" }}><b>{i.title}</b></div>
            ))}
          </div>
        </div>
      )}
      {view === "timeline" && (
        <div className="ms-card">
          {topLevel.filter((i) => i.start_at || i.due_at).length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {topLevel
            .filter((i) => i.start_at || i.due_at)
            .sort((a, b) => String(a.start_at ?? a.due_at).localeCompare(String(b.start_at ?? b.due_at)))
            .map((i) => (
              <div className="ms-row" key={i.id}>
                <span className="ms-time" style={{ minWidth: 120 }}>{fmtDate(lang, i.start_at ?? i.due_at)}</span>
                <div className="grow"><b>{i.title}</b> <span className="ms-meta">{i.end_at ? "→ " + fmtDate(lang, i.end_at) : ""}</span></div>
                <button type="button" className="ms-btn ghost small" onClick={() => onEdit(i.id)}>{t("common.edit")}</button>
              </div>
            ))}
        </div>
      )}
      <div className="ms-card" style={{ marginTop: 14 }}>
        <h3>{t("tasks.deps")}</h3>
        {deps.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {deps.map((d) => {
          const a = items.find((i) => i.id === d.item_id);
          const b = items.find((i) => i.id === d.depends_on_id);
          const blocked = blockedBy(d.item_id, deps, items, doneStageIds).length > 0;
          return (
            <div className="ms-row" key={d.id}>
              <div className="grow"><b>{a?.title ?? "…"}</b> <span className="ms-meta">← {b?.title ?? "…"}</span></div>
              <span className={"ms-chip" + (blocked ? " warn" : " ok")}>{blocked ? t("tasks.blocked") : t("common.ready")}</span>
              <button type="button" className="ms-btn ghost small" onClick={() => removeDependency(d.id).then(reload).catch(() => {})}>{t("common.delete")}</button>
            </div>
          );
        })}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <select className="ms-select" style={{ maxWidth: 220 }} value={depItem} onChange={(e) => setDepItem(e.target.value)}>
            <option value="">{t("field.title")}</option>
            {topLevel.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
          <span className="ms-meta">←</span>
          <select className="ms-select" style={{ maxWidth: 220 }} value={depOn} onChange={(e) => setDepOn(e.target.value)}>
            <option value="">{t("common.none")}</option>
            {topLevel.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
          <button type="button" className="ms-btn small" disabled={!depItem || !depOn || depItem === depOn}
            onClick={() => addDependency(depItem, depOn).then(reload).catch(() => {})}>{t("common.add")}</button>
        </div>
      </div>
      <div className="ms-card" style={{ marginTop: 14 }}>
        <h3>{t("templates.title")}</h3>
        {templates.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {templates.map((tpl) => (
          <div className="ms-row" key={tpl.id}>
            <div className="grow"><b>{tpl.name}</b> <span className="ms-chip">{tpl.kind}</span></div>
            <button type="button" className="ms-btn ghost small" onClick={() => applyTemplate(tpl.id).then(reload).catch(() => {})}>{t("templates.apply")}</button>
            <button type="button" className="ms-btn ghost small" onClick={() => deleteTemplate(tpl.id).then(reload).catch(() => {})}>{t("common.delete")}</button>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <select className="ms-select" style={{ maxWidth: 220 }} value={tplItem} onChange={(e) => setTplItem(e.target.value)}>
            <option value="">{t("field.title")}</option>
            {topLevel.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
          <input className="ms-input" style={{ maxWidth: 200 }} placeholder={t("templates.namePh")} value={tplName} onChange={(e) => setTplName(e.target.value)} />
          <button type="button" className="ms-btn small" disabled={!tplItem || !tplName.trim()}
            onClick={() => createTemplateFromItem(tplItem, tplName.trim()).then(() => { setTplName(""); return reload(); }).catch(() => {})}>{t("templates.save")}</button>
        </div>
      </div>
    </div>
  );
}
