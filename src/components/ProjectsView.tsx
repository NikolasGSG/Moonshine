import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listProjects, createProject, getProjectDetails, updateProjectDetails,
  listMilestones, createMilestone, listClients, createClient,
  listBlockers, addBlocker, resolveBlocker,
  listSimpleLog, addSimpleLog, deleteLogRow,
  addTimeEntry, totalTimeMinutes, addMoneyEntry, projectMoneyTotals,
  listMeetingNotes, createMeetingNote, tasksFromMeetingNote,
  listProjectStages, createProjectStage,
  type ProjectDetails, type Client, type Blocker, type ProjectStage,
} from "../lib/projects";
import { listItems, updateItem, type ItemRow } from "../lib/items";
import { listStages } from "../lib/org";
import { computeHealth } from "../lib/projectHealth";
import { createTemplateFromItem } from "../lib/templates";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");
const eur = (cents: number) => `€${(cents / 100).toFixed(2)}`;

export default function ProjectsView({ t, lang, refreshKey }: { t: T; lang: Lang; refreshKey: number }) {
  const [projects, setProjects] = useState<{ item: ItemRow; details: ProjectDetails }[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [details, setDetails] = useState<ProjectDetails | null>(null);
  const [milestones, setMilestones] = useState<ItemRow[]>([]);
  const [blockers, setBlockers] = useState<Blocker[]>([]);
  const [ideas, setIdeas] = useState<{ id: string; text: string }[]>([]);
  const [decisions, setDecisions] = useState<{ id: string; decision: string; reason: string }[]>([]);
  const [journal, setJournal] = useState<{ id: string; text: string; entry_date: string; is_review: number }[]>([]);
  const [meetings, setMeetings] = useState<ItemRow[]>([]);
  const [projectTasks, setProjectTasks] = useState<ItemRow[]>([]);
  const [doneStageIds, setDoneStageIds] = useState<Set<string>>(new Set());
  const [projStages, setProjStages] = useState<ProjectStage[]>([]);
  const [timeTotal, setTimeTotal] = useState(0);
  const [money, setMoney] = useState({ costs: 0, income: 0 });
  const [msg, setMsg] = useState("");

  const [npTitle, setNpTitle] = useState(""); const [npClient, setNpClient] = useState(""); const [npGoal, setNpGoal] = useState(""); const [npHours, setNpHours] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [msTitle, setMsTitle] = useState(""); const [msDue, setMsDue] = useState("");
  const [blkText, setBlkText] = useState(""); const [blkKind, setBlkKind] = useState<"blocker" | "waiting">("blocker"); const [blkWaiting, setBlkWaiting] = useState("");
  const [ideaText, setIdeaText] = useState("");
  const [decText, setDecText] = useState(""); const [decReason, setDecReason] = useState("");
  const [journalText, setJournalText] = useState("");
  const [timeMins, setTimeMins] = useState(""); const [timeNote, setTimeNote] = useState("");
  const [moneyAmount, setMoneyAmount] = useState(""); const [moneyKind, setMoneyKind] = useState<"project_cost" | "income">("project_cost"); const [moneyNote, setMoneyNote] = useState("");
  const [meetTitle, setMeetTitle] = useState(""); const [meetBody, setMeetBody] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [stageEn, setStageEn] = useState(""); const [stagePt, setStagePt] = useState(""); const [stageDone, setStageDone] = useState(false);
  const [brief, setBrief] = useState({ goal: "", scope: "", definition_of_done: "", where_left_off: "", time_budget_minutes: "" });

  const loadSelected = useCallback(async (id: string) => {
    if (!id) { setDetails(null); return; }
    const [d, ms, bl, idl, decl, jour, meets, all, stages, pstages, mins, mny] = await Promise.all([
      getProjectDetails(id), listMilestones(id), listBlockers(id),
      listSimpleLog("project_ideas", id), listSimpleLog("project_decisions", id), listSimpleLog("project_journal", id),
      listMeetingNotes(id), listItems(), listStages(null), listProjectStages(id),
      totalTimeMinutes(id), projectMoneyTotals(id),
    ]);
    setDetails(d); setMilestones(ms); setBlockers(bl);
    setIdeas(idl as unknown as { id: string; text: string }[]);
    setDecisions(decl as unknown as { id: string; decision: string; reason: string }[]);
    setJournal(jour as unknown as { id: string; text: string; entry_date: string; is_review: number }[]);
    setMeetings(meets);
    setProjectTasks(all.filter((i) => i.project_id === id && i.type_key === "task"));
    const done = new Set(stages.filter((s) => s.is_done === 1).map((s) => s.id));
    pstages.filter((s) => s.is_done === 1).forEach((s) => done.add(s.id));
    setDoneStageIds(done);
    setProjStages(pstages);
    setTimeTotal(mins); setMoney(mny);
    if (d) setBrief({
      goal: d.goal, scope: d.scope, definition_of_done: d.definition_of_done,
      where_left_off: d.where_left_off, time_budget_minutes: d.time_budget_minutes == null ? "" : String(d.time_budget_minutes),
    });
  }, []);

  const reload = useCallback(async () => {
    const [ps, cs] = await Promise.all([listProjects(), listClients()]);
    setProjects(ps); setClients(cs);
    const target = selectedId && ps.some((p) => p.item.id === selectedId) ? selectedId : (ps[0]?.item.id ?? "");
    if (target !== selectedId) setSelectedId(target);
    await loadSelected(target);
  }, [selectedId, loadSelected]);

  useEffect(() => { reload().catch(() => {}); }, [reload, refreshKey]);
  useEffect(() => { if (selectedId) loadSelected(selectedId).catch(() => {}); }, [selectedId, loadSelected]);

  const selected = projects.find((p) => p.item.id === selectedId);
  const health = useMemo(() => (details && selected ? computeHealth({
    milestones, doneStageIds,
    unresolvedBlockers: blockers.filter((b) => b.kind === "blocker" && b.resolved !== 1).length,
    waitingOn: blockers.filter((b) => b.kind === "waiting" && b.resolved !== 1).length,
    hasNextStep: !!details.next_step_item_id,
    projectUpdatedAt: selected.item.updated_at,
  }) : null), [details, selected, milestones, blockers, doneStageIds]);

  const reasonLabel = (r: string) => {
    const [code, rest] = r.split(/:(.*)/s);
    const map: Record<string, string> = {
      overdue: t("projects.reasonOverdue"), blockers: t("projects.reasonBlockers"),
      waiting: t("projects.reasonWaiting"), no_next_step: t("projects.reasonNoNext"), stalled: t("projects.reasonStalled"),
    };
    return (map[code] ?? code) + (rest ? ` (${rest})` : "");
  };
  const healthLabel = health ? (details?.health_override || health.health) : "on_track";
  const doneNow = () => { setMsg(t("org.saved")); reload().catch(() => {}); };

  return (
    <div>
      {msg && <p className="ms-meta">{msg}</p>}
      <div className="ms-grid2">
        <div className="ms-card">
          <h3>{t("nav.projects")}</h3>
          {projects.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {projects.map((p) => (
            <div className="ms-row" key={p.item.id} style={{ cursor: "pointer", fontWeight: p.item.id === selectedId ? 800 : 400 }} onClick={() => setSelectedId(p.item.id)}>
              <div className="grow"><b>{p.item.title}</b> <span className="ms-meta">{p.item.updated_at.slice(0, 10)}</span></div>
              {p.details.focus_mode === 1 && <span className="ms-chip deep">{t("projects.focus")}</span>}
            </div>
          ))}
          <h4>{t("projects.new")}</h4>
          <div className="ms-field"><label>{t("field.title")}</label><input className="ms-input" value={npTitle} onChange={(e) => setNpTitle(e.target.value)} /></div>
          <div className="ms-field"><label>{t("projects.client")}</label>
            <select className="ms-select" value={npClient} onChange={(e) => setNpClient(e.target.value)}>
              <option value="">{t("common.none")}</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div className="ms-field"><label>{t("projects.goal")}</label><input className="ms-input" value={npGoal} onChange={(e) => setNpGoal(e.target.value)} /></div>
          <div className="ms-field"><label>{t("projects.timeBudget")}</label><input className="ms-input" type="number" min={0} value={npHours} onChange={(e) => setNpHours(e.target.value)} placeholder="h" /></div>
          <button type="button" className="ms-btn small" disabled={!npTitle.trim()}
            onClick={() => createProject({ title: npTitle.trim(), clientId: npClient || null, goal: npGoal, timeBudgetMinutes: npHours ? Math.round(Number(npHours) * 60) : null }).then((id) => { setNpTitle(""); setNpGoal(""); setSelectedId(id); doneNow(); }).catch(() => {})}>
            {t("common.add")}
          </button>
          <h4>{t("projects.clients")}</h4>
          {clients.map((c) => <div className="ms-row" key={c.id}><div className="grow">{c.name}</div></div>)}
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input className="ms-input" placeholder={t("projects.newClient")} value={newClientName} onChange={(e) => setNewClientName(e.target.value)} />
            <button type="button" className="ms-btn small ghost" disabled={!newClientName.trim()}
              onClick={() => createClient(newClientName.trim()).then(() => { setNewClientName(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
          </div>
        </div>

        <div className="ms-card">
          {!selected || !details ? <p className="ms-meta">{t("projects.pickOne")}</p> : (
            <>
              <h3>{selected.item.title}</h3>
              {health && (
                <p>
                  <span className={"ms-chip" + (healthLabel === "on_track" ? " ok" : " warn")}>
                    {t("projects.health")}: {t("projects." + healthLabel)}
                  </span>{" "}
                  <span className="ms-meta">{health.reasons.map(reasonLabel).join(" · ") || t("projects.reasonOk")}</span>
                </p>
              )}
              <div className="bar" style={{ margin: "8px 0" }}><div style={{ width: `${Math.round((health?.progressRatio ?? 0) * 100)}%` }} /></div>
              <p className="ms-meta">{health?.doneCount ?? 0}/{health?.totalCount ?? 0} · {t("projects.timeBudget")}: {Math.round(timeTotal / 60)}h / {details.time_budget_minutes == null ? "—" : `${Math.round(details.time_budget_minutes / 60)}h`} · {eur(money.costs)} / {eur(money.income)}</p>

              <h4>{t("projects.brief")}</h4>
              <div className="ms-field"><label>{t("projects.goal")}</label><input className="ms-input" value={brief.goal} onChange={(e) => setBrief({ ...brief, goal: e.target.value })} /></div>
              <div className="ms-field"><label>{t("projects.scope")}</label><input className="ms-input" value={brief.scope} onChange={(e) => setBrief({ ...brief, scope: e.target.value })} /></div>
              <div className="ms-field"><label>{t("projects.dod")}</label><input className="ms-input" value={brief.definition_of_done} onChange={(e) => setBrief({ ...brief, definition_of_done: e.target.value })} /></div>
              <div className="ms-field"><label>{t("projects.whereLeftOff")}</label><input className="ms-input" value={brief.where_left_off} onChange={(e) => setBrief({ ...brief, where_left_off: e.target.value })} /></div>
              <div className="ms-field"><label>{t("projects.nextStep")}</label>
                <select className="ms-select" value={details.next_step_item_id ?? ""} onChange={(e) => updateProjectDetails(selectedId, { next_step_item_id: e.target.value || null }).then(doneNow).catch(() => {})}>
                  <option value="">{t("common.none")}</option>
                  {[...milestones, ...projectTasks].map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
                </select></div>
              <label style={{ display: "block", marginBottom: 10 }}>
                <input type="checkbox" checked={details.focus_mode === 1}
                  onChange={(e) => updateProjectDetails(selectedId, { focus_mode: e.target.checked ? 1 : 0 }).then(doneNow).catch(() => {})} /> {t("projects.focus")}
              </label>
              <button type="button" className="ms-btn small ghost" onClick={() => updateProjectDetails(selectedId, {
                goal: brief.goal, scope: brief.scope, definition_of_done: brief.definition_of_done,
                where_left_off: brief.where_left_off,
                time_budget_minutes: brief.time_budget_minutes === "" ? null : Number(brief.time_budget_minutes),
              }).then(doneNow).catch(() => {})}>{t("common.edit")}</button>

              <h4>{t("projects.milestones")}</h4>
              {milestones.map((m) => (
                <div className="ms-row" key={m.id}>
                  <div className="grow"><b>{m.title}</b> <span className="ms-meta">{m.due_at?.slice(0, 10) ?? ""}</span></div>
                  <button type="button" className="ms-btn ghost small"
                    onClick={() => {
                      const doneStage = projStages.find((s) => s.is_done === 1);
                      updateItem(m.id, { stage_id: doneStage?.id ?? null }).then(doneNow).catch(() => {});
                    }}>{t("proj.complete")}</button>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input className="ms-input" style={{ maxWidth: 220 }} placeholder={t("field.title")} value={msTitle} onChange={(e) => setMsTitle(e.target.value)} />
                <input className="ms-input" style={{ maxWidth: 180 }} type="date" value={msDue} onChange={(e) => setMsDue(e.target.value)} />
                <button type="button" className="ms-btn small" disabled={!msTitle.trim()}
                  onClick={() => createMilestone(selectedId, msTitle.trim(), msDue || null).then(() => { setMsTitle(""); setMsDue(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
              </div>

              <h4>{t("projects.tracking")}</h4>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input className="ms-input" style={{ maxWidth: 110 }} type="number" min={0} placeholder="min" value={timeMins} onChange={(e) => setTimeMins(e.target.value)} />
                <input className="ms-input" style={{ maxWidth: 200 }} placeholder={t("field.notes")} value={timeNote} onChange={(e) => setTimeNote(e.target.value)} />
                <button type="button" className="ms-btn small" disabled={!timeMins}
                  onClick={() => addTimeEntry(selectedId, Number(timeMins), timeNote).then(() => { setTimeMins(""); setTimeNote(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <select className="ms-select" style={{ maxWidth: 170 }} value={moneyKind} onChange={(e) => setMoneyKind(e.target.value as "project_cost" | "income")}>
                  <option value="project_cost">{t("projects.cost")}</option><option value="income">{t("projects.income")}</option>
                </select>
                <input className="ms-input" style={{ maxWidth: 120 }} type="number" min={0} step="0.01" placeholder="€" value={moneyAmount} onChange={(e) => setMoneyAmount(e.target.value)} />
                <input className="ms-input" style={{ maxWidth: 180 }} placeholder={t("field.notes")} value={moneyNote} onChange={(e) => setMoneyNote(e.target.value)} />
                <button type="button" className="ms-btn small" disabled={!moneyAmount}
                  onClick={() => addMoneyEntry(selectedId, moneyKind, Math.round(Number(moneyAmount) * 100), moneyNote).then(() => { setMoneyAmount(""); setMoneyNote(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
              </div>
            </>
          )}
        </div>
      </div>

      {selected && details && (
        <div className="ms-grid2" style={{ marginTop: 14 }}>
          <div className="ms-card">
            <h3>{t("projects.blockers")}</h3>
            {blockers.map((b) => (
              <div className="ms-row" key={b.id}>
                <div className="grow"><b>{b.text}</b> <span className="ms-meta">{b.kind === "waiting" ? `${t("projects.waiting")}: ${b.waiting_on}` : ""}</span></div>
                {b.resolved !== 1 && <button type="button" className="ms-btn ghost small" onClick={() => resolveBlocker(b.id, true).then(doneNow).catch(() => {})}>✓</button>}
              </div>
            ))}
            <input className="ms-input" placeholder={t("field.title")} value={blkText} onChange={(e) => setBlkText(e.target.value)} style={{ marginBottom: 8 }} />
            <div style={{ display: "flex", gap: 8 }}>
              <select className="ms-select" style={{ maxWidth: 160 }} value={blkKind} onChange={(e) => setBlkKind(e.target.value as "blocker" | "waiting")}>
                <option value="blocker">{t("projects.blockerKind")}</option><option value="waiting">{t("projects.waiting")}</option>
              </select>
              {blkKind === "waiting" && <input className="ms-input" placeholder={t("projects.waitingOn")} value={blkWaiting} onChange={(e) => setBlkWaiting(e.target.value)} />}
              <button type="button" className="ms-btn small" disabled={!blkText.trim()}
                onClick={() => addBlocker(selectedId, blkText.trim(), blkKind, blkWaiting).then(() => { setBlkText(""); setBlkWaiting(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
            </div>
            <h4>{t("projects.ideas")}</h4>
            {ideas.map((i) => <div className="ms-row" key={i.id}><div className="grow">{i.text}</div><button type="button" className="ms-btn ghost small" onClick={() => deleteLogRow("project_ideas", i.id).then(doneNow).catch(() => {})}>{t("common.delete")}</button></div>)}
            <div style={{ display: "flex", gap: 8 }}><input className="ms-input" value={ideaText} onChange={(e) => setIdeaText(e.target.value)} />
              <button type="button" className="ms-btn small" disabled={!ideaText.trim()} onClick={() => addSimpleLog("project_ideas", selectedId, { text: ideaText.trim() }).then(() => { setIdeaText(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button></div>
          </div>

          <div className="ms-card">
            <h3>{t("projects.decisions")}</h3>
            {decisions.map((d) => <div className="ms-row" key={d.id}><div className="grow"><b>{d.decision}</b> <span className="ms-meta">{d.reason}</span></div></div>)}
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <input className="ms-input" placeholder={t("field.title")} value={decText} onChange={(e) => setDecText(e.target.value)} />
              <input className="ms-input" placeholder={t("projects.reason")} value={decReason} onChange={(e) => setDecReason(e.target.value)} />
              <button type="button" className="ms-btn small" disabled={!decText.trim()} onClick={() => addSimpleLog("project_decisions", selectedId, { decision: decText.trim(), reason: decReason }).then(() => { setDecText(""); setDecReason(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
            </div>
            <h4>{t("projects.journal")}</h4>
            {journal.map((j) => <div className="ms-row" key={j.id}><div className="grow"><b>{j.entry_date}</b> · {j.text} {j.is_review === 1 && <span className="ms-chip">review</span>}</div></div>)}
            <div style={{ display: "flex", gap: 8 }}>
              <input className="ms-input" value={journalText} onChange={(e) => setJournalText(e.target.value)} />
              <button type="button" className="ms-btn small" disabled={!journalText.trim()} onClick={() => addSimpleLog("project_journal", selectedId, { entry_date: new Date().toISOString().slice(0, 10), text: journalText.trim(), is_review: 0 }).then(() => { setJournalText(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
            </div>
            <h4>{t("projects.review")}</h4>
            <textarea className="ms-textarea" rows={3} value={reviewText} onChange={(e) => setReviewText(e.target.value)} />
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <button type="button" className="ms-btn small ghost" disabled={!reviewText.trim()}
                onClick={() => addSimpleLog("project_journal", selectedId, { entry_date: new Date().toISOString().slice(0, 10), text: reviewText.trim(), is_review: 1 }).then(() => { setReviewText(""); doneNow(); }).catch(() => {})}>{t("projects.saveReview")}</button>
              <button type="button" className="ms-btn small ghost"
                onClick={() => createTemplateFromItem(selectedId, `${selected.item.title} — ${t("projects.review")}`, "project").then(doneNow).catch(() => {})}>{t("projects.saveTemplate")}</button>
            </div>
          </div>

          <div className="ms-card">
            <h3>{t("projects.meetings")}</h3>
            {meetings.map((m) => (
              <div className="ms-row" key={m.id}>
                <div className="grow"><b>{m.title}</b><div className="ms-meta" style={{ whiteSpace: "pre-wrap" }}>{m.notes}</div></div>
                <button type="button" className="ms-btn ghost small" onClick={() => tasksFromMeetingNote(m.id).then(doneNow).catch(() => {})}>{t("projects.toTasks")}</button>
              </div>
            ))}
            <input className="ms-input" placeholder={t("field.title")} value={meetTitle} onChange={(e) => setMeetTitle(e.target.value)} style={{ marginBottom: 8 }} />
            <textarea className="ms-textarea" rows={3} placeholder={t("projects.meetingLines")} value={meetBody} onChange={(e) => setMeetBody(e.target.value)} />
            <button type="button" className="ms-btn small" style={{ marginTop: 8 }} disabled={!meetTitle.trim()}
              onClick={() => createMeetingNote(selectedId, meetTitle.trim(), meetBody).then(() => { setMeetTitle(""); setMeetBody(""); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
          </div>

          <div className="ms-card">
            <h3>{t("projects.stages")}</h3>
            {projStages.map((s) => <div className="ms-row" key={s.id}><div className="grow">{loc(lang, s.name_en, s.name_pt)} {s.is_done === 1 && <span className="ms-chip ok">✓</span>}</div></div>)}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input className="ms-input" style={{ maxWidth: 150 }} placeholder={t("field.nameEn")} value={stageEn} onChange={(e) => setStageEn(e.target.value)} />
              <input className="ms-input" style={{ maxWidth: 150 }} placeholder={t("field.namePt")} value={stagePt} onChange={(e) => setStagePt(e.target.value)} />
              <label><input type="checkbox" checked={stageDone} onChange={(e) => setStageDone(e.target.checked)} /> {t("field.doneStage")}</label>
              <button type="button" className="ms-btn small" disabled={!stageEn.trim()}
                onClick={() => createProjectStage(selectedId, stageEn.trim(), stagePt, "#8b5cf6", stageDone).then(() => { setStageEn(""); setStagePt(""); setStageDone(false); doneNow(); }).catch(() => {})}>{t("common.add")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
