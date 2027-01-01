import { useEffect, useMemo, useState } from "react";
import { listItems, type ItemRow } from "../lib/items";
import { getPreference, setPreference, getStore } from "../lib/db";
import { listChecklistItems, checklistProgress, type ChecklistItem } from "../lib/checklists";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");
const fmt = (lang: Lang, iso: string | null) => (iso ? new Date(iso).toLocaleString(lang === "pt" ? "pt-PT" : "en-GB", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

type CardId = "overdue" | "upcoming" | "now" | "routines";
const CARD_IDS: CardId[] = ["overdue", "upcoming", "now", "routines"];
interface DashLayout { hidden: CardId[]; wide: CardId[] }

function freeSlotToday(items: ItemRow[]): number {
  const now = new Date();
  const dayStart = new Date(now); dayStart.setHours(8, 0, 0, 0);
  const dayEnd = new Date(now); dayEnd.setHours(22, 0, 0, 0);
  const busy = items
    .filter((i) => i.start_at && i.end_at)
    .map((i) => [new Date(i.start_at!).getTime(), new Date(i.end_at!).getTime()] as [number, number])
    .filter(([f, t]) => t > dayStart.getTime() && f < dayEnd.getTime())
    .sort((a, b) => a[0] - b[0]);
  let cursor = Math.max(now.getTime(), dayStart.getTime());
  for (const [f, t] of busy) {
    if (f - cursor >= 20 * 60000) return (f - cursor) / 60000;
    cursor = Math.max(cursor, t);
  }
  return Math.max(0, (dayEnd.getTime() - cursor) / 60000);
}

export default function TodayView({ t, lang, onEdit, refreshKey }: { t: T; lang: Lang; onEdit: (id: string) => void; refreshKey: number }) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [checklists, setChecklists] = useState<Record<string, ChecklistItem[]>>({});
  const [layout, setLayout] = useState<DashLayout>({ hidden: [], wide: [] });
  const [editingLayout, setEditingLayout] = useState(false);
  const [focusProjects, setFocusProjects] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const all = await listItems();
      const top = all.filter((i) => !i.parent_item_id);
      setItems(top);
      const store = await getStore().catch(() => null);
      if (store) {
        const details = await store.list("project_details").catch(() => []);
        setFocusProjects(new Set(details.filter((d) => Number(d.focus_mode ?? 0) === 1).map((d) => String(d.item_id))));
      }
      const lists = top.filter((i) => i.type_key === "checklist");
      const map: Record<string, ChecklistItem[]> = {};
      for (const l of lists) map[l.id] = await listChecklistItems(l.id);
      setChecklists(map);
    })().catch(() => setItems([]));
    getPreference<DashLayout>("dashboard_layout").then((l) => { if (l) setLayout(l); }).catch(() => {});
  }, [refreshKey]);

  const saveLayout = (next: DashLayout) => { setLayout(next); setPreference("dashboard_layout", next).catch(() => {}); };
  const toggleHidden = (id: CardId) => saveLayout({ ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((x) => x !== id) : [...layout.hidden, id] });
  const toggleWide = (id: CardId) => saveLayout({ ...layout, wide: layout.wide.includes(id) ? layout.wide.filter((x) => x !== id) : [...layout.wide, id] });

  const now = Date.now();
  const dated = items.filter((i) => i.due_at || i.start_at);
  const overdue = dated.filter((i) => new Date(i.due_at ?? i.start_at!).getTime() < now);
  const upcoming = dated
    .filter((i) => new Date(i.due_at ?? i.start_at!).getTime() >= now)
    .sort((a, b) => Number(focusProjects.has(b.project_id ?? "") ? 1 : 0) - Number(focusProjects.has(a.project_id ?? "") ? 1 : 0))
    .slice(0, 8);
  const undated = items.filter((i) => !i.due_at && !i.start_at);
  const checklistItems = items.filter((i) => i.type_key === "checklist");
  const freeMins = useMemo(() => freeSlotToday(items), [items]);

  const suggestions = useMemo(() => {
    const pool = [...overdue, ...undated].filter((i) => i.type_key !== "checklist");
    return pool
      .sort((a, b) => String(a.due_at ?? "9999").localeCompare(String(b.due_at ?? "9999")))
      .filter((i) => i.estimate_minutes == null || i.estimate_minutes <= freeMins)
      .slice(0, 3);
  }, [overdue, undated, freeMins]);

  const line = (i: ItemRow) => (
    <div className="ms-row" key={i.id} style={{ cursor: "pointer" }} onClick={() => onEdit(i.id)}>
      <div className="grow">
        <b>{i.title}</b>{" "}
        <span className="ms-chip">{loc(lang, i.type_name_en, i.type_name_pt)}</span>
        {i.priority_name_en && <span className="ms-chip" style={{ background: i.priority_color ?? undefined, color: "#fff" }}>{loc(lang, i.priority_name_en, i.priority_name_pt)}</span>}
      </div>
      <span className="ms-meta">{fmt(lang, i.due_at ?? i.start_at)}{i.estimate_minutes ? ` · ${i.estimate_minutes}m` : ""}</span>
    </div>
  );

  const cardTitle = (id: CardId) => id === "overdue" ? t("today.overdue") : id === "upcoming" ? t("today.next") : id === "now" ? t("today.now") : t("today.routines");

  const cards: Record<CardId, React.ReactNode> = {
    overdue: (<>{overdue.length === 0 && <p className="ms-meta">{t("inbox.empty")}</p>}{overdue.map(line)}</>),
    upcoming: (<>{upcoming.length === 0 && undated.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}{upcoming.map(line)}{undated.slice(0, 3).map(line)}</>),
    now: (<>
      <p className="ms-meta">{t("today.freeSlot")}: {Math.round(freeMins)}m</p>
      {suggestions.length === 0 && <p className="ms-meta">{t("inbox.empty")}</p>}
      {suggestions.map(line)}
    </>),
    routines: (<>
      {checklistItems.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
      {checklistItems.map((i) => {
        const p = checklistProgress(checklists[i.id] ?? []);
        return (
          <div className="ms-row" key={i.id} style={{ cursor: "pointer" }} onClick={() => onEdit(i.id)}>
            <div className="grow"><b>{i.title}</b>
              <div className="ms-bar" style={{ marginTop: 6 }}><div style={{ width: `${Math.round(p.ratio * 100)}%` }} /></div>
            </div>
            <span className="ms-meta">{p.done}/{p.total}</span>
          </div>
        );
      })}
    </>),
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button type="button" className="ms-btn ghost small" onClick={() => setEditingLayout((v) => !v)}>{t("common.edit")}</button>
        {editingLayout && <button type="button" className="ms-btn ghost small" onClick={() => saveLayout({ hidden: [], wide: [] })}>{t("common.reset")}</button>}
      </div>
      <div className="ms-grid2">
        {CARD_IDS.filter((id) => !layout.hidden.includes(id)).map((id) => (
          <div className="ms-card" key={id} style={layout.wide.includes(id) ? { gridColumn: "1 / -1" } : undefined}>
            <h3>{cardTitle(id)}</h3>
            {cards[id]}
            {editingLayout && (
              <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                <button type="button" className="ms-btn ghost small" onClick={() => toggleHidden(id)}>{t("dash.hide")}</button>
                <button type="button" className="ms-btn ghost small" onClick={() => toggleWide(id)}>{layout.wide.includes(id) ? t("dash.narrow") : t("dash.wide")}</button>
              </div>
            )}
          </div>
        ))}
        {editingLayout && layout.hidden.map((id) => (
          <div className="ms-card" key={id}>
            <h3>{cardTitle(id)}</h3>
            <button type="button" className="ms-btn ghost small" onClick={() => toggleHidden(id)}>{t("dash.show")}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
