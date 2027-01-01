import { useCallback, useEffect, useState } from "react";
import { listItems, type ItemRow } from "../lib/items";
import { getPreference, setPreference } from "../lib/db";
import { visibilityOf, BUSY_TITLE } from "../lib/privacy";
import {
  listInvites, createInvite, respondInvite, acceptProposedTime,
  listHelpRequests, createHelpRequest, respondHelp,
  addSharedExpense, expenseBalances,
  createTrip, getTripDetails, tripSpentCents,
  savePlanningSession, listPlanningSessions,
  type Invite, type HelpRequest, type Balances,
} from "../lib/together";
import { addChecklistItem } from "../lib/checklists";
import type { Lang } from "../i18n";

type T = (key: string) => string;
const loc = (lang: Lang, en?: string | null, pt?: string | null) => (lang === "pt" ? pt || en || "" : en || pt || "");
const start = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const eur = (c: number) => `€${(c / 100).toFixed(2)}`;

interface Interval { from: number; to: number }
function busyIntervals(items: ItemRow[], user: string, dayStart: number, dayEnd: number): Interval[] {
  const out: Interval[] = [];
  for (const i of items) {
    if (!i.start_at) continue;
    if (i.assignee !== user && i.assignee !== "both") continue;
    const from = Math.max(new Date(i.start_at).getTime(), dayStart);
    const to = Math.min(new Date(i.end_at ?? i.start_at).getTime() || from, dayEnd);
    if (to > from) out.push({ from, to });
  }
  return out.sort((a, b) => a.from - b.from);
}
function freeGaps(busy: Interval[], workStart: number, workEnd: number): Interval[] {
  const gaps: Interval[] = [];
  let cursor = workStart;
  for (const b of busy) {
    if (b.from > cursor) gaps.push({ from: cursor, to: Math.min(b.from, workEnd) });
    cursor = Math.max(cursor, b.to);
    if (cursor >= workEnd) break;
  }
  if (cursor < workEnd) gaps.push({ from: cursor, to: workEnd });
  return gaps.filter((g) => g.to - g.from >= 30 * 60000);
}

export default function TogetherView({ t, lang, refreshKey, onChanged }: { t: T; lang: Lang; refreshKey: number; onChanged: () => void }) {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [viewer, setViewer] = useState("sunshine");
  const [invites, setInvites] = useState<Invite[]>([]);
  const [helps, setHelps] = useState<HelpRequest[]>([]);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [sessions, setSessions] = useState<{ date: string; notes: string }[]>([]);
  const [tripSpent, setTripSpent] = useState<Record<string, number>>({});
  const [tripDest, setTripDest] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const [invItem, setInvItem] = useState(""); const [invTitle, setInvTitle] = useState(""); const [invWhen, setInvWhen] = useState("");
  const [expTitle, setExpTitle] = useState(""); const [expAmount, setExpAmount] = useState(""); const [expPayer, setExpPayer] = useState("sunshine"); const [expTrip, setExpTrip] = useState("");
  const [tripTitle, setTripTitle] = useState(""); const [tripDestInput, setTripDestInput] = useState(""); const [tripBudget, setTripBudget] = useState("");
  const [helpText, setHelpText] = useState<Record<string, string>>({});
  const [tripLine, setTripLine] = useState<{ id: string; text: string }>({ id: "", text: "" });
  const [wsStep, setWsStep] = useState(0);
  const [wsAnswers, setWsAnswers] = useState({ priorities: "", blockers: "", notes: "" });

  const reload = useCallback(async () => {
    const [all, inv, hp, bal, sess] = await Promise.all([
      listItems(), listInvites(), listHelpRequests(), expenseBalances(), listPlanningSessions(),
    ]);
    setItems(all); setInvites(inv); setHelps(hp); setBalances(bal);
    setSessions(sess.map((s) => ({ date: String(s.date), notes: String(s.notes ?? "") })));
    const spent: Record<string, number> = {}; const dest: Record<string, string> = {};
    for (const trip of all.filter((i) => i.type_key === "trip")) {
      spent[trip.id] = await tripSpentCents(trip.id);
      const d = await getTripDetails(trip.id);
      dest[trip.id] = d ? `${d.destination} · ${d.budget_cents == null ? "—" : eur(d.budget_cents)}` : "";
    }
    setTripSpent(spent); setTripDest(dest);
  }, []);

  useEffect(() => {
    getPreference<string>("local_user").then((u) => { if (u === "sunshine" || u === "moonshine") setViewer(u); }).catch(() => {});
    reload().catch(() => setItems([]));
  }, [reload, refreshKey]);

  const switchViewer = (u: string) => { setViewer(u); setPreference("local_user", u).then(() => reload()).catch(() => {}); };
  const done = () => { setMsg(t("org.saved")); reload().catch(() => {}); onChanged(); };

  const locale = lang === "pt" ? "pt-PT" : "en-GB";
  const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const other = viewer === "sunshine" ? "moonshine" : "sunshine";
  const visible = items.filter((i) => visibilityOf(i, viewer) !== "private");
  const upcoming = visible
    .filter((i) => i.start_at && new Date(i.start_at).getTime() >= Date.now())
    .sort((a, b) => String(a.start_at).localeCompare(String(b.start_at)))
    .slice(0, 10);
  const trips = items.filter((i) => i.type_key === "trip");

  const days = [0, 1, 2].map((offset) => {
    const dayStart = start(new Date(Date.now() + offset * 86400000)).getTime();
    const dayEnd = dayStart + 86400000;
    const workStart = dayStart + 8 * 3600000;
    const workEnd = dayStart + 22 * 3600000;
    const mine = freeGaps(busyIntervals(visible, viewer, dayStart, dayEnd), workStart, workEnd);
    const theirs = freeGaps(busyIntervals(visible, other, dayStart, dayEnd), workStart, workEnd);
    const overlap: Interval[] = [];
    for (const m of mine) for (const o of theirs) {
      const from = Math.max(m.from, o.from); const to = Math.min(m.to, o.to);
      if (to > from) overlap.push({ from, to });
    }
    return { dayStart, overlap };
  });

  const createInviteFromForm = async () => {
    let itemId = invItem;
    if (!itemId) {
      const { createItem } = await import("../lib/items");
      const { listItemTypes } = await import("../lib/org");
      const types = await listItemTypes();
      const ev = types.find((x) => x.key === "event");
      if (!ev) return;
      itemId = await createItem({
        type_id: ev.id, title: invTitle.trim(), assignee: "both",
        start_at: invWhen ? new Date(invWhen).toISOString() : null,
      });
    }
    await createInvite({ itemId, from: viewer, to: other });
    setInvTitle(""); setInvWhen(""); setInvItem("");
    done();
  };

  const steps = [t("ws.step1"), t("ws.step2"), t("ws.step3"), t("ws.step4")];

  return (
    <div>
      {msg && <p className="ms-meta">{msg}</p>}
      <div className="ms-row" style={{ border: "none" }}>
        <span className="ms-meta">{t("together.viewingAs")}</span>
        <button type="button" className={"ms-btn small" + (viewer === "sunshine" ? "" : " ghost")} onClick={() => switchViewer("sunshine")}>{t("who.sunshine")}</button>
        <button type="button" className={"ms-btn small" + (viewer === "moonshine" ? "" : " ghost")} onClick={() => switchViewer("moonshine")}>{t("who.moonshine")}</button>
      </div>

      <div className="ms-grid2">
        <div className="ms-card">
          <h3>{t("together.freetime")}</h3>
          {days.map(({ dayStart, overlap }) => (
            <div key={dayStart} className="ms-row">
              <div className="grow">
                <b>{new Date(dayStart).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "short" })}</b>
                <div className="ms-meta">{overlap.length === 0 ? t("cal.noEvents") : overlap.map((o) => `${fmtTime(o.from)}–${fmtTime(o.to)}`).join(" · ")}</div>
              </div>
              {overlap.length > 0 && <span className="ms-chip ok">{t("common.free")}</span>}
            </div>
          ))}
        </div>
        <div className="ms-card">
          <h3>{t("today.next")}</h3>
          {upcoming.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {upcoming.map((i) => {
            const vis = visibilityOf(i, viewer);
            return (
              <div className="ms-row" key={i.id}>
                <span className="ms-time">{i.start_at ? new Date(i.start_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                <div className="grow">
                  <b>{vis === "busy" ? t("common.busy") + " (" + BUSY_TITLE + ")" : i.title}</b>{" "}
                  <span className="ms-chip">{loc(lang, i.type_name_en, i.type_name_pt)}</span>
                  <span className="ms-meta">{i.assignee === "both" ? t("field.both") : i.assignee}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ms-grid2" style={{ marginTop: 14 }}>
        <div className="ms-card">
          <h3>{t("together.invites")}</h3>
          {invites.length === 0 && <p className="ms-meta">{t("today.noItems")}</p>}
          {invites.map((inv) => {
            const item = items.find((i) => i.id === inv.item_id);
            const incoming = inv.to_user === viewer && inv.status === "pending";
            const proposedByOther = inv.status === "proposed" && inv.from_user === viewer;
            return (
              <div className="ms-row" key={inv.id}>
                <div className="grow">
                  <b>{item ? item.title : "…"}</b> <span className="ms-meta">{inv.from_user} → {inv.to_user} · {inv.status}{inv.proposed_start ? ` · ${inv.proposed_start.slice(0, 16).replace("T", " ")}` : ""}</span>
                </div>
                {incoming && <>
                  <button type="button" className="ms-btn small" onClick={() => respondInvite(inv.id, "accepted").then(done).catch(() => {})}>{t("common.accept")}</button>
                  <button type="button" className="ms-btn ghost small" onClick={() => respondInvite(inv.id, "declined").then(done).catch(() => {})}>{t("common.decline")}</button>
                  <button type="button" className="ms-btn ghost small" onClick={() => respondInvite(inv.id, "proposed", new Date(Date.now() + 86400000).toISOString(), new Date(Date.now() + 90000000).toISOString()).then(done).catch(() => {})}>{t("common.propose")}</button>
                </>}
                {proposedByOther && <button type="button" className="ms-btn small" onClick={() => acceptProposedTime(inv.id).then(done).catch(() => {})}>{t("together.acceptTime")}</button>}
              </div>
            );
          })}
          <h4>{t("together.newInvite")}</h4>
          <select className="ms-select" value={invItem} onChange={(e) => setInvItem(e.target.value)} style={{ marginBottom: 8 }}>
            <option value="">{t("together.newEvent")}</option>
            {visible.filter((i) => !i.parent_item_id).map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
          </select>
          {!invItem && <>
            <input className="ms-input" placeholder={t("field.title")} value={invTitle} onChange={(e) => setInvTitle(e.target.value)} style={{ marginBottom: 8 }} />
            <input className="ms-input" type="datetime-local" value={invWhen} onChange={(e) => setInvWhen(e.target.value)} style={{ marginBottom: 8 }} />
          </>}
          <button type="button" className="ms-btn small" disabled={!invItem && !invTitle.trim()} onClick={() => createInviteFromForm().catch(() => {})}>{t("common.add")}</button>
        </div>

        <div className="ms-card">
          <h3>{t("together.help")}</h3>
          {helps.map((h) => {
            const item = items.find((i) => i.id === h.item_id);
            const incoming = h.to_user === viewer && h.status === "pending";
            return (
              <div className="ms-row" key={h.id}>
                <div className="grow"><b>{item?.title ?? "…"}</b> <span className="ms-meta">{h.from_user} → {h.to_user} · {h.status}{h.message ? ` · ${h.message}` : ""}</span></div>
                {incoming && <>
                  <button type="button" className="ms-btn small" onClick={() => respondHelp(h.id, true).then(done).catch(() => {})}>{t("common.accept")}</button>
                  <button type="button" className="ms-btn ghost small" onClick={() => respondHelp(h.id, false).then(done).catch(() => {})}>{t("common.decline")}</button>
                </>}
              </div>
            );
          })}
          <h4>{t("together.tasksAssignedTo",)}</h4>
          {visible.filter((i) => i.assignee === viewer && !i.parent_item_id).slice(0, 6).map((i) => (
            <div className="ms-row" key={i.id}>
              <div className="grow">{i.title}</div>
              <input className="ms-input" style={{ maxWidth: 180 }} placeholder={t("together.helpMsgPh")} value={helpText[i.id] ?? ""} onChange={(e) => setHelpText({ ...helpText, [i.id]: e.target.value })} />
              <button type="button" className="ms-btn ghost small" onClick={() => createHelpRequest(i.id, viewer, other, helpText[i.id] ?? "").then(done).catch(() => {})}>{t("together.askHelp")}</button>
            </div>
          ))}
        </div>

        <div className="ms-card">
          <h3>{t("together.trips")}</h3>
          {trips.map((trip) => (
            <div className="ms-row" key={trip.id}>
              <div className="grow"><b>{trip.title}</b> <span className="ms-meta">{tripDest[trip.id] ?? ""}</span></div>
              <span className="ms-chip">{eur(tripSpent[trip.id] ?? 0)}</span>
              {tripLine.id === trip.id ? (
                <>
                  <input className="ms-input" style={{ maxWidth: 180 }} placeholder={t("together.checklistLine")} value={tripLine.text} onChange={(e) => setTripLine({ id: trip.id, text: e.target.value })} />
                  <button type="button" className="ms-btn small" disabled={!tripLine.text.trim()}
                    onClick={() => addChecklistItem(trip.id, tripLine.text.trim()).then(() => { setTripLine({ id: "", text: "" }); done(); }).catch(() => {})}>{t("common.add")}</button>
                  <button type="button" className="ms-btn ghost small" onClick={() => setTripLine({ id: "", text: "" })}>{t("common.cancel")}</button>
                </>
              ) : (
                <button type="button" className="ms-btn ghost small" aria-label={t("together.checklistLine")} onClick={() => setTripLine({ id: trip.id, text: "" })}>+ ✓</button>
              )}
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <input className="ms-input" style={{ maxWidth: 180 }} placeholder={t("field.title")} value={tripTitle} onChange={(e) => setTripTitle(e.target.value)} />
            <input className="ms-input" style={{ maxWidth: 150 }} placeholder={t("together.destination")} value={tripDestInput} onChange={(e) => setTripDestInput(e.target.value)} />
            <input className="ms-input" style={{ maxWidth: 120 }} type="number" min={0} step="0.01" placeholder="€" value={tripBudget} onChange={(e) => setTripBudget(e.target.value)} />
            <button type="button" className="ms-btn small" disabled={!tripTitle.trim()}
              onClick={() => createTrip({ title: tripTitle.trim(), destination: tripDestInput, budgetCents: tripBudget ? Math.round(Number(tripBudget) * 100) : null }).then(() => { setTripTitle(""); setTripDestInput(""); setTripBudget(""); done(); }).catch(() => {})}>{t("common.add")}</button>
          </div>
        </div>

        <div className="ms-card">
          <h3>{t("together.expenses")}</h3>
          {balances && (
            <p className="ms-meta">
              {t("who.sunshine")}: {eur(balances.sunshinePaid)} / {eur(balances.sunshineShare)} · {t("who.moonshine")}: {eur(balances.moonshinePaid)} / {eur(balances.moonshineShare)}
              {balances.whoOwes ? ` · ${balances.whoOwes} ${t("together.owesYou")} ${eur(balances.amountCents)}` : ` · ${t("together.settled")}`}
            </p>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="ms-input" style={{ maxWidth: 180 }} placeholder={t("field.title")} value={expTitle} onChange={(e) => setExpTitle(e.target.value)} />
            <input className="ms-input" style={{ maxWidth: 110 }} type="number" min={0} step="0.01" placeholder="€" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} />
            <select className="ms-select" style={{ maxWidth: 140 }} value={expPayer} onChange={(e) => setExpPayer(e.target.value)}>
              <option value="sunshine">sunshine</option><option value="moonshine">moonshine</option>
            </select>
            <select className="ms-select" style={{ maxWidth: 170 }} value={expTrip} onChange={(e) => setExpTrip(e.target.value)}>
              <option value="">{t("common.none")}</option>
              {trips.map((trip) => <option key={trip.id} value={trip.id}>{trip.title}</option>)}
            </select>
            <button type="button" className="ms-btn small" disabled={!expTitle.trim() || !expAmount}
              onClick={() => addSharedExpense(expTitle.trim(), Math.round(Number(expAmount) * 100), expPayer as "sunshine" | "moonshine", expTrip || null).then(() => { setExpTitle(""); setExpAmount(""); done(); }).catch(() => {})}>{t("common.add")}</button>
          </div>
        </div>
      </div>

      <div className="ms-card" style={{ marginTop: 14 }}>
        <h3>{t("together.weekly")}</h3>
        {wsStep === 0 ? (
          <>
            <p className="ms-meta">{t("together.weeklyHint")}</p>
            <button type="button" className="ms-btn small" onClick={() => setWsStep(1)}>{t("ws.start")}</button>
            {sessions.slice(0, 3).map((s, i) => <p className="ms-meta" key={i}>{s.date} — {s.notes}</p>)}
          </>
        ) : (
          <>
            <p><b>{steps[wsStep - 1]}</b></p>
            {wsStep === 1 && <p className="ms-meta">{upcoming.length} · {visible.filter((i) => i.due_at && new Date(i.due_at) < new Date()).length} {t("today.overdue")}</p>}
            {wsStep === 2 && <textarea className="ms-textarea" rows={3} value={wsAnswers.priorities} onChange={(e) => setWsAnswers({ ...wsAnswers, priorities: e.target.value })} />}
            {wsStep === 3 && <textarea className="ms-textarea" rows={3} value={wsAnswers.blockers} onChange={(e) => setWsAnswers({ ...wsAnswers, blockers: e.target.value })} />}
            {wsStep === 4 && <textarea className="ms-textarea" rows={3} value={wsAnswers.notes} onChange={(e) => setWsAnswers({ ...wsAnswers, notes: e.target.value })} />}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              {wsStep === 4 ? (
                <button type="button" className="ms-btn small" onClick={() => savePlanningSession(wsAnswers.notes || wsAnswers.priorities, { ...wsAnswers }).then(() => { setWsStep(0); setWsAnswers({ priorities: "", blockers: "", notes: "" }); done(); }).catch(() => {})}>{t("ws.finish")}</button>
              ) : (
                <button type="button" className="ms-btn small" onClick={() => setWsStep(wsStep + 1)}>{t("ws.next")}</button>
              )}
              <button type="button" className="ms-btn ghost small" onClick={() => setWsStep(0)}>{t("common.cancel")}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
