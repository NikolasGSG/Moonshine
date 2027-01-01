import { useCallback, useEffect, useState } from "react";
import type { Space, Priority, ItemType } from "../lib/db";
import {
  listSpaces, createSpace, updateSpace, deleteSpace,
  listFolders, createFolder, updateFolder, deleteFolder,
  listTags, createTag, updateTag, deleteTag,
  listPriorities, createPriority, updatePriority, deletePriority,
  listItemTypes, createItemType, updateItemType, deleteItemType,
  listCustomFields, createCustomField, updateCustomField, deleteCustomField,
  listStages, createStage, updateStage, deleteStage,
  slugify, type Folder, type Tag, type CustomField,
} from "../lib/org";
import type { Stage } from "../lib/db";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");

function useLoader<T>(loader: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[]>([]);
  const reload = useCallback(async () => { setRows(await loader()); }, [loader]);
  useEffect(() => { reload().catch(() => setRows([])); }, [reload]);
  return { rows, reload };
}

function Row({ label, color, onEdit, onDelete, t, canDelete = true }: { label: string; color?: string; onEdit: () => void; onDelete?: () => void; t: T; canDelete?: boolean }) {
  return (
    <div className="ms-row">
      {color && <span style={{ width: 14, height: 14, borderRadius: 4, background: color, display: "inline-block", flex: "0 0 14px" }} />}
      <div className="grow">{label}</div>
      <button type="button" className="ms-btn ghost small" onClick={onEdit}>{t("common.edit")}</button>
      {onDelete && canDelete && <button type="button" className="ms-btn ghost small" onClick={onDelete}>{t("common.delete")}</button>}
    </div>
  );
}

const KINDS = ["text", "number", "date", "boolean", "select", "money", "grade"];

export default function OrgSettings({ t, lang }: { t: T; lang: Lang }) {
  const [msg, setMsg] = useState("");
  const fail = (e: unknown) => {
    const m = e instanceof Error ? e.message : String(e);
    setMsg(m === "tag_exists" ? t("msg.tagExists") : m === "type_exists" ? t("msg.typeExists") : m === "builtin_type" ? t("msg.builtinType") : m);
  };
  const done = () => setMsg(t("org.saved"));

  /* Spaces */
  const spaces = useLoader<Space>(listSpaces);
  const [spName, setSpName] = useState(""); const [spColor, setSpColor] = useState("#6d28d9"); const [spId, setSpId] = useState<string | null>(null);
  const saveSpace = async () => { try { if (spId) await updateSpace(spId, spName, spColor); else await createSpace(spName, spColor); setSpId(null); setSpName(""); await spaces.reload(); done(); } catch (e) { fail(e); } };

  /* Folders */
  const folders = useLoader<Folder>(listFolders);
  const [foName, setFoName] = useState(""); const [foColor, setFoColor] = useState("#8b5cf6"); const [foId, setFoId] = useState<string | null>(null);
  const [foSpace, setFoSpace] = useState(""); const [foParent, setFoParent] = useState("");
  const saveFolder = async () => { try { if (foId) await updateFolder(foId, foName, foColor); else await createFolder(foName, foColor, foSpace || null, foParent || null); setFoId(null); setFoName(""); await folders.reload(); done(); } catch (e) { fail(e); } };

  /* Tags */
  const tags = useLoader<Tag>(listTags);
  const [taName, setTaName] = useState(""); const [taColor, setTaColor] = useState("#8b5cf6"); const [taId, setTaId] = useState<string | null>(null);
  const saveTag = async () => { try { if (taId) await updateTag(taId, taName, taColor); else await createTag(taName, taColor); setTaId(null); setTaName(""); await tags.reload(); done(); } catch (e) { fail(e); } };

  /* Priorities */
  const priorities = useLoader<Priority>(listPriorities);
  const [prEn, setPrEn] = useState(""); const [prPt, setPrPt] = useState(""); const [prColor, setPrColor] = useState("#b45309"); const [prId, setPrId] = useState<string | null>(null); const [prRank, setPrRank] = useState(9);
  const savePriority = async () => { try { if (prId) await updatePriority(prId, prEn, prPt, prColor, prRank); else await createPriority(prEn, prPt, prColor); setPrId(null); setPrEn(""); setPrPt(""); await priorities.reload(); done(); } catch (e) { fail(e); } };

  /* Types */
  const types = useLoader<ItemType>(listItemTypes);
  const [tyKey, setTyKey] = useState(""); const [tyEn, setTyEn] = useState(""); const [tyPt, setTyPt] = useState(""); const [tyColor, setTyColor] = useState("#6d28d9"); const [tyId, setTyId] = useState<string | null>(null);
  const saveType = async () => { try { if (tyId) await updateItemType(tyId, tyEn, tyPt, tyColor); else await createItemType(tyKey || slugify(tyEn), tyEn, tyPt, tyColor); setTyId(null); setTyKey(""); setTyEn(""); setTyPt(""); await types.reload(); done(); } catch (e) { fail(e); } };

  /* Custom fields */
  const [fieldType, setFieldType] = useState("");
  const fieldsLoader = useCallback(() => listCustomFields(fieldType || null), [fieldType]);
  const fields = useLoader<CustomField>(fieldsLoader);
  const [fiEn, setFiEn] = useState(""); const [fiPt, setFiPt] = useState(""); const [fiKind, setFiKind] = useState("text"); const [fiOptions, setFiOptions] = useState(""); const [fiId, setFiId] = useState<string | null>(null);
  const saveField = async () => { try { if (fiId) await updateCustomField(fiId, fiEn, fiPt); else await createCustomField(fieldType || null, fiEn, fiPt, fiKind, fiOptions.split(",").map((s) => s.trim()).filter(Boolean)); setFiId(null); setFiEn(""); setFiPt(""); setFiOptions(""); await fields.reload(); done(); } catch (e) { fail(e); } };

  /* Stages */
  const [stageType, setStageType] = useState("");
  const stagesLoader = useCallback(() => listStages(stageType || null), [stageType]);
  const stages = useLoader<Stage>(stagesLoader);
  const [stEn, setStEn] = useState(""); const [stPt, setStPt] = useState(""); const [stColor, setStColor] = useState("#8b5cf6"); const [stDone, setStDone] = useState(false); const [stId, setStId] = useState<string | null>(null);
  const saveStage = async () => { try { if (stId) await updateStage(stId, stEn, stPt); else await createStage(stageType || null, stEn, stPt, stColor, stDone); setStId(null); setStEn(""); setStPt(""); await stages.reload(); done(); } catch (e) { fail(e); } };

  const typeOptions = (value: string, onChange: (v: string) => void) => (
    <select className="ms-select" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t("common.global")}</option>
      {types.rows.map((ty) => <option key={ty.id} value={ty.id}>{loc(lang, ty.name_en, ty.name_pt)}</option>)}
    </select>
  );

  return (
    <div className="ms-card" style={{ gridColumn: "1 / -1" }}>
      <h3>{t("org.title")}</h3>
      {msg && <p className="ms-meta">{msg}</p>}
      <div className="ms-formgrid">
        <div>
          <h4>{t("field.space")}</h4>
          {spaces.rows.map((s) => <Row key={s.id} label={s.name} color={s.color} t={t} onEdit={() => { setSpId(s.id); setSpName(s.name); setSpColor(s.color); }} onDelete={() => deleteSpace(s.id).then(spaces.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.name")}</label><input className="ms-input" value={spName} onChange={(e) => setSpName(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.color")}</label><input type="color" value={spColor} onChange={(e) => setSpColor(e.target.value)} /></div>
          <button type="button" className="ms-btn small" disabled={!spName.trim()} onClick={saveSpace}>{spId ? t("common.edit") : t("common.add")}</button>
        </div>
        <div>
          <h4>{t("field.folder")}</h4>
          {folders.rows.map((f) => <Row key={f.id} label={f.name} color={f.color} t={t} onEdit={() => { setFoId(f.id); setFoName(f.name); setFoColor(f.color); }} onDelete={() => deleteFolder(f.id).then(folders.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.name")}</label><input className="ms-input" value={foName} onChange={(e) => setFoName(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.space")}</label>
            <select className="ms-select" value={foSpace} onChange={(e) => setFoSpace(e.target.value)}><option value="">{t("common.none")}</option>{spaces.rows.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="ms-field"><label>{t("common.parent")}</label>
            <select className="ms-select" value={foParent} onChange={(e) => setFoParent(e.target.value)}><option value="">{t("common.none")}</option>{folders.rows.filter((f) => f.id !== foId).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
          <div className="ms-field"><label>{t("field.color")}</label><input type="color" value={foColor} onChange={(e) => setFoColor(e.target.value)} /></div>
          <button type="button" className="ms-btn small" disabled={!foName.trim()} onClick={saveFolder}>{foId ? t("common.edit") : t("common.add")}</button>
        </div>
        <div>
          <h4>{t("field.tags")}</h4>
          {tags.rows.map((tg) => <Row key={tg.id} label={tg.name} color={tg.color} t={t} onEdit={() => { setTaId(tg.id); setTaName(tg.name); setTaColor(tg.color); }} onDelete={() => deleteTag(tg.id).then(tags.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.name")}</label><input className="ms-input" value={taName} onChange={(e) => setTaName(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.color")}</label><input type="color" value={taColor} onChange={(e) => setTaColor(e.target.value)} /></div>
          <button type="button" className="ms-btn small" disabled={!taName.trim()} onClick={saveTag}>{taId ? t("common.edit") : t("common.add")}</button>
        </div>
        <div>
          <h4>{t("field.priority")}</h4>
          {priorities.rows.map((p) => <Row key={p.id} label={loc(lang, p.name_en, p.name_pt)} color={p.color} t={t} onEdit={() => { setPrId(p.id); setPrEn(p.name_en); setPrPt(p.name_pt); setPrColor(p.color); setPrRank(p.rank); }} onDelete={() => deletePriority(p.id).then(priorities.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.nameEn")}</label><input className="ms-input" value={prEn} onChange={(e) => setPrEn(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.namePt")}</label><input className="ms-input" value={prPt} onChange={(e) => setPrPt(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.rank")}</label><input className="ms-input" type="number" value={prRank} onChange={(e) => setPrRank(Number(e.target.value))} /></div>
          <div className="ms-field"><label>{t("field.color")}</label><input type="color" value={prColor} onChange={(e) => setPrColor(e.target.value)} /></div>
          <button type="button" className="ms-btn small" disabled={!prEn.trim()} onClick={savePriority}>{prId ? t("common.edit") : t("common.add")}</button>
        </div>
        <div>
          <h4>{t("settings.types")}</h4>
          {types.rows.map((ty) => <Row key={ty.id} label={loc(lang, ty.name_en, ty.name_pt)} color={ty.color} t={t} canDelete={ty.builtin !== 1} onEdit={() => { setTyId(ty.id); setTyEn(ty.name_en); setTyPt(ty.name_pt); setTyColor(ty.color); }} onDelete={() => deleteItemType(ty.id).then(types.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.key")}</label><input className="ms-input" value={tyKey} disabled={!!tyId} onChange={(e) => setTyKey(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.nameEn")}</label><input className="ms-input" value={tyEn} onChange={(e) => setTyEn(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.namePt")}</label><input className="ms-input" value={tyPt} onChange={(e) => setTyPt(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.color")}</label><input type="color" value={tyColor} onChange={(e) => setTyColor(e.target.value)} /></div>
          <button type="button" className="ms-btn small" disabled={!tyEn.trim()} onClick={saveType}>{tyId ? t("common.edit") : t("common.add")}</button>
        </div>
        <div>
          <h4>{t("org.customFields")}</h4>
          <div className="ms-field"><label>{t("add.type")}</label>{typeOptions(fieldType, setFieldType)}</div>
          {fields.rows.map((f) => <Row key={f.id} label={`${loc(lang, f.name_en, f.name_pt)} (${f.kind})`} t={t} onEdit={() => { setFiId(f.id); setFiEn(f.name_en); setFiPt(f.name_pt); }} onDelete={() => deleteCustomField(f.id).then(fields.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.nameEn")}</label><input className="ms-input" value={fiEn} onChange={(e) => setFiEn(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.namePt")}</label><input className="ms-input" value={fiPt} onChange={(e) => setFiPt(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.kind")}</label>
            <select className="ms-select" value={fiKind} disabled={!!fiId} onChange={(e) => setFiKind(e.target.value)}>{KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select></div>
          {fiKind === "select" && !fiId && <div className="ms-field"><label>{t("field.options")}</label><input className="ms-input" value={fiOptions} onChange={(e) => setFiOptions(e.target.value)} /></div>}
          <button type="button" className="ms-btn small" disabled={!fiEn.trim()} onClick={saveField}>{fiId ? t("common.edit") : t("common.add")}</button>
        </div>
        <div>
          <h4>{t("field.stages")}</h4>
          <div className="ms-field"><label>{t("add.type")}</label>{typeOptions(stageType, setStageType)}</div>
          {stages.rows.map((s) => <Row key={s.id} label={loc(lang, s.name_en, s.name_pt) + (s.is_done ? " ✓" : "")} color={s.color} t={t} onEdit={() => { setStId(s.id); setStEn(s.name_en); setStPt(s.name_pt); }} onDelete={() => deleteStage(s.id).then(stages.reload).catch(fail)} />)}
          <div className="ms-field"><label>{t("field.nameEn")}</label><input className="ms-input" value={stEn} onChange={(e) => setStEn(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.namePt")}</label><input className="ms-input" value={stPt} onChange={(e) => setStPt(e.target.value)} /></div>
          <div className="ms-field"><label>{t("field.color")}</label><input type="color" value={stColor} onChange={(e) => setStColor(e.target.value)} /></div>
          <label style={{ display: "block", marginBottom: 8 }}><input type="checkbox" checked={stDone} disabled={!!stId} onChange={(e) => setStDone(e.target.checked)} /> {t("field.doneStage")}</label>
          <button type="button" className="ms-btn small" disabled={!stEn.trim()} onClick={saveStage}>{stId ? t("common.edit") : t("common.add")}</button>
        </div>
      </div>
    </div>
  );
}
