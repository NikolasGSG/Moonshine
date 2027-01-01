import { useCallback, useEffect, useState } from "react";
import { listItems, createItem, type ItemRow } from "../lib/items";
import { listItemTypes } from "../lib/org";
import { ensureBillAmountField, getBillAmountCents, recordBillPayment, nextYearly, daysUntil, toggleHabit, listHabitDoneKeys, toggleRoutineDone, listRoutineDoneKeys } from "../lib/life";
import { currentStreak } from "../lib/grades";
import { listChecklistItems, addChecklistItem, setChecklistDone, deleteChecklistItem, type ChecklistItem } from "../lib/checklists";
import { listStages } from "../lib/org";
import { dateKey } from "../lib/util";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const fmtMoney = (cents: number | null) => (cents == null ? "—" : `€${(cents / 100).toFixed(2)}`);

export default function LifeView({ t, lang, refreshKey, onChanged }: { t: T; lang: Lang; refreshKey: number; onChanged: () => void }) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [amounts, setAmounts] = useState<Record<string, number | null>>({});
  const [habitDone, setHabitDone] = useState<Record<string, Set<string>>>({});
  const [selectedChecklist, setSelectedChecklist] = useState<string>("");
  const [lines, setLines] = useState<ChecklistItem[]>([]);
  const [newLine, setNewLine] = useState("");
  const [newChecklistTitle, setNewChecklistTitle] = useState("");
  const [routineDone, setRoutineDone] = useState<Record<string, Set<string>>>({});
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [goalProgress, setGoalProgress] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    const all = await listItems();
    setItems(all);
    const fid = await ensureBillAmountField().catch(() => "");
    if (fid) {
      const map: Record<string, number | null> = {};
      for (const b of all.filter((i) => i.type_key === "bill")) map[b.id] = await getBillAmountCents(b.id, fid);
      setAmounts(map);
    }
    const rm: Record<string, Set<string>> = {};
    for (const c of all.filter((i) => i.type_key === "checklist")) rm[c.id] = await listRoutineDoneKeys(c.id, "sunshine");
    setRoutineDone(rm);
    const habits = all.filter((i) => i.type_key === "habit");
    const hm: Record<string, Set<string>> = {};
    for (const h of habits) hm[h.id] = await listHabitDoneKeys(h.id, "sunshine");
    setHabitDone(hm);
    const stages = await listStages(null);
    const doneIds = new Set(stages.filter((s) => s.is_done === 1).map((s) => s.id));
    const gp: Record<string, string> = {};
    for (const g of all.filter((i) => i.type_key === "milestone")) {
      const subs = all.filter((i) => i.parent_item_id === g.id);
      const done = subs.filter((s) => s.stage_id && doneIds.has(s.stage_id)).length;
      gp[g.id] = `${done}/${subs.length}`;
    }
    setGoalProgress(gp);
  }, []);

  useEffect(() => { reload().catch(() => setItems([])); }, [reload, refreshKey]);

  useEffect(() => {
    if (!selectedChecklist) { setLines([]); return; }
    listChecklistItems(selectedChecklist).then(setLines).catch(() => setLines([]));
  }, [selectedChecklist, refreshKey]);

  const bills = items.filter((i) => i.type_key === "bill" && !i.parent_item_id).sort((a, b) => String(a.due_at ?? "9999").localeCompare(String(b.due_at ?? "9999")));
  const dates = items.filter((i) => i.type_key === "important_date" && i.start_at);
  const habits = items.filter((i) => i.type_key === "habit" && !i.parent_item_id);
  const checklists = items.filter((i) => i.type_key === "checklist" && !i.parent_item_id);
  const goals = items.filter((i) => i.type_key === "milestone" && !i.parent_item_id);

  const weekDays = useMemoWeek();
  const locale = lang === "pt" ? "pt-PT" : "en-GB";

  const createChecklist = async () => {
    if (!newChecklistTitle.trim()) return;
    const types = await listItemTypes();
    const type = types.find((ty) => ty.key === "checklist");
    if (!type) return;
    const id = await createItem({ type_id: type.id, title: newChecklistTitle.trim() });
    setNewChecklistTitle("");
    setSelectedChecklist(id);
    await reload();
    onChanged();
  };

  return (
    <div className="ms-grid2">
      <div className="ms-card">
        <h3>{t("life.bills")}</h3>
        {bills.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {bills.map((b) => (
          <div className="ms-row" key={b.id}>
            <div className="grow"><b>{b.title}</b> <span className="ms-meta">{b.due_at?.slice(0, 10) ?? ""}</span></div>
            <span>{fmtMoney(amounts[b.id] ?? null)}</span>
            <button type="button" className="ms-btn ghost small" disabled={(amounts[b.id] ?? null) == null}
              onClick={() => recordBillPayment(b.id, amounts[b.id] ?? 0).then(onChanged).catch(() => {})}>
              {t("life.markPaid")}
            </button>
          </div>
        ))}
      </div>

      <div className="ms-card">
        <h3>{t("today.deadlines")} · {t("type.deadline")}</h3>
        {dates.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {dates.map((d) => {
          const next = nextYearly(d.start_at!);
          const days = daysUntil(next);
          return (
            <div className="ms-row" key={d.id}>
              <div className="grow"><b>{d.title}</b> <span className="ms-meta">{next.toLocaleDateString(locale, { day: "numeric", month: "long" })}</span></div>
              <span className={"ms-chip" + (days <= 7 ? " warn" : "")}>{days}d</span>
            </div>
          );
        })}
      </div>

      <div className="ms-card">
        <h3>{t("life.habits")}</h3>
        {habits.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {habits.map((h) => (
          <div className="ms-row" key={h.id}>
            <div className="grow">{h.title} <span className="ms-chip">{currentStreak(habitDone[h.id] ?? new Set(), dateKey(new Date()))} {t("life.streak")}</span></div>
            <div className="ms-dots">
              {weekDays.map((d) => {
                const k = dateKey(d);
                const on = habitDone[h.id]?.has(k) ?? false;
                return (
                  <button key={k} type="button" aria-label={k} className={"ms-dot" + (on ? " on" : "")}
                    onClick={() => toggleHabit(h.id, "sunshine", k).then(() => reload()).catch(() => {})} />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="ms-card">
        <h3>{t("life.goals")}</h3>
        {goals.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {goals.map((g) => (
          <div className="ms-row" key={g.id}>
            <div className="grow"><b>{g.title}</b></div>
            <span className="ms-chip">{goalProgress[g.id] ?? "0/0"}</span>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input className="ms-input" placeholder={t("life.newGoal")} value={newGoalTitle} onChange={(e) => setNewGoalTitle(e.target.value)} />
          <button type="button" className="ms-btn small" disabled={!newGoalTitle.trim()}
            onClick={() => listItemTypes().then((types) => {
              const ty = types.find((x) => x.key === "milestone");
              if (!ty) throw new Error("no_type");
              return createItem({ type_id: ty.id, title: newGoalTitle.trim(), assignee: "both" });
            }).then(() => { setNewGoalTitle(""); reload().catch(() => {}); onChanged(); }).catch(() => {})}>{t("common.add")}</button>
        </div>
        <p className="ms-meta">{t("life.goalHint")}</p>
      </div>

      <div className="ms-card">
        <h3>{t("life.routines")}</h3>
        {checklists.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
        {checklists.map((c) => {
          const doneToday = routineDone[c.id]?.has(dateKey(new Date())) ?? false;
          return (
            <div className="ms-row" key={c.id}>
              <div className="grow"><b>{c.title}</b></div>
              <button type="button" className={"ms-btn small" + (doneToday ? "" : " ghost")}
                onClick={() => toggleRoutineDone(c.id, "sunshine", dateKey(new Date())).then(() => reload()).catch(() => {})}>
                {doneToday ? "✓ " + t("life.routineDone") : t("life.routineDoneToday")}
              </button>
            </div>
          );
        })}
        <p className="ms-meta">{t("life.routineHint")}</p>
      </div>

      <div className="ms-card" style={{ gridColumn: "1 / -1" }}>
        <h3>{t("life.checklists")}</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end", marginBottom: 10 }}>
          <select className="ms-select" style={{ maxWidth: 260 }} value={selectedChecklist} onChange={(e) => setSelectedChecklist(e.target.value)}>
            <option value="">{t("common.none")}</option>
            {checklists.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <input className="ms-input" style={{ maxWidth: 220 }} placeholder={t("field.title")} value={newChecklistTitle} onChange={(e) => setNewChecklistTitle(e.target.value)} />
          <button type="button" className="ms-btn small ghost" onClick={() => createChecklist().catch(() => {})}>{t("common.add")}</button>
        </div>
        {lines.map((l) => (
          <div className="ms-row" key={l.id}>
            <button type="button" className={"ms-check" + (l.done === 1 ? " on" : "")} onClick={() => setChecklistDone(l.id, l.done !== 1).then(() => listChecklistItems(selectedChecklist).then(setLines)).catch(() => {})}>
              {l.done === 1 ? "✓" : ""}
            </button>
            <div className={"grow" + (l.done === 1 ? " done-text" : "")}>{l.title}</div>
            <button type="button" className="ms-btn ghost small" onClick={() => deleteChecklistItem(l.id).then(() => listChecklistItems(selectedChecklist).then(setLines)).catch(() => {})}>{t("common.delete")}</button>
          </div>
        ))}
        {selectedChecklist && (
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input className="ms-input" placeholder={t("field.title")} value={newLine} onChange={(e) => setNewLine(e.target.value)} />
            <button type="button" className="ms-btn small" disabled={!newLine.trim()}
              onClick={() => addChecklistItem(selectedChecklist, newLine.trim()).then(() => { setNewLine(""); return listChecklistItems(selectedChecklist); }).then(setLines).catch(() => {})}>
              {t("common.add")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function useMemoWeek(): Date[] {
  const out: Date[] = [];
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  for (let i = 0; i < 7; i++) { const d = new Date(monday); d.setDate(monday.getDate() + i); out.push(d); }
  return out;
}
