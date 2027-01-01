import { useCallback, useEffect, useMemo, useState } from "react";
import { listItems, type ItemRow } from "../lib/items";
import { listGrades, setGrade, deleteGrade, markAttendance, attendanceSummary, createStudyPlan, listStudySessions, type AttendanceStatus } from "../lib/school";
import { weightedAverage, whatDoINeed } from "../lib/grades";
import { getPreference, setPreference } from "../lib/db";
import { listFolders } from "../lib/org";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");

export default function SchoolView({ t, lang, onEdit, refreshKey }: { t: T; lang: Lang; onEdit: (id: string) => void; refreshKey: number }) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [grades, setGrades] = useState<{ item_id: string; score: number; weight_percent: number }[]>([]);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [passMark, setPassMark] = useState<number>(10);
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [weightInputs, setWeightInputs] = useState<Record<string, string>>({});
  const [attItem, setAttItem] = useState(""); const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<AttendanceStatus>("present");
  const [attSummary, setAttSummary] = useState<Record<string, number> | null>(null);
  const [planExam, setPlanExam] = useState(""); const [planCount, setPlanCount] = useState(4); const [planMins, setPlanMins] = useState(45);
  const [sessions, setSessions] = useState<ItemRow[]>([]);
  const [msg, setMsg] = useState("");

  const reload = useCallback(async () => {
    const [all, gs, fs, pm, ss] = await Promise.all([
      listItems(), listGrades(), listFolders(),
      getPreference<number>("pass_mark").catch(() => null), listStudySessions(),
    ]);
    setItems(all); setGrades(gs); setFolders(fs); setSessions(ss);
    if (typeof pm === "number") setPassMark(pm);
    const si: Record<string, string> = {}; const wi: Record<string, string> = {};
    for (const g of gs) { si[g.item_id] = String(g.score); wi[g.item_id] = String(g.weight_percent); }
    setScoreInputs(si); setWeightInputs(wi);
  }, []);

  useEffect(() => { reload().catch(() => setItems([])); }, [reload, refreshKey]);

  const graded = useMemo(() => items.filter((i) => ["assignment", "exam"].includes(i.type_key ?? "")), [items]);
  const gradeByItem = useMemo(() => new Map(grades.map((g) => [g.item_id, g])), [grades]);
  const gradeInputs = useMemo(() => grades.map((g) => ({ score: g.score, weightPercent: g.weight_percent })), [grades]);
  const avg = useMemo(() => weightedAverage(gradeInputs), [gradeInputs]);
  const need = useMemo(() => whatDoINeed(gradeInputs, passMark), [gradeInputs, passMark]);

  const byFolder = useMemo(() => {
    const groups = new Map<string, { score: number; weightPercent: number }[]>();
    for (const g of grades) {
      const item = items.find((i) => i.id === g.item_id);
      const key = (item?.folder_id && folders.find((f) => f.id === item.folder_id)?.name) || item?.space_name || "—";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ score: g.score, weightPercent: g.weight_percent });
    }
    return [...groups.entries()];
  }, [grades, items, folders]);

  const notes = useMemo(() => items.filter((i) => i.type_key === "note"), [items]);
  const notesByFolder = useMemo(() => {
    const groups = new Map<string, ItemRow[]>();
    for (const n of notes) {
      const key = (n.folder_id && folders.find((f) => f.id === n.folder_id)?.name) || n.space_name || "—";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(n);
    }
    return [...groups.entries()];
  }, [notes, folders]);

  const daysUntil = (iso: string | null) => {
    if (!iso) return null;
    const d = new Date(iso); const now = new Date();
    return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  };

  return (
    <div>
      {msg && <p className="ms-meta">{msg}</p>}
      <div className="ms-grid2">
        <div className="ms-card">
          <h3>{t("school.exams")}</h3>
          {graded.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {graded.map((i) => {
            const days = daysUntil(i.due_at ?? i.start_at);
            const g = gradeByItem.get(i.id);
            return (
              <div className="ms-row" key={i.id}>
                <div className="grow" style={{ cursor: "pointer" }} onClick={() => onEdit(i.id)}>
                  <b>{i.title}</b> <span className="ms-meta">{loc(lang, i.type_name_en, i.type_name_pt)} · {i.due_at?.slice(0, 10) ?? ""}</span>
                  {g && <span className="ms-chip deep">{g.score}/20</span>}
                </div>
                {days != null && days >= 0 && <span className={"ms-chip" + (days <= 3 ? " warn" : "")}>{days}d</span>}
                <input className="ms-input" style={{ width: 72 }} type="number" min={0} max={20} step="0.1" placeholder={t("school.score")}
                  value={scoreInputs[i.id] ?? ""} onChange={(e) => setScoreInputs({ ...scoreInputs, [i.id]: e.target.value })} />
                <input className="ms-input" style={{ width: 72 }} type="number" min={0} max={100} step="any" placeholder="%"
                  value={weightInputs[i.id] ?? ""} onChange={(e) => setWeightInputs({ ...weightInputs, [i.id]: e.target.value })} />
                <button type="button" className="ms-btn ghost small"
                  onClick={() => setGrade(i.id, Number(scoreInputs[i.id]), Number(weightInputs[i.id] || 100)).then(() => { setMsg(t("org.saved")); reload().catch(() => {}); }).catch(() => setMsg(t("school.gradeRange")))}>{t("common.edit")}</button>
                {g && <button type="button" className="ms-btn ghost small" onClick={() => deleteGrade(i.id).then(() => reload()).catch(() => {})}>{t("common.delete")}</button>}
              </div>
            );
          })}
        </div>

        <div className="ms-card">
          <h3>{t("school.grades")}</h3>
          <p className="ms-meta">{t("school.avg")}: <b>{avg == null ? "—" : avg.toFixed(2)}</b> · {t("settings.passmark")}: {passMark}</p>
          {byFolder.map(([name, gs]) => (
            <div className="ms-row" key={name}><div className="grow">{name}</div><b>{weightedAverage(gs)?.toFixed(2) ?? "—"}</b></div>
          ))}
          <p className="ms-meta">{t("school.needAssumption")}</p>
          <p className="ms-meta">{t("school.need")}: {need.neededAverageOnRemaining == null
            ? t("school." + need.verdict)
            : `${need.neededAverageOnRemaining.toFixed(1)}/20 (${t("school.verdict." + need.verdict)})`}</p>
          <div className="ms-field"><label>{t("settings.passmark")}</label>
            <input className="ms-input" type="number" min={0} max={20} step="any" value={passMark}
              onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v <= 20) { setPassMark(v); setPreference("pass_mark", v).catch(() => {}); } }} /></div>
          <h4>{t("school.attendance")}</h4>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select className="ms-select" style={{ maxWidth: 210 }} value={attItem} onChange={(e) => setAttItem(e.target.value)}>
              <option value="">{t("field.title")}</option>
              {items.filter((i) => !i.parent_item_id).map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
            </select>
            <input className="ms-input" style={{ maxWidth: 150 }} type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
            <select className="ms-select" style={{ maxWidth: 140 }} value={attStatus} onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}>
              <option value="present">{t("att.present")}</option><option value="absent">{t("att.absent")}</option>
              <option value="late">{t("att.late")}</option><option value="excused">{t("att.excused")}</option>
            </select>
            <button type="button" className="ms-btn small" disabled={!attItem}
              onClick={() => markAttendance(attItem, attDate, attStatus).then(() => attendanceSummary(attItem)).then(setAttSummary).catch(() => {})}>{t("common.add")}</button>
          </div>
          {attSummary && <p className="ms-meta">{t("att.present")}: {attSummary.present} · {t("att.absent")}: {attSummary.absent} · {t("att.late")}: {attSummary.late} · {t("att.excused")}: {attSummary.excused}</p>}
        </div>

        <div className="ms-card">
          <h3>{t("school.study")}</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select className="ms-select" style={{ maxWidth: 220 }} value={planExam} onChange={(e) => setPlanExam(e.target.value)}>
              <option value="">{t("school.exams")}</option>
              {graded.filter((i) => i.due_at).map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
            </select>
            <input className="ms-input" style={{ maxWidth: 90 }} type="number" min={1} max={30} value={planCount} onChange={(e) => setPlanCount(Number(e.target.value))} />
            <input className="ms-input" style={{ maxWidth: 110 }} type="number" min={5} step={5} value={planMins} onChange={(e) => setPlanMins(Number(e.target.value))} placeholder="min" />
            <button type="button" className="ms-btn small" disabled={!planExam}
              onClick={() => createStudyPlan(planExam, planCount, planMins).then(() => { setMsg(t("org.saved")); reload().catch(() => {}); }).catch(() => setMsg(t("school.planFailed")))}>{t("school.plan")}</button>
          </div>
          {sessions.filter((s) => !s.parent_item_id || true).slice(0, 8).map((s) => (
            <div className="ms-row" key={s.id}><div className="grow" style={{ cursor: "pointer" }} onClick={() => onEdit(s.id)}>{s.title}</div><span className="ms-meta">{s.start_at?.slice(0, 10)} · {s.estimate_minutes ?? ""}m</span></div>
          ))}
        </div>

        <div className="ms-card">
          <h3>{t("school.notes")}</h3>
          {notesByFolder.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {notesByFolder.map(([fold, list]) => (
            <div key={fold}>
              <h4>{fold}</h4>
              {list.map((n) => <div className="ms-row" key={n.id} style={{ cursor: "pointer" }} onClick={() => onEdit(n.id)}><div className="grow"><b>{n.title}</b></div><span className="ms-meta">{n.updated_at.slice(0, 10)}</span></div>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
