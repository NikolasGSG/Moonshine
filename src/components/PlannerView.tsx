import { useCallback, useEffect, useMemo, useState } from "react";
import { listItems, updateItem, type ItemRow } from "../lib/items";
import { listDependencies } from "../lib/deps";
import { listPriorities, listStages } from "../lib/org";
import { getStore } from "../lib/db";
import {
  fitTasks, willWeMakeIt, paceFactor, whatIfFits, workloadByDay, shiftDependents,
  type PlanTask, type FitResult,
} from "../lib/planner";
import type { Lang } from "../i18n";

type T = (key: string) => string;

export default function PlannerView({ t, lang, refreshKey, onChanged }: { t: T; lang: Lang; refreshKey: number; onChanged: () => void }) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [depEdges, setDepEdges] = useState<{ itemId: string; dependsOnIds: string[] }[]>([]);
  const [priorities, setPriorities] = useState<Map<string, number>>(new Map());
  const [pace, setPace] = useState(1);
  const [proposal, setProposal] = useState<FitResult | null>(null);
  const [msg, setMsg] = useState("");
  const [whatMins, setWhatMins] = useState(120);
  const [whatDeadline, setWhatDeadline] = useState("");
  const [verdict, setVerdict] = useState("");

  const reload = useCallback(async () => {
    const [all, deps, pris, stages] = await Promise.all([
      listItems(), listDependencies(), listPriorities(), listStages(null),
    ]);
    setItems(all);
    setDepEdges(deps.map((d) => ({ itemId: d.item_id, dependsOnIds: [d.depends_on_id] })));
    setPriorities(new Map(pris.map((p) => [p.id, p.rank])));
    const doneIds = new Set(stages.filter((s) => s.is_done === 1).map((s) => s.id));
    setItems(all.filter((i) => !(i.stage_id && doneIds.has(i.stage_id))));
    const store = await getStore().catch(() => null);
    if (store) {
      const entries = (await store.list("time_entries").catch(() => [])).filter((r) => !r.deleted_at);
      const byItem = new Map<string, number>();
      for (const e of entries) {
        const key = String(e.item_id ?? e.project_id ?? "");
        if (key) byItem.set(key, (byItem.get(key) ?? 0) + Number(e.minutes ?? 0));
      }
      const pairs = [...byItem.entries()]
        .map(([itemId, actual]) => ({ estimate: all.find((i) => i.id === itemId)?.estimate_minutes ?? 0, actual }))
        .filter((p) => p.estimate > 0);
      setPace(paceFactor(pairs));
    }
  }, []);

  useEffect(() => { reload().catch(() => setItems([])); }, [reload, refreshKey]);

  const toPlanTask = useCallback((i: ItemRow): PlanTask => ({
    id: i.id, title: i.title,
    minutes: Math.max(5, Math.round((i.estimate_minutes ?? 30) * pace)),
    deadline: i.due_at ? new Date(i.due_at).getTime() : i.start_at ? new Date(i.start_at).getTime() : null,
    priorityRank: i.priority_id ? (priorities.get(i.priority_id) ?? 2) : 2,
    energy: i.energy_level ?? null,
    dependsOnIds: depEdges.filter((d) => d.itemId === i.id).flatMap((d) => d.dependsOnIds),
    travelBeforeMin: i.travel_before_min ?? 0, travelAfterMin: i.travel_after_min ?? 0,
  }), [pace, priorities, depEdges]);

  const fixed = useMemo(() => items
    .filter((i) => i.start_at && (i.assignee === "sunshine" || i.assignee === "both"))
    .map((i) => ({
      start: new Date(i.start_at!).getTime(),
      end: i.end_at ? new Date(i.end_at).getTime() : new Date(i.start_at!).getTime() + (i.estimate_minutes ?? 30) * 60000,
    })), [items]);

  const unscheduledTasks = useMemo(
    () => items.filter((i) => !i.start_at && !i.parent_item_id && ["task", "deadline", "assignment", "exam"].includes(i.type_key ?? "")).map(toPlanTask),
    [items, toPlanTask],
  );

  const locale = lang === "pt" ? "pt-PT" : "en-GB";
  const fmt = (ts: number) => new Date(ts).toLocaleString(locale, { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  const heat = useMemo(() => workloadByDay(
    items.filter((i) => i.start_at).map((i) => ({
      start: new Date(i.start_at!).getTime(),
      end: i.end_at ? new Date(i.end_at).getTime() : new Date(i.start_at!).getTime() + (i.estimate_minutes ?? 30) * 60000,
      user: i.assignee === "moonshine" ? "moonshine" : i.assignee === "both" ? "both" : "sunshine",
    })), 14, Date.now(),
  ), [items]);
  const heatMax = Math.max(60, ...heat.map((d) => Math.max(d.sunshine, d.moonshine)));

  const applyProposal = async () => {
    if (!proposal) return;
    const chainItems = items.filter((i) => i.start_at).map((i) => ({
      id: i.id, start: new Date(i.start_at!).getTime(),
      end: i.end_at ? new Date(i.end_at).getTime() : new Date(i.start_at!).getTime() + (i.estimate_minutes ?? 30) * 60000,
    }));
    const edges = depEdges.flatMap((d) => d.dependsOnIds.map((dependsOnId) => ({ itemId: d.itemId, dependsOnId })));
    const updates = new Map<string, { start: number; minutes: number }>();
    for (const p of proposal.placements) {
      const item = items.find((i) => i.id === p.itemId);
      updates.set(p.itemId, { start: p.start, minutes: Math.round((p.end - p.start) / 60000) });
      if (item?.start_at) {
        for (const [depId, newStart] of shiftDependents(chainItems, edges, p.itemId, p.start)) {
          if (depId === p.itemId) continue;
          const depItem = items.find((i) => i.id === depId);
          updates.set(depId, { start: newStart, minutes: depItem?.estimate_minutes ?? 30 });
        }
      }
    }
    for (const [id, u] of updates) {
      await updateItem(id, {
        start_at: new Date(u.start).toISOString(),
        end_at: new Date(u.start + u.minutes * 60000).toISOString(),
      }).catch(() => {});
    }
    setProposal(null);
    setMsg(t("org.saved"));
    reload().catch(() => {});
    onChanged();
  };

  const checkWillWeMakeIt = () => {
    const withDeadlines = unscheduledTasks.filter((x) => x.deadline != null && x.deadline > Date.now())
      .sort((a, b) => (a.deadline ?? 0) - (b.deadline ?? 0));
    if (!withDeadlines.length) { setVerdict(t("planner.noDeadlines")); return; }
    const firstDeadline = withDeadlines[0].deadline!;
    const due = unscheduledTasks.filter((x) => x.deadline != null && x.deadline <= firstDeadline);
    const total = due.reduce((s, x) => s + x.minutes + x.travelBeforeMin + x.travelAfterMin, 0);
    const fit = fitTasks(due, fixed, Date.now(), firstDeadline);
    const freeMins = Math.round(fit.placements.reduce((s, p) => s + (p.end - p.start) / 60000, 0));
    const r = willWeMakeIt(total, freeMins);
    setVerdict(`${fmt(firstDeadline)}: ${r.ok ? t("planner.willMakeIt") : `${t("planner.wontMakeIt")} (${r.deficitMinutes}m)`}`);
  };

  return (
    <div className="ms-card" style={{ marginTop: 14 }}>
      <h3>{t("planner.title")}</h3>
      <p className="ms-meta">{t("planner.hint")} · {t("planner.pace")}: {pace.toFixed(2)}×</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <button type="button" className="ms-btn small" onClick={() => setProposal(fitTasks(unscheduledTasks, fixed, Date.now(), Date.now() + 7 * 86400000))}>{t("planner.planWeek")}</button>
        <button type="button" className="ms-btn small ghost" onClick={() => {
          const end = new Date(); end.setHours(22, 0, 0, 0);
          setProposal(fitTasks(unscheduledTasks, fixed, Date.now(), end.getTime()));
        }}>{t("planner.rescue")}</button>
        <button type="button" className="ms-btn small ghost" onClick={checkWillWeMakeIt}>{t("planner.willWeMakeIt")}</button>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end", marginBottom: 12 }}>
        <div className="ms-field" style={{ margin: 0 }}><label>{t("planner.whatIf")}</label>
          <input className="ms-input" style={{ width: 110 }} type="number" min={5} step={15} value={whatMins} onChange={(e) => setWhatMins(Number(e.target.value))} placeholder="min" /></div>
        <input className="ms-input" style={{ width: 170 }} type="datetime-local" value={whatDeadline} onChange={(e) => setWhatDeadline(e.target.value)} />
        <button type="button" className="ms-btn small ghost" disabled={!whatDeadline}
          onClick={() => setVerdict(whatIfFits(whatMins, new Date(whatDeadline).getTime(), fixed, Date.now(), Date.now() + 30 * 86400000) ? t("planner.whatIfYes") : t("planner.whatIfNo"))}>
          {t("planner.check")}
        </button>
      </div>
      {verdict && <p className="ms-meta"><b>{verdict}</b></p>}
      {msg && <p className="ms-meta">{msg}</p>}

      {proposal && (
        <div>
          <h4>{t("planner.proposal")}</h4>
          {proposal.placements.length === 0 && <p className="ms-meta">{t("planner.noFit")}</p>}
          {proposal.placements.map((p) => (
            <div className="ms-row" key={p.itemId}>
              <div className="grow"><b>{items.find((i) => i.id === p.itemId)?.title ?? p.itemId}</b></div>
              <span className="ms-meta">{fmt(p.start)} → {fmt(p.end)}</span>
            </div>
          ))}
          {proposal.unscheduled.length > 0 && (
            <p className="ms-meta">{t("planner.unscheduled")}: {proposal.unscheduled.map((id) => items.find((i) => i.id === id)?.title ?? id).join(", ")}</p>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" className="ms-btn small" disabled={!proposal.placements.length} onClick={() => applyProposal().catch(() => {})}>{t("planner.approve")}</button>
            <button type="button" className="ms-btn ghost small" onClick={() => setProposal(null)}>{t("common.cancel")}</button>
          </div>
        </div>
      )}

      <h4>{t("planner.heatmap")}</h4>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8 }}>
        {heat.map((d) => (
          <div key={d.date} className="ms-meta">
            <div>{d.date.slice(5)} · {t("who.sunshine")} {d.sunshine}m · {t("who.moonshine")} {d.moonshine}m</div>
            <div className="bar" style={{ marginTop: 4 }}><div style={{ width: `${Math.round((d.sunshine / heatMax) * 100)}%` }} /></div>
            <div className="bar" style={{ marginTop: 3 }}><div style={{ width: `${Math.round((d.moonshine / heatMax) * 100)}%`, background: "var(--ms-primary2)" }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
