import { useCallback, useEffect, useMemo, useState } from "react";
import { listItems, listRecurrences, listRecurrenceExceptions, rowToRule, updateItem, addRecurrenceException, type ItemRow, type RecurrenceRow } from "../lib/items";
import { findConflicts, conflictingIds, type TimedBlock } from "../lib/conflicts";
import { expandOccurrences, type RecurrenceException } from "../lib/recurrence";
import { dateKey } from "../lib/util";
import type { Lang } from "../i18n";

type T = (key: string) => string;
type View = "day" | "week" | "month" | "agenda" | "timetable";

interface Occurrence { item: ItemRow; at: Date; key: string; recurring: boolean }

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function mondayOf(d: Date) { const x = startOfDay(d); const day = x.getDay(); x.setDate(x.getDate() - ((day + 6) % 7)); return x; }

export default function CalendarView({ t, lang, onEdit, onSlotClick, refreshKey }: {
  t: T; lang: Lang; onEdit: (id: string) => void; onSlotClick: (isoStart: string) => void; refreshKey: number;
}) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [recRows, setRecRows] = useState<RecurrenceRow[]>([]);
  const [moveKey, setMoveKey] = useState("");
  const [moveVal, setMoveVal] = useState("");
  const [selectedTray, setSelectedTray] = useState("");
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(new Date()));
  const locale = lang === "pt" ? "pt-PT" : "en-GB";

  const range = useMemo(() => {
    if (view === "day") return { start: startOfDay(anchor), end: addDays(startOfDay(anchor), 1) };
    if (view === "week") { const s = mondayOf(anchor); return { start: s, end: addDays(s, 7) }; }
    if (view === "month") { const s = mondayOf(new Date(anchor.getFullYear(), anchor.getMonth(), 1)); return { start: s, end: addDays(s, 42) }; }
    const s = startOfDay(anchor); return { start: s, end: addDays(s, 14) };
  }, [view, anchor]);

  const reload = useCallback(async () => {
    const [all, recs] = await Promise.all([listItems(), listRecurrences()]);
    setItems(all);
    setRecRows(recs);
    const recByItem = new Map(recs.map((r) => [r.item_id, r]));
    const excByItem = new Map<string, RecurrenceException[]>();
    await Promise.all([...recByItem.keys()].map(async (id) => {
      excByItem.set(id, await listRecurrenceExceptions(id));
    }));
    const out: Occurrence[] = [];
    for (const item of all) {
      const baseIso = item.start_at ?? item.due_at;
      if (!baseIso) continue;
      const rec = recByItem.get(item.id);
      if (rec) {
        for (const iso of expandOccurrences(baseIso, rowToRule(rec), range.start.toISOString(), range.end.toISOString(), excByItem.get(item.id) ?? [])) {
          out.push({ item, at: new Date(iso), key: item.id + iso, recurring: true });
        }
      } else {
        const at = new Date(baseIso);
        if (at >= range.start && at < range.end) out.push({ item, at, key: item.id + baseIso, recurring: false });
      }
    }
    out.sort((a, b) => a.at.getTime() - b.at.getTime());
    setOccurrences(out);
  }, [range.start, range.end]);

  useEffect(() => { reload().catch(() => { setItems([]); setOccurrences([]); }); }, [reload, refreshKey]);

  const move = (dir: number) => {
    setAnchor((a) => {
      if (view === "day") return addDays(a, dir);
      if (view === "week") return addDays(a, dir * 7);
      if (view === "month") return new Date(a.getFullYear(), a.getMonth() + dir, 1);
      return addDays(a, dir * 14);
    });
  };

  const byDay = useMemo(() => {
    const m = new Map<string, Occurrence[]>();
    for (const o of occurrences) {
      const k = dateKey(o.at);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(o);
    }
    return m;
  }, [occurrences]);

  const blocks = useMemo<TimedBlock[]>(() => occurrences.map((o) => ({
    itemId: o.item.id, title: o.item.title,
    start: o.at.getTime(),
    end: o.item.end_at ? new Date(o.item.end_at).getTime() : o.at.getTime() + (o.item.estimate_minutes ?? 30) * 60000,
    travelBeforeMin: o.item.travel_before_min ?? 0, travelAfterMin: o.item.travel_after_min ?? 0,
    assignee: o.item.assignee,
  })), [occurrences]);
  const conflictIdSet = useMemo(() => conflictingIds(blocks), [blocks]);
  const conflictList = useMemo(() => findConflicts(blocks), [blocks]);
  const unscheduled = useMemo(() => items.filter((i) => !i.start_at && !i.parent_item_id), [items]);

  const placeOnDay = (itemId: string, day: Date) => {
    const item = items.find((i) => i.id === itemId);
    if (!item) return;
    const start = new Date(day); start.setHours(9, 0, 0, 0);
    const end = new Date(start.getTime() + (item.estimate_minutes ?? 60) * 60000);
    updateItem(itemId, { start_at: start.toISOString(), end_at: end.toISOString() }).then(reload).catch(() => {});
  };
  const dropOnDay = (day: Date, e: React.DragEvent) => {
    e.preventDefault();
    const itemId = e.dataTransfer.getData("text/plain");
    if (itemId) placeOnDay(itemId, day);
  };

  const chip = (o: Occurrence) => (
    <span key={o.key} className="ev" style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={o.item.title}
      onClick={() => onEdit(o.item.id)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onEdit(o.item.id); } }}>
      {o.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} {o.item.title}
    </span>
  );

  const title = view === "month"
    ? anchor.toLocaleDateString(locale, { month: "long", year: "numeric" })
    : view === "day"
      ? anchor.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
      : view === "week"
        ? `${mondayOf(anchor).toLocaleDateString(locale, { day: "numeric", month: "short" })} – ${addDays(mondayOf(anchor), 6).toLocaleDateString(locale, { day: "numeric", month: "short" })}`
        : view === "timetable" ? t("calendar.timetable")
        : `${t("calendar.agenda")} · 14d`;

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <div className="ms-seg">
          {(["day", "week", "month", "agenda", "timetable"] as View[]).map((v) => (
            <button key={v} type="button" className={view === v ? "active" : ""} onClick={() => setView(v)}>{t("calendar." + v)}</button>
          ))}
        </div>
        <button type="button" className="ms-btn ghost small" onClick={() => move(-1)}>←</button>
        <button type="button" className="ms-btn ghost small" onClick={() => setAnchor(startOfDay(new Date()))}>{t("calendar.today")}</button>
        <button type="button" className="ms-btn ghost small" onClick={() => move(1)}>→</button>
        <b>{title}</b>
        <span className="ms-meta">({items.length} {t("nav.tasks").toLowerCase()})</span>
      </div>

      {conflictList.length > 0 && (
        <div className="ms-card" style={{ marginBottom: 12 }}>
          <h3>{t("cal.conflicts")}</h3>
          {conflictList.slice(0, 5).map((c, i) => (
            <div className="ms-row" key={i}>
              <div className="grow"><b>{c.a.title}</b> <span className="ms-meta">×</span> <b>{c.b.title}</b>
                <span className="ms-meta"> · {new Date(c.a.start).toLocaleString(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>
              <span className="ms-chip warn">{t("cal.conflict")}</span>
            </div>
          ))}
        </div>
      )}

      {(view === "week" || view === "month") && unscheduled.length > 0 && (
        <div className="ms-card" style={{ marginBottom: 12 }}>
          <h3>{t("calendar.tray")}</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {unscheduled.map((i) => (
              <span key={i.id} className="ms-chip" draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", i.id); e.dataTransfer.effectAllowed = "move"; }}
                onClick={() => setSelectedTray((cur) => (cur === i.id ? "" : i.id))}
                style={{ cursor: "grab", fontSize: 13, padding: "6px 12px", outline: selectedTray === i.id ? "3px solid var(--ms-primary)" : undefined }}>{i.title}</span>
            ))}
          </div>
        </div>
      )}

      {view === "timetable" && (
        <div className="ms-card">
          <h3>{t("calendar.timetable")}</h3>
          {recRows.length === 0 && <p className="ms-meta">{t("cal.noEvents")}</p>}
          {recRows.map((r) => {
            const item = items.find((i) => i.id === r.item_id);
            if (!item) return null;
            const rule = rowToRule(r);
            const wd = rule.freq === "weekly" && rule.weekdays.length
              ? rule.weekdays.map((d) => t(["wd.sun", "wd.mon", "wd.tue", "wd.wed", "wd.thu", "wd.fri", "wd.sat"][d])).join(" · ")
              : t("freq." + rule.freq);
            return (
              <div className="ms-row" key={r.id} style={{ cursor: "pointer" }} onClick={() => onEdit(item.id)}>
                <span className="ms-time">{item.start_at ? new Date(item.start_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                <div className="grow"><b>{item.title}</b> <span className="ms-meta">{wd}</span></div>
                <span className="ms-chip">{t("freq." + rule.freq)}</span>
              </div>
            );
          })}
        </div>
      )}

      {view === "agenda" && (
        <div className="ms-card">
          {occurrences.length === 0 && <p className="ms-meta">{t("cal.noEvents")}</p>}
          {[...byDay.entries()].map(([k, list]) => (
            <div key={k}>
              <h4 style={{ margin: "10px 0 4px" }}>{new Date(k + "T12:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</h4>
              {list.map((o) => (
                <div key={o.key}>
                  <div className="ms-row">
                    <span className="ms-time">{o.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>
                    <div className="grow" style={{ cursor: "pointer" }} onClick={() => onEdit(o.item.id)}><b>{o.item.title}</b></div>
                    <span className="ms-chip">{o.item.type_name_pt && lang === "pt" ? o.item.type_name_pt : o.item.type_name_en}</span>
                    {o.recurring && <>
                      <button type="button" className="ms-btn ghost small"
                        onClick={() => addRecurrenceException(o.item.id, { occurrence_date: dateKey(o.at), action: "skip", new_start_at: null }).then(reload).catch(() => {})}>
                        {t("cal.skipOccurrence")}
                      </button>
                      <button type="button" className="ms-btn ghost small" onClick={() => { setMoveKey(moveKey === o.key ? "" : o.key); setMoveVal(o.at.toISOString().slice(0, 16)); }}>
                        {t("cal.moveOccurrence")}
                      </button>
                    </>}
                  </div>
                  {moveKey === o.key && (
                    <div style={{ display: "flex", gap: 8, margin: "4px 0 8px 54px" }}>
                      <input className="ms-input" style={{ maxWidth: 220 }} type="datetime-local" value={moveVal} onChange={(e) => setMoveVal(e.target.value)} />
                      <button type="button" className="ms-btn small"
                        onClick={() => addRecurrenceException(o.item.id, { occurrence_date: dateKey(o.at), action: "move", new_start_at: new Date(moveVal).toISOString() }).then(() => { setMoveKey(""); reload(); }).catch(() => {})}>
                        {t("common.save")}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {view === "day" && (
        <div className="ms-card">
          {[7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map((h) => {
            const inHour = occurrences.filter((o) => o.at.getHours() === h);
            const slot = new Date(anchor); slot.setHours(h, 0, 0, 0);
            return (
              <div className="ms-row" key={h} onClick={() => { if (!inHour.length) onSlotClick(slot.toISOString()); }}>
                <span className="ms-time">{String(h).padStart(2, "0")}:00</span>
                <div className="grow">
                  {inHour.map(chip)}
                  {!inHour.length && <span className="ms-meta">·</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(view === "week" || view === "month") && (
        <div className="ms-card">
          <div className="ms-calgrid" style={{ marginBottom: 6 }}>
            {["wd.mon", "wd.tue", "wd.wed", "wd.thu", "wd.fri", "wd.sat", "wd.sun"].map((k) => <b key={k} className="ms-center">{t(k)}</b>)}
          </div>
          <div className="ms-calgrid">
            {Array.from({ length: view === "week" ? 7 : 42 }, (_, i) => {
              const day = addDays(range.start, i);
              const k = dateKey(day);
              const list = byDay.get(k) ?? [];
              const isToday = startOfDay(new Date()).getTime() === startOfDay(day).getTime();
              const inMonth = view === "week" || day.getMonth() === anchor.getMonth();
              return (
                <div key={k + i} className={"ms-calcell" + (isToday ? " today" : "") + (list.some((o) => conflictIdSet.has(o.item.id)) ? " conflict" : "")}
                  style={{ opacity: inMonth ? 1 : 0.45, cursor: "pointer" }}
                  onClick={() => { if (selectedTray) { placeOnDay(selectedTray, day); setSelectedTray(""); } else onSlotClick(day.toISOString()); }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => dropOnDay(day, e)}>
                  <b>{day.getDate()}</b>
                  {list.slice(0, 3).map(chip)}
                  {list.length > 3 && <span>+{list.length - 3}</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
