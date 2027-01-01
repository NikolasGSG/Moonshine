import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import "./App.css";
import { makeT, type Lang } from "./i18n";
import { initDb, getPreference, setPreference, isTauri } from "./lib/db";
import { getReminderPrefs, setReminderPrefs, listNotifications, markNotificationRead, markAllNotificationsRead, runReminders, DEFAULT_REMINDER_PREFS, type NotificationRow, type ReminderPrefs } from "./lib/reminders";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { register as registerShortcut, unregister as unregisterShortcut } from "@tauri-apps/plugin-global-shortcut";
import { enable as autostartEnable, disable as autostartDisable, isEnabled as autostartIsEnabled } from "@tauri-apps/plugin-autostart";
import OrgSettings from "./components/OrgSettings";
import Icon from "./components/Icons";
import sprigUrl from "./assets/design/pressed-sprig.svg";
import moonStripUrl from "./assets/design/moon-strip.svg";
import sealUrl from "./assets/design/wax-seal.svg";
import motifToday from "./assets/design/motif-today.svg";
import motifAdd from "./assets/design/motif-add.svg";
import motifCalendar from "./assets/design/motif-calendar.svg";
import motifTasks from "./assets/design/motif-tasks.svg";
import motifProjects from "./assets/design/motif-projects.svg";
import motifSchool from "./assets/design/motif-school.svg";
import motifLife from "./assets/design/motif-life.svg";
import motifTogether from "./assets/design/motif-together.svg";
import motifSettings from "./assets/design/motif-settings.svg";

const MOTIFS: Record<string, string> = {
  today: motifToday, add: motifAdd, calendar: motifCalendar, tasks: motifTasks,
  projects: motifProjects, school: motifSchool, life: motifLife, together: motifTogether, settings: motifSettings,
};
import AddItem from "./components/AddItem";
import TasksView from "./components/TasksView";
import CalendarView from "./components/CalendarView";
import TodayView from "./components/TodayView";
import TogetherView from "./components/TogetherView";
import LifeView from "./components/LifeView";
const ProjectsView = lazy(() => import("./components/ProjectsView"));
const SchoolView = lazy(() => import("./components/SchoolView"));
const PlannerView = lazy(() => import("./components/PlannerView"));
import SettingsData from "./components/SettingsData";
import { searchItems, type ItemRow } from "./lib/items";
import { maybeAutoSync } from "./lib/sync";

/* M0 mockups: sample data only, nothing is saved. All interface text goes
   through t() (src/i18n.ts); sample titles below are example user content. */

type Section = "today" | "add" | "calendar" | "tasks" | "projects" | "school" | "life" | "together" | "settings";
type ThemeMode = "light" | "dark" | "custom";
type T = (key: string) => string;

const SECTIONS: { id: Section; icon: string }[] = [
  { id: "today", icon: "⌂" },
  { id: "add", icon: "+" },
  { id: "calendar", icon: "▦" },
  { id: "tasks", icon: "✓" },
  { id: "projects", icon: "◆" },
  { id: "school", icon: "A+" },
  { id: "life", icon: "♥" },
  { id: "together", icon: "∞" },
  { id: "settings", icon: "⚙" },
];

type ThemeVars = Record<string, string>;
const LIGHT: ThemeVars = { "--ms-bg": "#EFE7FA", "--ms-surface": "#FBF3E4", "--ms-surface2": "#F3EAFB", "--ms-ink": "#33155C", "--ms-muted": "#66508C", "--ms-primary": "#7738A8", "--ms-primary2": "#9D6BC9", "--ms-deep": "#33155C", "--ms-line": "#CBB6E8" };
const DARK: ThemeVars = { "--ms-bg": "#241040", "--ms-surface": "#33155C", "--ms-surface2": "#3D1A63", "--ms-ink": "#F3E9FF", "--ms-muted": "#B49ADB", "--ms-primary": "#A87AD6", "--ms-primary2": "#9D6BC9", "--ms-deep": "#F3E9FF", "--ms-line": "#6D45A3" };
const ACCENTS = ["#7738A8", "#55247E", "#9D6BC9", "#33155C", "#B99BD9"];

const SAMPLE_TASKS = [
  { id: "t1", time: "09:00", title: "Write project brief (Portfolio site)", who: "sunshine", pri: "p1" },
  { id: "t2", time: "11:30", title: "Revise statistics notes, ch. 4", who: "moonshine", pri: "p2" },
  { id: "t3", time: "14:00", title: "Call client about invoice", who: "sunshine", pri: "p2" },
  { id: "t4", time: "18:30", title: "Buy train tickets for the trip", who: "both", pri: "" },
];

function Who({ name }: { name: string }) {
  return (
    <span className="ms-who">
      <span className={"ms-avatar" + (name === "moonshine" ? " alt" : "")}>{name.slice(0, 1).toUpperCase()}</span>
      {name}
    </span>
  );
}

function CheckRow({ id, checked, onToggle, children }: { id: string; checked: boolean; onToggle: (id: string) => void; children: React.ReactNode }) {
  return (
    <div className="ms-row">
      <button type="button" className={"ms-check" + (checked ? " on" : "")} onClick={() => onToggle(id)} aria-label="toggle">
        {checked ? "✓" : ""}
      </button>
      <div className={"grow" + (checked ? " done-text" : "")}>{children}</div>
    </div>
  );
}

const PARAMS = new URLSearchParams(window.location.search);
function param(name: string, fallback: string) {
  return PARAMS.get(name) || fallback;
}

export default function App() {
  const [lang, setLang] = useState<Lang>(param("lang", "en") === "pt" ? "pt" : "en");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [section, setSection] = useState<Section>(() => {
    const s = param("section", "today");
    return SECTIONS.some((x) => x.id === s) ? (s as Section) : "today";
  });
  const [phoneMode, setPhoneMode] = useState(false); // mockup phone preview removed from the shipped UI (AUDIT F-17)
  const [phoneTab, setPhoneTab] = useState<"today" | "add" | "tasks">(() => {
    const s = param("phonetab", "today");
    return s === "add" || s === "tasks" ? s : "today";
  });
  const [addType, setAddType] = useState("type.task");
  const [checked, setChecked] = useState<Record<string, boolean>>({ t3: false });
  const [search, setSearch] = useState("");
  const [showInbox, setShowInbox] = useState(false);

  const t = useMemo<T>(() => makeT(lang), [lang]);

  const [dbStatus, setDbStatus] = useState<"init" | "ready" | "preview">("init");
  useEffect(() => {
    initDb().then(() => setDbStatus("ready")).catch(() => setDbStatus("preview"));
  }, []);

  const [menuOrder, setMenuOrder] = useState<string[]>(() => SECTIONS.map((s) => s.id));
  const [menuHidden, setMenuHidden] = useState<string[]>([]);
  const saveMenu = (order: string[], hidden: string[]) => {
    setMenuOrder(order); setMenuHidden(hidden);
    if (dbStatus === "ready") setPreference("menu_layout", { order, hidden }).catch(() => {});
  };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [presetParentId, setPresetParentId] = useState<string | null>(null);
  const [presetStart, setPresetStart] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [customColors, setCustomColors] = useState<Record<string, string>>({ ...LIGHT });
  const [passMark, setPassMark] = useState<number | null>(null);
  const [passInput, setPassInput] = useState("");
  const [searchResults, setSearchResults] = useState<ItemRow[] | null>(null);
  const [inboxItems, setInboxItems] = useState<NotificationRow[]>([]);
  const [reminderPrefs, setReminderPrefsState] = useState<ReminderPrefs>(DEFAULT_REMINDER_PREFS);
  const [autostartOn, setAutostartOn] = useState(false);

  const updateReminderPrefs = (next: ReminderPrefs) => {
    setReminderPrefsState(next);
    setReminderPrefs(next).catch(() => {});
  };
  const loadInbox = () => {
    if (dbStatus !== "ready") return;
    listNotifications("sunshine").then(setInboxItems).catch(() => setInboxItems([]));
  };

  useEffect(() => {
    if (dbStatus !== "ready") return;
    loadInbox();
    runReminders().then((n) => { if (n > 0) { setRefreshKey((k) => k + 1); loadInbox(); } }).catch(() => {});
    const id = setInterval(() => {
      runReminders().then((n) => { if (n > 0) setRefreshKey((k) => k + 1); }).catch(() => {});
      loadInbox();
    }, 60000);
    return () => clearInterval(id);
  }, [dbStatus, refreshKey]);

  useEffect(() => {
    if (dbStatus !== "ready" || !isTauri()) return;
    let cancelled = false;
    (async () => {
      try {
        const on = await autostartIsEnabled();
        if (!cancelled) setAutostartOn(on);
      } catch { /* ignore */ }
      try {
        await registerShortcut("CmdOrCtrl+Shift+M", async () => {
          const w = getCurrentWindow();
          const visible = await w.isVisible();
          if (visible) await w.hide(); else await w.show();
        });
      } catch { /* shortcut conflict: ignore */ }
    })();
    return () => { cancelled = true; unregisterShortcut("CmdOrCtrl+Shift+M").catch(() => {}); };
  }, [dbStatus]);

  const changeLang = (l: Lang) => {
    setLang(l);
    if (dbStatus === "ready") setPreference("locale", l).catch(() => {});
  };
  const changeThemeMode = (m: ThemeMode) => {
    setTheme(m);
    if (dbStatus === "ready") setPreference("theme", { mode: m, custom: customColors }).catch(() => {});
  };
  const changeCustomColor = (varName: string, hex: string) => {
    const next = { ...customColors, [varName]: hex };
    setCustomColors(next);
    if (dbStatus === "ready") setPreference("theme", { mode: theme, custom: next }).catch(() => {});
  };
  const savePassMark = (raw: string) => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 20) return;
    setPassMark(n);
    if (dbStatus === "ready") setPreference("pass_mark", n).catch(() => {});
  };

  useEffect(() => {
    if (dbStatus !== "ready") return;
    (async () => {
      try {
        const themePref = await getPreference<{ mode: ThemeMode; custom: Record<string, string> }>("theme");
        if (themePref) { setTheme(themePref.mode); if (themePref.custom) setCustomColors({ ...LIGHT, ...themePref.custom }); }
        if (!PARAMS.get("lang")) {
          const locale = await getPreference<Lang>("locale");
          if (locale === "en" || locale === "pt") setLang(locale);
        }
        const pm = await getPreference<number>("pass_mark");
        if (typeof pm === "number") setPassMark(pm);
        setReminderPrefsState(await getReminderPrefs());
        const ml = await getPreference<{ order: string[]; hidden: string[] }>("menu_layout").catch(() => null);
        if (ml && Array.isArray(ml.order)) {
          const valid = ml.order.filter((id) => SECTIONS.some((s) => s.id === id));
          setMenuOrder([...valid, ...SECTIONS.map((s) => s.id).filter((id) => !valid.includes(id))]);
          setMenuHidden(Array.isArray(ml.hidden) ? ml.hidden : []);
        }
        // Weekly automatic backup (F-16): export at most once a week.
        try {
          const lastAuto = await getPreference<string>("last_auto_backup").catch(() => null);
          const due = !lastAuto || Date.now() - new Date(lastAuto).getTime() > 7 * 86400000;
          if (due) {
            const { exportBackup, downloadBackup } = await import("./lib/backup");
            downloadBackup(await exportBackup());
            await setPreference("last_auto_backup", new Date().toISOString());
          }
        } catch { /* manual export remains available */ }
        maybeAutoSync().then((r) => { if (r) setRefreshKey((k) => k + 1); }).catch(() => {});
      } catch { /* keep defaults */ }
    })();
  }, [dbStatus]);

  useEffect(() => {
    if (dbStatus !== "ready" || !search.trim()) { setSearchResults(null); return; }
    let alive = true;
    searchItems(search).then((r) => { if (alive) setSearchResults(r); }).catch(() => { if (alive) setSearchResults([]); });
    return () => { alive = false; };
  }, [search, dbStatus, refreshKey]);

  const openEdit = (id: string) => { setEditingId(id); setPresetParentId(null); setPresetStart(null); setSection("add"); setPhoneMode(false); };
  const addSubtask = (parentId: string) => { setEditingId(null); setPresetParentId(parentId); setPresetStart(null); setSection("add"); setPhoneMode(false); };
  const slotClick = (iso: string) => { setEditingId(null); setPresetParentId(null); setPresetStart(iso); setSection("add"); setPhoneMode(false); };
  const afterSaved = () => { setRefreshKey((k) => k + 1); setEditingId(null); setPresetParentId(null); setPresetStart(null); setSection("tasks"); };

  const vars: ThemeVars =
    theme === "dark" ? DARK : theme === "custom"
      ? (dbStatus === "ready" ? { ...LIGHT, ...customColors } : { ...LIGHT, "--ms-primary": accent, "--ms-primary2": accent })
      : LIGHT;

  const toggle = (id: string) => setChecked((c) => ({ ...c, [id]: !c[id] }));

  const taskList = (prefix: string) => (
    <div>
      {SAMPLE_TASKS.map((task) => (
        <CheckRow key={prefix + task.id} id={prefix + task.id} checked={!!checked[prefix + task.id]} onToggle={toggle}>
          <span className="ms-time">{task.time}</span> {task.title}{" "}
          {task.pri && <span className={"ms-chip " + task.pri}>{task.pri === "p1" ? "P1" : "P2"}</span>}
          <span className="ms-meta"> · <Who name={task.who === "both" ? "sunshine" : task.who} /></span>
        </CheckRow>
      ))}
    </div>
  );

  const addForm = (compact: boolean) => (
    <div>
      <div className="ms-field">
        <label>{t("add.type")}</label>
        <div>
          {["type.task", "type.event", "type.assignment", "type.exam", "type.habit", "type.bill", "type.note", "type.deadline"].map((k) => (
            <button key={k} type="button" onClick={() => setAddType(k)} className={"ms-chip" + (addType === k ? " p2" : "")} style={{ cursor: "pointer", border: "none" }}>
              {t(k)}
            </button>
          ))}
        </div>
      </div>
      <div className="ms-formgrid">
        <div className="ms-field"><label>{t("field.title")}</label><input className="ms-input" placeholder={t("field.title")} /></div>
        <div className="ms-field"><label>{t("field.when")}</label><input className="ms-input" type="datetime-local" defaultValue="2026-12-28T09:00" /></div>
        {!compact && <div className="ms-field"><label>{t("field.estimate")}</label><input className="ms-input" placeholder={"45 " + t("field.minutes")} /></div>}
        {!compact && (
          <>
            <div className="ms-field"><label>{t("field.space")}</label>
              <select className="ms-select"><option>Work</option><option>School</option><option>Personal</option></select></div>
            <div className="ms-field"><label>{t("field.folder")}</label>
              <select className="ms-select"><option>Projects / Clients</option><option>University</option><option>Home</option></select></div>
            <div className="ms-field"><label>{t("field.tags")}</label><input className="ms-input" placeholder="urgent, uni" /></div>
            <div className="ms-field"><label>{t("field.priority")}</label>
              <select className="ms-select"><option>P1</option><option>P2</option><option>P3</option></select></div>
          </>
        )}
      </div>
      <div className="ms-field">
        <label>{t("privacy.label")}</label>
        <div className="ms-seg">
          <button type="button" className="active">{t("common.free")}</button>
          <button type="button">{t("common.busy")}</button>
          <button type="button">{t("common.private")}</button>
        </div>
        <div style={{ marginTop: 8 }}><Who name="sunshine" />&nbsp; <Who name="moonshine" />&nbsp; <span className="ms-meta">{t("field.both")}</span></div>
      </div>
      <button type="button" className="ms-btn">{t("add.save")}</button>
    </div>
  );

  const screens: Record<Section, React.ReactNode> = {
    today: (
      <div>
        <h1 className="ms-h1">{t("today.greeting")}, sunshine</h1>
        <p className="ms-sub">{t("app.tagline")}</p>
        <div className="ms-grid">
          <div className="ms-card"><h3>{t("today.next")}</h3>{taskList("d")}</div>
          <div className="ms-card">
            <h3>{t("today.now")}</h3>
            <div className="ms-row"><div className="grow">30-min revision burst — fits before 11:30 <span className="ms-chip ok">now</span></div></div>
            <div className="ms-row"><div className="grow">Reply to client email <span className="ms-meta">· 10 min · low energy</span></div></div>
            <div className="ms-row"><div className="grow">Water the plants <span className="ms-chip">{t("tasks.done")}</span></div></div>
          </div>
          <div className="ms-card">
            <h3>{t("today.routines")}</h3>
            <CheckRow id="r1" checked={!!checked.r1} onToggle={toggle}>Morning — plan the day (10 min)</CheckRow>
            <CheckRow id="r2" checked={!!checked.r2} onToggle={toggle}>Evening — quick review (10 min)</CheckRow>
            <CheckRow id="r3" checked={!!checked.r3} onToggle={toggle}>Weekly review — Sunday</CheckRow>
          </div>
          <div className="ms-card">
            <h3>{t("today.free")}</h3>
            <p className="ms-meta">sunshine</p>
            <div style={{ display: "flex", height: 18, borderRadius: 9, overflow: "hidden", border: "1px solid var(--ms-line)" }}>
              <div style={{ width: "35%", background: "var(--ms-primary)" }} /><div style={{ flex: 1, background: "var(--ms-surface2)" }} /><div style={{ width: "20%", background: "var(--ms-primary2)" }} />
            </div>
            <p className="ms-meta">moonshine · 3h {t("common.free")} · 1h {t("common.busy")}</p>
            <h3 style={{ marginTop: 14 }}>{t("today.deadlines")}</h3>
            <div className="ms-row"><div className="grow">Statistics assignment <span className="ms-chip warn">2d</span></div></div>
            <div className="ms-row"><div className="grow">Electricity bill <span className="ms-meta">€48.20</span></div></div>
          </div>
        </div>
      </div>
    ),
    add: (
      <div>
        <h1 className="ms-h1">{t("add.title")}</h1>
        <p className="ms-sub">{t("add.details")} · {t("add.organisation")}</p>
        <div className="ms-card">{addForm(false)}</div>
      </div>
    ),
    calendar: (
      <div>
        <h1 className="ms-h1">{t("nav.calendar")}</h1>
        <p className="ms-sub">{t("calendar.blocking")}: drag a task onto a free slot.</p>
        <div className="ms-seg" style={{ marginBottom: 14 }}>
          <button type="button">{t("calendar.day")}</button><button type="button" className="active">{t("calendar.week")}</button>
          <button type="button">{t("calendar.month")}</button><button type="button">{t("calendar.agenda")}</button><button type="button">{t("calendar.timetable")}</button><button type="button">{t("calendar.blocking")}</button>
        </div>
        <div className="ms-card">
          <div className="ms-calgrid">
            {["Mon 21", "Tue 22", "Wed 23", "Thu 24", "Fri 25", "Sat 26", "Sun 27"].map((d, i) => (
              <div key={d} className={"ms-calcell" + (i === 6 ? " today" : "")}>
                <b>{d}</b>
                {i === 0 && <span className="ev">09:00 Class</span>}
                {i === 2 && <span className="ev">18:00 Dinner</span>}
                {i === 4 && <span className="ev">10:00 Shift</span>}
                {i === 6 && <span className="ev">Trip planning</span>}
              </div>
            ))}
          </div>
          <p className="ms-note" style={{ marginTop: 10 }}>{t("calendar.timetable")}: Statistics — Mon/Wed 09:00 · Work shift — Fri 10:00 (recurring)</p>
        </div>
      </div>
    ),
    tasks: (
      <div>
        <h1 className="ms-h1">{t("nav.tasks")}</h1>
        <div className="ms-seg" style={{ marginBottom: 14 }}>
          <button type="button" className="active">{t("tasks.list")}</button><button type="button">{t("tasks.kanban")}</button>
          <button type="button">{t("tasks.timeline")}</button><button type="button">{t("tasks.deps")}</button>
        </div>
        <div className="ms-grid2">
          <div className="ms-card">{taskList("x")}</div>
          <div className="ms-card">
            <h3>{t("tasks.deps")}</h3>
            <div className="ms-row"><div className="grow">"Send final files" waits for "Client approves draft"</div><span className="ms-chip warn">blocked</span></div>
            <div className="ms-row"><div className="grow">"Book flights" waits for "Confirm dates"</div><span className="ms-chip ok">ready</span></div>
            <p className="ms-note">{t("tasks.timeline")}: milestones and due dates across the week.</p>
          </div>
        </div>
        <div className="ms-kanban" style={{ marginTop: 16 }}>
          <div className="col"><b>To do</b><div className="kcard">Write brief</div><div className="kcard">Book tickets</div></div>
          <div className="col"><b>Doing</b><div className="kcard">Revise statistics</div></div>
          <div className="col"><b>{t("tasks.done")}</b><div className="kcard done-text">Send invoice #12</div></div>
        </div>
      </div>
    ),
    projects: (
      <div>
        <h1 className="ms-h1">{t("nav.projects")}</h1>
        <div className="ms-grid2">
          <div className="ms-card">
            <h3>Portfolio site — Client: Ana</h3>
            <span className="ms-chip ok">{t("projects.health")}: on track</span><span className="ms-chip">Work</span>
            <div className="ms-bar" style={{ margin: "10px 0" }}><div style={{ width: "60%" }} /></div>
            <p><b>{t("projects.nextStep")}:</b> send homepage draft for approval</p>
            <p className="ms-meta"><b>{t("projects.brief")}:</b> Goal — portfolio with contact form. Done = approved on phone + desktop.</p>
            <p className="ms-meta"><b>{t("projects.blockers")}:</b> waiting on client for photos</p>
            <p className="ms-meta"><b>{t("projects.timeBudget")}:</b> 6h / 10h · <b>{t("projects.costs")}:</b> €0 / €600</p>
            <p className="ms-note"><b>{t("projects.journal")}:</b> Finished structure; palette approved.</p>
          </div>
          <div className="ms-card">
            <h3>Side project — Garden planner</h3>
            <span className="ms-chip warn">{t("projects.health")}: at risk — no update in 9 days</span>
            <div className="ms-bar" style={{ margin: "10px 0" }}><div style={{ width: "25%", background: "var(--ms-warn)" }} /></div>
            <p><b>{t("projects.nextStep")}:</b> pick the first plant list</p>
            <p className="ms-meta"><b>{t("projects.brief")}:</b> Goal — track watering. Done = reminders work every day.</p>
          </div>
        </div>
      </div>
    ),
    school: (
      <div>
        <h1 className="ms-h1">{t("nav.school")}</h1>
        <div className="ms-grid">
          <div className="ms-card">
            <h3>{t("school.exams")}</h3>
            <div className="ms-row"><div className="grow">Statistics exam</div><span className="ms-chip warn">in 12 days</span></div>
            <div className="ms-row"><div className="grow">Databases assignment</div><span className="ms-chip">in 4 days</span></div>
          </div>
          <div className="ms-card">
            <h3>{t("school.grades")}</h3>
            <table className="ms-table"><thead><tr><th>Subject</th><th>{t("field.weight")}</th><th>{t("field.grade")}</th></tr></thead>
              <tbody>
                <tr><td>Statistics</td><td>40%</td><td><b>14</b></td></tr>
                <tr><td>Databases</td><td>60%</td><td>—</td></tr>
                <tr><td>Networks</td><td>100%</td><td><b>17</b></td></tr>
              </tbody></table>
            <p className="ms-meta">Weighted average: 15.8 · pass mark: 10</p>
          </div>
          <div className="ms-card">
            <h3>{t("school.attendance")} · {t("school.study")}</h3>
            <div className="ms-row"><div className="grow">Statistics (this week)</div><span className="ms-chip ok">4/4</span></div>
            <div className="ms-row"><div className="grow">Revision: probability — Tue 19:00, 45 min</div></div>
            <div className="ms-row"><div className="grow">Revision: past papers — Thu 20:00, 60 min</div></div>
          </div>
        </div>
      </div>
    ),
    life: (
      <div>
        <h1 className="ms-h1">{t("nav.life")}</h1>
        <div className="ms-grid">
          <div className="ms-card">
            <h3>{t("life.habits")}</h3>
            {["Read 20 minutes", "Walk after lunch", "No phone in bed"].map((h, i) => (
              <div className="ms-row" key={h}><div className="grow">{h}</div>
                <div className="ms-dots">{[0, 1, 2, 3, 4, 5, 6].map((d) => <span key={d} className={"ms-dot" + ((d + i) % 3 !== 0 ? " on" : "")} />)}</div></div>
            ))}
          </div>
          <div className="ms-card">
            <h3>{t("life.checklists")}</h3>
            <CheckRow id="s1" checked={!!checked.s1} onToggle={toggle}>Milk</CheckRow>
            <CheckRow id="s2" checked={!!checked.s2} onToggle={toggle}>Eggs</CheckRow>
            <CheckRow id="s3" checked={!!checked.s3} onToggle={toggle}>Rice</CheckRow>
          </div>
          <div className="ms-card">
            <h3>{t("life.bills")}</h3>
            <table className="ms-table"><tbody>
              <tr><td>Electricity</td><td>€48.20</td><td><span className="ms-chip warn">2d</span></td></tr>
              <tr><td>Internet</td><td>€29.99</td><td><span className="ms-chip">12d</span></td></tr>
            </tbody></table>
            <h3 style={{ marginTop: 14 }}>{t("life.goals")}</h3>
            <div className="ms-row"><div className="grow">Read 12 books this year</div><span className="ms-chip ok">8/12</span></div>
          </div>
        </div>
      </div>
    ),
    together: (
      <div>
        <h1 className="ms-h1">{t("nav.together")}</h1>
        <div className="ms-grid">
          <div className="ms-card">
            <h3>{t("together.freetime")}</h3>
            <div className="ms-row"><div className="grow"><Who name="sunshine" /></div><span className="ms-chip ok">Sat 10–13, 16–20</span></div>
            <div className="ms-row"><div className="grow"><Who name="moonshine" /></div><span className="ms-chip ok">Sat 11–14, 17–21</span></div>
            <p className="ms-meta">Overlap: Saturday 11–13 and 17–20</p>
          </div>
          <div className="ms-card">
            <h3>{t("together.invites")}</h3>
            <p><Who name="moonshine" /> invited you: <b>Dinner Saturday 19:00</b></p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="ms-btn small">{t("common.accept")}</button>
              <button type="button" className="ms-btn small ghost">{t("common.decline")}</button>
              <button type="button" className="ms-btn small ghost">{t("common.propose")}</button>
            </div>
            <p className="ms-meta" style={{ marginTop: 10 }}><b>{t("together.weekly")}:</b> Sunday 18:00 — plan the week together.</p>
          </div>
          <div className="ms-card">
            <h3>{t("together.expenses")}</h3>
            <table className="ms-table"><tbody>
              <tr><td>Groceries</td><td>€32.40</td><td>sunshine paid</td></tr>
              <tr><td>Train tickets</td><td>€58.00</td><td>moonshine paid</td></tr>
            </tbody></table>
            <p className="ms-meta">Net: moonshine owes sunshine €12.80</p>
          </div>
        </div>
      </div>
    ),
    settings: (
      <div>
        <h1 className="ms-h1">{t("nav.settings")}</h1>
        <div className="ms-grid">
          {dbStatus === "ready" && <OrgSettings t={t} lang={lang} />}
          {dbStatus === "ready" && <SettingsData t={t} lang={lang} onChanged={() => setRefreshKey((k) => k + 1)} />}
          <div className="ms-card">
            <h3>{t("settings.appearance")}</h3>
            <div className="ms-seg">
              {(["light", "dark", "custom"] as ThemeMode[]).map((m) => (
                <button key={m} type="button" className={theme === m ? "active" : ""} onClick={() => changeThemeMode(m)}>{t("settings.theme." + m)}</button>
              ))}
            </div>
            {theme === "custom" && dbStatus === "ready" && (
              <div style={{ marginTop: 12 }} className="ms-formgrid">
                {([["--ms-bg", "theme.el.bg"], ["--ms-surface", "theme.el.surface"], ["--ms-surface2", "theme.el.surface2"], ["--ms-ink", "theme.el.ink"], ["--ms-muted", "theme.el.muted"], ["--ms-primary", "theme.el.primary"], ["--ms-primary2", "theme.el.primary2"], ["--ms-deep", "theme.el.deep"], ["--ms-line", "theme.el.line"]] as const).map(([varName, key]) => (
                  <div className="ms-field" key={varName}>
                    <label>{t(key)}</label>
                    <input type="color" value={customColors[varName] ?? LIGHT[varName] ?? "#6d28d9"} onChange={(e) => changeCustomColor(varName, e.target.value)} />
                  </div>
                ))}
              </div>
            )}
            {theme === "custom" && dbStatus !== "ready" && (
              <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
                {ACCENTS.map((c) => (
                  <button key={c} type="button" aria-label={c} className={"ms-swatch" + (accent === c ? " active" : "")} style={{ background: c }} onClick={() => setAccent(c)} />
                ))}
              </div>
            )}
            <h3 style={{ marginTop: 16 }}>{t("settings.language")}</h3>
            <div className="ms-langbtns">
              <button type="button" className={lang === "en" ? "active" : ""} onClick={() => changeLang("en")}>English</button>
              <button type="button" className={lang === "pt" ? "active" : ""} onClick={() => changeLang("pt")}>Português</button>
            </div>
            {dbStatus === "ready" && (
              <div className="ms-field" style={{ marginTop: 14 }}>
                <label>{t("settings.passmark")}</label>
                <input className="ms-input" type="number" min={0} max={20} step="any" value={passMark ?? ""} onChange={(e) => savePassMark(e.target.value)} />
              </div>
            )}
          </div>
          <div className="ms-card">
            <h3>{t("settings.reminders")}</h3>
            {dbStatus === "ready" ? (
              <>
                <div className="ms-formgrid">
                  <div className="ms-field"><label>{t("settings.quietStart")}</label>
                    <input className="ms-input" type="time" value={reminderPrefs.quiet?.start ?? "23:00"} disabled={!reminderPrefs.quiet}
                      onChange={(e) => updateReminderPrefs({ ...reminderPrefs, quiet: { start: e.target.value, end: reminderPrefs.quiet?.end ?? "08:00" } })} /></div>
                  <div className="ms-field"><label>{t("settings.quietEnd")}</label>
                    <input className="ms-input" type="time" value={reminderPrefs.quiet?.end ?? "08:00"} disabled={!reminderPrefs.quiet}
                      onChange={(e) => updateReminderPrefs({ ...reminderPrefs, quiet: { start: reminderPrefs.quiet?.start ?? "23:00", end: e.target.value } })} /></div>
                  <div className="ms-field"><label>{t("settings.dailySummary")}</label>
                    <input className="ms-input" type="time" value={reminderPrefs.dailySummary ?? ""} onChange={(e) => updateReminderPrefs({ ...reminderPrefs, dailySummary: e.target.value || null })} /></div>
                </div>
                <label style={{ display: "block", marginBottom: 10 }}>
                  <input type="checkbox" checked={!reminderPrefs.quiet}
                    onChange={(e) => updateReminderPrefs({ ...reminderPrefs, quiet: e.target.checked ? null : { start: "23:00", end: "08:00" } })} /> {t("settings.noQuiet")}
                </label>
                <div className="ms-field"><label>{t("settings.triggers")}</label>
                  <div>{[15, 60, 1440, 10080].map((m) => (
                    <label key={m} style={{ marginRight: 12 }}>
                      <input type="checkbox" checked={reminderPrefs.triggers.includes(m)}
                        onChange={(e) => updateReminderPrefs({ ...reminderPrefs, triggers: e.target.checked ? [...reminderPrefs.triggers, m].sort((a, b) => b - a) : reminderPrefs.triggers.filter((x) => x !== m) })} /> {m}m
                    </label>
                  ))}</div></div>
                {isTauri() && (
                  <label style={{ display: "block" }}>
                    <input type="checkbox" checked={autostartOn}
                      onChange={(e) => {
                        const on = e.target.checked;
                        setAutostartOn(on);
                        (on ? autostartEnable() : autostartDisable()).catch(() => setAutostartOn(!on));
                      }} /> {t("settings.autostart")}
                  </label>
                )}
              </>
            ) : (
              <>
                <div className="ms-field"><label>{t("settings.quiet")}</label><input className="ms-input" defaultValue="23:00 – 08:00" /></div>
                <div className="ms-field"><label>{t("settings.dailySummary")}</label><input className="ms-input" type="time" defaultValue="08:00" /></div>
                <div className="ms-field"><label>{t("settings.types")}</label>
                  <div><span className="ms-chip">Task</span><span className="ms-chip">Event</span><span className="ms-chip">Assignment</span></div></div>
              </>
            )}
          </div>
          <div className="ms-card">
            <h3>{t("settings.menu")}</h3>
            {dbStatus === "ready" ? (
              <>
                {menuOrder.map((id, idx) => (
                  <div className="ms-row" key={id}>
                    <div className="grow" style={{ opacity: menuHidden.includes(id) ? 0.45 : 1 }}>{t("nav." + id)}</div>
                    <button type="button" className="ms-btn ghost small" disabled={idx === 0}
                      onClick={() => { const next = [...menuOrder]; [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]; saveMenu(next, menuHidden); }}>↑</button>
                    <button type="button" className="ms-btn ghost small" disabled={idx === menuOrder.length - 1}
                      onClick={() => { const next = [...menuOrder]; [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]]; saveMenu(next, menuHidden); }}>↓</button>
                    <button type="button" className="ms-btn ghost small"
                      onClick={() => saveMenu(menuOrder, menuHidden.includes(id) ? menuHidden.filter((x) => x !== id) : [...menuHidden, id])}>
                      {menuHidden.includes(id) ? "—" : "✓"}
                    </button>
                  </div>
                ))}
                <button type="button" className="ms-btn ghost small" style={{ marginTop: 10 }}
                  onClick={() => saveMenu(SECTIONS.map((s) => s.id), [])}>{t("common.reset")}</button>
              </>
            ) : (
              <>
                {SECTIONS.map((s) => (
                  <div className="ms-row" key={s.id}><div className="grow">{t("nav." + s.id)}</div><span className="ms-chip ok">on</span></div>
                ))}
                <button type="button" className="ms-btn ghost small" style={{ marginTop: 10 }}>{t("common.reset")}</button>
              </>
            )}
          </div>
          {dbStatus !== "ready" && (
          <div className="ms-card">
            <h3>{t("settings.backup")}</h3>
            <p className="ms-meta">Automatic weekly export to this Mac + manual export. Restore into an empty project to test.</p>
            <button type="button" className="ms-btn">{t("settings.exportNow")}</button>
            <p className="ms-note" style={{ marginTop: 8 }}>{t("common.edit")}: {t("field.space")} · {t("field.folder")} · {t("field.tags")}</p>
          </div>
          )}
        </div>
      </div>
    ),
  };

  if (dbStatus === "ready") {
    screens.today = (
      <div>
        <h1 className="ms-h1">{t("today.greeting")}, sunshine</h1>
        <p className="ms-sub">{t("app.tagline")}</p>
        <TodayView t={t} lang={lang} onEdit={openEdit} refreshKey={refreshKey} />
        <Suspense fallback={null}><PlannerView t={t} lang={lang} refreshKey={refreshKey} onChanged={() => setRefreshKey((k) => k + 1)} /></Suspense>
      </div>
    );
    screens.add = (
      <div>
        <h1 className="ms-h1">{editingId ? t("common.edit") : t("add.title")}</h1>
        <p className="ms-sub">{t("add.details")} · {t("add.organisation")}</p>
        <AddItem t={t} lang={lang} editingId={editingId} presetParentId={presetParentId} presetStart={presetStart} onSaved={afterSaved} onCancelEdit={() => { setEditingId(null); setSection("tasks"); }} />
      </div>
    );
    screens.tasks = (
      <div>
        <h1 className="ms-h1">{t("nav.tasks")}</h1>
        <TasksView t={t} lang={lang} onEdit={openEdit} onAddSubtask={addSubtask} refreshKey={refreshKey} />
      </div>
    );
    screens.calendar = (
      <div>
        <h1 className="ms-h1">{t("nav.calendar")}</h1>
        <CalendarView t={t} lang={lang} onEdit={openEdit} onSlotClick={slotClick} refreshKey={refreshKey} />
      </div>
    );
    screens.together = (
      <div>
        <h1 className="ms-h1">{t("nav.together")}</h1>
        <TogetherView t={t} lang={lang} refreshKey={refreshKey} onChanged={() => setRefreshKey((k) => k + 1)} />
      </div>
    );
    screens.projects = (
      <div>
        <h1 className="ms-h1">{t("nav.projects")}</h1>
        <Suspense fallback={null}><ProjectsView t={t} lang={lang} refreshKey={refreshKey} /></Suspense>
      </div>
    );
    screens.school = (
      <div>
        <h1 className="ms-h1">{t("nav.school")}</h1>
        <Suspense fallback={null}><SchoolView t={t} lang={lang} onEdit={openEdit} refreshKey={refreshKey} /></Suspense>
      </div>
    );
    screens.life = (
      <div>
        <h1 className="ms-h1">{t("nav.life")}</h1>
        <LifeView t={t} lang={lang} refreshKey={refreshKey} onChanged={() => setRefreshKey((k) => k + 1)} />
      </div>
    );
  }

  const realPhoneScreen =
    phoneTab === "today" ? (
      <TodayView t={t} lang={lang} onEdit={openEdit} refreshKey={refreshKey} />
    ) : phoneTab === "add" ? (
      <AddItem t={t} lang={lang} editingId={editingId} presetParentId={presetParentId} presetStart={presetStart} onSaved={afterSaved} />
    ) : (
      <TasksView t={t} lang={lang} onEdit={openEdit} onAddSubtask={addSubtask} refreshKey={refreshKey} />
    );

  const phoneScreen =
    dbStatus === "ready" ? realPhoneScreen : phoneTab === "today" ? (
      <div>
        <h2 style={{ marginTop: 2 }}>{t("today.greeting")}, sunshine</h2>
        <div className="ms-card plain" style={{ marginBottom: 12 }}><h3>{t("today.next")}</h3>{taskList("p")}</div>
        <div className="ms-card plain"><h3>{t("today.deadlines")}</h3>
          <div className="ms-row"><div className="grow">Statistics assignment <span className="ms-chip warn">2d</span></div></div>
          <div className="ms-row"><div className="grow">Electricity bill €48.20</div></div>
        </div>
      </div>
    ) : phoneTab === "add" ? (
      <div><h2 style={{ marginTop: 2 }}>{t("add.title")}</h2><div className="ms-card plain">{addForm(true)}</div></div>
    ) : (
      <div><h2 style={{ marginTop: 2 }}>{t("nav.tasks")}</h2><div className="ms-card plain">{taskList("q")}</div></div>
    );

  if (param("widget", "0") === "1") {
    return (
      <div className="ms-root" style={{ ...(vars as React.CSSProperties), padding: 14 }}>
        <h1 className="ms-h1" style={{ fontSize: 22 }}>{t("widget.title")}</h1>
        <TodayView t={t} lang={lang} onEdit={() => {}} refreshKey={refreshKey} />
      </div>
    );
  }

  return (
    <div className="ms-root" style={vars as React.CSSProperties}>
      <img className="design-sprig" src={sprigUrl} alt="" style={{ left: -16, top: 44, transform: "rotate(24deg)" }} />
      <img className="design-sprig" src={sprigUrl} alt="" style={{ right: -12, bottom: -6, transform: "rotate(204deg)" }} />
      <header className="ms-topbar">
        <span className="ms-brand">Moon<span className="moon">shine</span>{dbStatus !== "ready" && <span className="ms-badge">{t("mockup.badge")}</span>}</span>
        <span className="ms-tagline">{t("app.tagline")}</span>
        <span className="spacer" />
        <span className="ms-langbtns">
          <button type="button" className={lang === "en" ? "active" : ""} onClick={() => changeLang("en")}>EN</button>
          <button type="button" className={lang === "pt" ? "active" : ""} onClick={() => changeLang("pt")}>PT</button>
        </span>
        <input className="ms-search" placeholder={t("search.placeholder")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" className={"ms-iconbtn" + (showInbox ? " active" : "")} onClick={() => setShowInbox((v) => !v)}>
          {t("inbox.title")} ({dbStatus === "ready" ? inboxItems.filter((n) => !n.read_at).length : 3})
        </button>
      </header>

      {phoneMode ? (
        <div className="ms-phonewrap">
          <div className="ms-phone">
            <div className="ms-phonebody">{phoneScreen}</div>
            <nav className="ms-bottomnav">
              <button type="button" className={phoneTab === "today" ? "active" : ""} onClick={() => setPhoneTab("today")}>{t("phone.today")}</button>
              <button type="button" className={phoneTab === "add" ? "active" : ""} onClick={() => setPhoneTab("add")}>{t("phone.add")}</button>
              <button type="button" className={phoneTab === "tasks" ? "active" : ""} onClick={() => setPhoneTab("tasks")}>{t("phone.tasks")}</button>
            </nav>
          </div>
        </div>
      ) : (
        <div className="ms-layout">
          <aside className="ms-sidebar">
            <div className="hand" style={{ fontSize: 30, color: "var(--ms-deep)" }}>Moonshine</div>
            <img src={moonStripUrl} alt="" style={{ width: 170, margin: "4px 0 14px", opacity: 0.9 }} />
            {menuOrder.map((id) => SECTIONS.find((s) => s.id === id)).filter((s): s is (typeof SECTIONS)[number] => !!s && !menuHidden.includes(s.id)).map((s) => (
              <button key={s.id} type="button" className={"ms-navitem" + (section === s.id ? " active" : "")} onClick={() => setSection(s.id)}>
                <span className="ms-navdot"><Icon name={s.id} size={20} /></span>{t("nav." + s.id)}
              </button>
            ))}
            <div className="ms-sidebox">
              <b>{t("who.sunshine")}</b> · <b>{t("who.moonshine")}</b><br />
              {t("db.status")}: {dbStatus === "ready" ? t("db.ready") : dbStatus === "preview" ? t("db.preview") : "…"}
              <div style={{ marginTop: 8 }}><img src={sealUrl} alt="" style={{ width: 44, height: 44 }} /></div>
            </div>
          </aside>
          <nav className="ms-mobilenav">
            {(["today", "add", "tasks", "calendar", "settings"] as Section[]).filter((s) => !menuHidden.includes(s)).sort((a, b) => menuOrder.indexOf(a) - menuOrder.indexOf(b)).map((s) => (
              <button key={s} type="button" className={section === s ? "active" : ""} onClick={() => { setEditingId(null); setPresetParentId(null); setSection(s); }}>
                {t("nav." + s)}
              </button>
            ))}
          </nav>
          <main className="ms-content">
            <img className="section-motif" src={MOTIFS[section]} alt="" key={section} />
            {search && (
              <div className="ms-searchpanel">
                <b>{t("search.results")}: "{search}"</b>
                {dbStatus === "ready" ? (
                  <>
                    {(searchResults ?? []).length === 0 && <div className="ms-row"><div className="grow ms-meta">{t("search.noResults")}</div></div>}
                    {(searchResults ?? []).map((r) => (
                      <div className="ms-row" key={r.id} style={{ cursor: "pointer" }} onClick={() => { openEdit(r.id); setSearch(""); }}>
                        <div className="grow"><b>{r.title}</b> <span className="ms-chip">{lang === "pt" ? r.type_name_pt : r.type_name_en}</span>
                          {r.tag_names && <span className="ms-meta">{r.tag_names}</span>}</div>
                        <span className="ms-meta">{(r.due_at ?? r.start_at)?.slice(0, 10) ?? ""}</span>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="ms-row"><div className="grow">"{search}" → Statistics assignment · Portfolio site · Electricity bill</div></div>
                )}
              </div>
            )}
            {showInbox && (
              <div className="ms-searchpanel">
                <b>{t("inbox.title")}</b>
                {dbStatus === "ready" ? (
                  <>
                    {inboxItems.length === 0 && <div className="ms-row"><div className="grow ms-meta">{t("inbox.empty")}</div></div>}
                    {inboxItems.slice(0, 20).map((n) => {
                      let title = n.kind;
                      try { title = String((JSON.parse(n.payload_json) as { title?: string }).title ?? n.kind); } catch { /* keep kind */ }
                      return (
                        <div className="ms-row" key={n.id} style={{ cursor: "pointer", opacity: n.read_at ? 0.55 : 1 }}
                          onClick={() => { markNotificationRead(n.id).then(loadInbox).catch(() => {}); if (n.item_id) openEdit(n.item_id); }}>
                          <div className="grow">{title}</div>
                          <span className="ms-meta">{n.created_at.slice(0, 10)}</span>
                          {!n.read_at && <span className="ms-chip p2">•</span>}
                        </div>
                      );
                    })}
                    {inboxItems.length > 0 && (
                      <button type="button" className="ms-btn ghost small" style={{ marginTop: 8 }}
                        onClick={() => markAllNotificationsRead("sunshine").then(loadInbox).catch(() => {})}>
                        {t("inbox.markAllRead")}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div className="ms-row"><div className="grow">Statistics assignment due in 2 days</div><span className="ms-time">09:00</span></div>
                    <div className="ms-row"><div className="grow">moonshine invited you: Dinner Saturday</div></div>
                    <div className="ms-row"><div className="grow">Electricity bill due soon — €48.20</div></div>
                  </>
                )}
              </div>
            )}
            {screens[section]}
          </main>
        </div>
      )}
      {dbStatus === "ready" && passMark === null && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(24,10,48,0.88)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }}>
          <div className="ms-card" style={{ maxWidth: 420, width: "100%" }}>
            <h3>{t("passmark.title")}</h3>
            <div className="ms-field">
              <label>{t("passmark.label")}</label>
              <input className="ms-input" type="number" min={0} max={20} step="any" autoFocus value={passInput} onChange={(e) => setPassInput(e.target.value)} />
            </div>
            <button type="button" className="ms-btn" disabled={passInput === "" || Number.isNaN(Number(passInput)) || Number(passInput) < 0 || Number(passInput) > 20} onClick={() => savePassMark(passInput)}>
              {t("passmark.save")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
