import { useEffect, useState } from "react";
import type { ItemType, Priority, Space, Stage } from "../lib/db";
import { listItemTypes, listSpaces, listFolders, listTags, listPriorities, listStages, listCustomFields, type Folder, type Tag, type CustomField } from "../lib/org";
import { createItem, updateItem, getItem, getItemTagIds, getFieldValues, setItemTags, setFieldValues, setRecurrence, getRecurrence, type FieldValueInput } from "../lib/items";
import { listAttachments, addAttachment, deleteAttachment, attachmentUrl, type AttachmentRow } from "../lib/attachments";
import { rowToRule } from "../lib/items";
import type { RecurrenceRule, Freq } from "../lib/recurrence";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");
const toLocalInput = (iso: string | null | undefined) => (iso ? iso.slice(0, 16) : "");
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

export default function AddItem({ t, lang, editingId, presetParentId, presetStart, onSaved, onCancelEdit }: {
  t: T; lang: Lang; editingId?: string | null; presetParentId?: string | null; presetStart?: string | null;
  onSaved: () => void; onCancelEdit?: () => void;
}) {
  const [types, setTypes] = useState<ItemType[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [priorities, setPriorities] = useState<Priority[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [fields, setFields] = useState<CustomField[]>([]);
  const [msg, setMsg] = useState("");

  const [typeId, setTypeId] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [folderId, setFolderId] = useState("");
  const [stageId, setStageId] = useState("");
  const [priorityId, setPriorityId] = useState("");
  const [privacy, setPrivacy] = useState("full");
  const [assignee, setAssignee] = useState("sunshine");
  const [startAt, setStartAt] = useState(presetStart ? presetStart.slice(0, 16) : "");
  const [endAt, setEndAt] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [estimate, setEstimate] = useState("");
  const [travelBefore, setTravelBefore] = useState("");
  const [travelAfter, setTravelAfter] = useState("");
  const [location, setLocation] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [fieldVals, setFieldVals] = useState<Record<string, string>>({});
  const [recFreq, setRecFreq] = useState<"" | Freq>("");
  const [recInterval, setRecInterval] = useState(1);
  const [recWeekdays, setRecWeekdays] = useState<number[]>([]);
  const [recUntil, setRecUntil] = useState("");
  const [recCount, setRecCount] = useState("");

  useEffect(() => {
    (async () => {
      const [ty, sp, fo, ta, pr] = await Promise.all([listItemTypes(), listSpaces(), listFolders(), listTags(), listPriorities()]);
      setTypes(ty); setSpaces(sp); setFolders(fo); setTags(ta); setPriorities(pr);
      if (!editingId) {
        const task = ty.find((x) => x.key === "task") ?? ty[0];
        if (task) setTypeId(task.id);
      }
    })().catch(() => setMsg("db_unavailable"));
  }, [editingId]);

  useEffect(() => {
    if (!typeId) return;
    listStages(typeId).then(setStages).catch(() => setStages([]));
    listCustomFields(typeId).then(setFields).catch(() => setFields([]));
  }, [typeId]);

  useEffect(() => {
    if (!editingId) return;
    (async () => {
      const item = await getItem(editingId);
      if (!item) return;
      setTypeId(item.type_id); setTitle(item.title); setNotes(item.notes);
      setSpaceId(item.space_id ?? ""); setFolderId(item.folder_id ?? "");
      setStageId(item.stage_id ?? ""); setPriorityId(item.priority_id ?? "");
      setPrivacy(item.privacy); setAssignee(item.assignee);
      setStartAt(toLocalInput(item.start_at)); setEndAt(toLocalInput(item.end_at)); setDueAt(toLocalInput(item.due_at));
      setAllDay(item.all_day === 1); setEstimate(item.estimate_minutes == null ? "" : String(item.estimate_minutes));
      setTravelBefore(String(item.travel_before_min ?? 0)); setTravelAfter(String(item.travel_after_min ?? 0));
      setLocation(item.location);
      setSelectedTags(await getItemTagIds(item.id));
      const fv = await getFieldValues(item.id);
      const asStrings: Record<string, string> = {};
      for (const [k, v] of Object.entries(fv)) asStrings[k] = v == null ? "" : String(v);
      setFieldVals(asStrings);
      const rec = await getRecurrence(item.id);
      if (rec) {
        const rule = rowToRule(rec);
        setRecFreq(rule.freq); setRecInterval(rule.interval); setRecWeekdays(rule.weekdays);
        setRecUntil(rule.until ?? ""); setRecCount(rule.count == null ? "" : String(rule.count));
      }
    })().catch(() => setMsg("db_unavailable"));
  }, [editingId]);

  const toggleTag = (id: string) => setSelectedTags((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleWeekday = (d: number) => setRecWeekdays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort()));

  const save = async () => {
    if (!title.trim() || !typeId) return;
    const fieldValues: FieldValueInput[] = fields.map((f) => {
      const raw = fieldVals[f.id] ?? "";
      let value: string | number | boolean | null = raw;
      if (f.kind === "number" || f.kind === "money" || f.kind === "grade") value = raw === "" ? null : Number(raw);
      else if (f.kind === "boolean") value = raw === "true";
      else if (raw === "") value = null;
      return { field_id: f.id, kind: f.kind, value };
    });
    const payload = {
      type_id: typeId, title: title.trim(), notes,
      space_id: spaceId || null, folder_id: folderId || null,
      stage_id: stageId || null, priority_id: priorityId || null,
      privacy, assignee,
      start_at: fromLocalInput(startAt), end_at: fromLocalInput(endAt), due_at: fromLocalInput(dueAt),
      all_day: allDay, estimate_minutes: estimate === "" ? null : Number(estimate), location,
      travel_before_min: travelBefore === "" ? 0 : Number(travelBefore), travel_after_min: travelAfter === "" ? 0 : Number(travelAfter),
    };
    let id = editingId ?? "";
    if (editingId) {
      await updateItem(editingId, payload);
      await setItemTags(editingId, selectedTags);
      await setFieldValues(editingId, fieldValues);
    } else {
      id = await createItem({ ...payload, parent_item_id: presetParentId ?? null }, selectedTags, fieldValues);
    }
    const rule: RecurrenceRule | null = recFreq ? {
      freq: recFreq, interval: Math.max(1, recInterval),
      weekdays: recWeekdays, until: recUntil || null,
      count: recCount === "" ? null : Number(recCount),
    } : null;
    await setRecurrence(id, rule);
    setMsg(t("org.saved"));
    onSaved();
  };

  const wdKeys = ["wd.sun", "wd.mon", "wd.tue", "wd.wed", "wd.thu", "wd.fri", "wd.sat"];

  return (
    <div className="ms-card">
      {msg === "db_unavailable" && <p className="ms-meta">{t("db.unavailable")}</p>}
      <div className="ms-formgrid">
        <div className="ms-field"><label>{t("add.type")} *</label>
          <select className="ms-select" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {types.map((ty) => <option key={ty.id} value={ty.id}>{loc(lang, ty.name_en, ty.name_pt)}</option>)}
          </select></div>
        <div className="ms-field"><label>{t("field.title")} *</label>
          <input className="ms-input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="ms-field"><label>{t("field.when")}</label>
          <input className="ms-input" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} /></div>
        <div className="ms-field"><label>{t("field.when")} ({t("type.deadline")})</label>
          <input className="ms-input" type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} /></div>
        <div className="ms-field"><label>{t("field.estimate")}</label>
          <input className="ms-input" type="number" min={0} value={estimate} onChange={(e) => setEstimate(e.target.value)} placeholder={t("field.minutes")} /></div>
        <div className="ms-field"><label>{t("field.space")}</label>
          <select className="ms-select" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
            <option value="">{t("common.none")}</option>
            {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></div>
        <div className="ms-field"><label>{t("field.folder")}</label>
          <select className="ms-select" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
            <option value="">{t("common.none")}</option>
            {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select></div>
        <div className="ms-field"><label>{t("field.stage")}</label>
          <select className="ms-select" value={stageId} onChange={(e) => setStageId(e.target.value)}>
            <option value="">{t("common.none")}</option>
            {stages.map((s) => <option key={s.id} value={s.id}>{loc(lang, s.name_en, s.name_pt)}</option>)}
          </select></div>
        <div className="ms-field"><label>{t("field.priority")}</label>
          <select className="ms-select" value={priorityId} onChange={(e) => setPriorityId(e.target.value)}>
            <option value="">{t("common.none")}</option>
            {priorities.map((p) => <option key={p.id} value={p.id}>{loc(lang, p.name_en, p.name_pt)}</option>)}
          </select></div>
        <div className="ms-field"><label>{t("field.location")}</label>
          <input className="ms-input" value={location} onChange={(e) => setLocation(e.target.value)} /></div>
      </div>
      <label style={{ display: "block", marginBottom: 12 }}>
        <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> {t("field.allDay")}
      </label>
      <div className="ms-field"><label>{t("field.notes")}</label>
        <textarea className="ms-textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <div className="ms-formgrid">
        <div className="ms-field"><label>{t("field.travelBefore")}</label>
          <input className="ms-input" type="number" min={0} value={travelBefore} onChange={(e) => setTravelBefore(e.target.value)} placeholder="0" /></div>
        <div className="ms-field"><label>{t("field.travelAfter")}</label>
          <input className="ms-input" type="number" min={0} value={travelAfter} onChange={(e) => setTravelAfter(e.target.value)} placeholder="0" /></div>
      </div>
      {editingId && <AttachmentsSection t={t} itemId={editingId} />}

      <div className="ms-formgrid">
        <div className="ms-field"><label>{t("privacy.label")}</label>
          <div className="ms-seg">
            {["full", "busy", "private"].map((p) => (
              <button key={p} type="button" className={privacy === p ? "active" : ""} onClick={() => setPrivacy(p)}>{t("common." + p)}</button>
            ))}
          </div></div>
        <div className="ms-field"><label>{t("field.assignedTo")}</label>
          <div className="ms-seg">
            <button type="button" className={assignee === "sunshine" ? "active" : ""} onClick={() => setAssignee("sunshine")}>{t("who.sunshine")}</button>
            <button type="button" className={assignee === "moonshine" ? "active" : ""} onClick={() => setAssignee("moonshine")}>{t("who.moonshine")}</button>
            <button type="button" className={assignee === "both" ? "active" : ""} onClick={() => setAssignee("both")}>{t("field.both")}</button>
          </div></div>
      </div>

      {tags.length > 0 && (
        <div className="ms-field"><label>{t("field.tags")}</label>
          <div>{tags.map((tg) => (
            <button key={tg.id} type="button" onClick={() => toggleTag(tg.id)} className={"ms-chip" + (selectedTags.includes(tg.id) ? " p2" : "")} style={{ cursor: "pointer", border: "none" }}>{tg.name}</button>
          ))}</div></div>
      )}

      {fields.length > 0 && (
        <div className="ms-formgrid">
          {fields.map((f) => (
            <div className="ms-field" key={f.id}>
              <label>{loc(lang, f.name_en, f.name_pt)}{f.required === 1 ? " *" : ""}</label>
              {f.kind === "boolean" ? (
                <input type="checkbox" checked={fieldVals[f.id] === "true"} onChange={(e) => setFieldVals((v) => ({ ...v, [f.id]: e.target.checked ? "true" : "false" }))} />
              ) : f.kind === "select" ? (
                <select className="ms-select" value={fieldVals[f.id] ?? ""} onChange={(e) => setFieldVals((v) => ({ ...v, [f.id]: e.target.value }))}>
                  <option value="">{t("common.none")}</option>
                  {(JSON.parse(f.options_json || "[]") as string[]).map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.kind === "date" ? (
                <input className="ms-input" type="date" value={fieldVals[f.id] ?? ""} onChange={(e) => setFieldVals((v) => ({ ...v, [f.id]: e.target.value }))} />
              ) : f.kind === "number" || f.kind === "money" || f.kind === "grade" ? (
                <input className="ms-input" type="number" step="any" value={fieldVals[f.id] ?? ""} onChange={(e) => setFieldVals((v) => ({ ...v, [f.id]: e.target.value }))} />
              ) : (
                <input className="ms-input" value={fieldVals[f.id] ?? ""} onChange={(e) => setFieldVals((v) => ({ ...v, [f.id]: e.target.value }))} />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="ms-formgrid">
        <div className="ms-field"><label>{t("rec.freq")}</label>
          <select className="ms-select" value={recFreq} onChange={(e) => setRecFreq(e.target.value as "" | Freq)}>
            <option value="">{t("rec.none")}</option>
            <option value="daily">{t("freq.daily")}</option>
            <option value="weekly">{t("freq.weekly")}</option>
            <option value="monthly">{t("freq.monthly")}</option>
            <option value="yearly">{t("freq.yearly")}</option>
          </select></div>
        {recFreq && (
          <>
            <div className="ms-field"><label>{t("rec.interval")}</label>
              <input className="ms-input" type="number" min={1} value={recInterval} onChange={(e) => setRecInterval(Math.max(1, Number(e.target.value) || 1))} /></div>
            <div className="ms-field"><label>{t("rec.until")}</label>
              <input className="ms-input" type="date" value={recUntil} onChange={(e) => setRecUntil(e.target.value)} /></div>
            <div className="ms-field"><label>{t("rec.count")}</label>
              <input className="ms-input" type="number" min={1} value={recCount} onChange={(e) => setRecCount(e.target.value)} /></div>
          </>
        )}
      </div>
      {recFreq === "weekly" && (
        <div className="ms-field"><label>{t("rec.weekdays")}</label>
          <div>{wdKeys.map((k, d) => (
            <button key={k} type="button" onClick={() => toggleWeekday(d)} className={"ms-chip" + (recWeekdays.includes(d) ? " p2" : "")} style={{ cursor: "pointer", border: "none" }}>{t(k)}</button>
          ))}</div></div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="ms-btn" disabled={!title.trim() || !typeId} onClick={() => save().catch((e) => setMsg(String(e)))}>{t("add.save")}</button>
        {editingId && onCancelEdit && <button type="button" className="ms-btn ghost" onClick={onCancelEdit}>{t("common.cancel")}</button>}
      </div>
      {msg && msg !== "db_unavailable" && <p className="ms-meta">{msg}</p>}
    </div>
  );
}

function AttachmentsSection({ t, itemId }: { t: T; itemId: string }) {
  const [rows, setRows] = useState<AttachmentRow[]>([]);
  const [msg, setMsg] = useState("");
  const reload = () => listAttachments(itemId).then(setRows).catch(() => setRows([]));
  useEffect(() => { reload(); }, [itemId]);
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    setMsg("");
    try {
      for (const f of [...files]) await addAttachment(itemId, f);
      await reload();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setMsg(code === "file_too_large" ? t("files.tooLarge") : code === "file_too_large_local" ? t("files.tooLargeLocal") : code === "file_type_not_allowed" ? t("files.typeNotAllowed") : t("files.failed"));
    }
  };
  return (
    <div className="ms-field">
      <label>{t("files.attachments")}</label>
      {rows.map((r) => (
        <div className="ms-row" key={r.id}>
          <div className="grow"><b>{r.filename}</b> <span className="ms-meta">{Math.max(1, Math.round(r.size_bytes / 1024))} KB</span></div>
          <button type="button" className="ms-btn ghost small" onClick={() => attachmentUrl(r).then((u) => { if (u) window.open(u, "_blank"); }).catch(() => {})}>{t("files.download")}</button>
          <button type="button" className="ms-btn ghost small" onClick={() => deleteAttachment(r.id).then(reload).catch(() => {})}>{t("common.delete")}</button>
        </div>
      ))}
      <label className="ms-btn ghost small" style={{ cursor: "pointer", display: "inline-block", marginTop: 6 }}>
        {t("files.add")}
        <input type="file" multiple style={{ display: "none" }} onChange={(e) => { const f = e.target.files; e.target.value = ""; onFiles(f).catch(() => {}); }} />
      </label>
      <p className="ms-meta">{t("files.hint")}</p>
      {msg && <p className="ms-meta">{msg}</p>}
    </div>
  );
}
