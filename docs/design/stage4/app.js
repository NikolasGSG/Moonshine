/* Moonshine Stage 4 prototype logic. Sample data only; nothing persists. */
"use strict";

const I18N = {
  en: {
    "nav.file": "File", "nav.edit": "Edit", "nav.view": "View", "nav.today": "Today", "nav.add": "Add",
    "nav.calendar": "Calendar", "nav.tasks": "Tasks", "nav.projects": "Projects", "nav.school": "School",
    "nav.life": "Life", "nav.together": "Together", "nav.settings": "Settings",
    "add.quick": "Quick add…", "mini.toggle": "Toggle mini window", "mini.title": "Today — mini",
    "common.quit": "Quit Moonshine", "common.close": "Close", "common.editLayout": "Edit layout",
    "common.accept": "Accept", "common.decline": "Decline", "common.propose": "Propose another time",
    "common.reset": "Reset layout", "common.ready": "ready", "common.free": "Full", "common.busy": "Busy", "common.private": "Private",
    "app.tagline": "Projects, calendar, tasks, school and life — together.",
    "sidebox.note": "Two people, one notebook.",
    "search.button": "Search", "search.title": "Search everything", "search.ph": "Type to search tasks, projects, bills…",
    "inbox.title": "Reminder inbox",
    "theme.light": "Light", "theme.dark": "Dark", "theme.custom": "Custom",
    "preview.desktop": "Desktop", "preview.phone": "Phone",
    "today.greeting": "Good morning, sunshine", "today.sub": "Your page for today — cards can be hidden, widened or reset.",
    "today.next": "What's next", "today.now": "What can I do now?", "today.routines": "Routines",
    "dash.hide": "Hide card", "dash.wide": "Wide",
    "add.title": "Add something new", "add.sub": "One complete form for any event, task or deadline. Basics first; advanced folded away.",
    "add.type": "Type", "add.advanced": "Advanced options ▸", "add.save": "Add it",
    "field.title": "Title", "field.titlePh": "Write the title…", "field.when": "When", "field.due": "Due",
    "field.estimate": "Estimate (minutes)", "field.space": "Space", "field.folder": "Folder", "field.priority": "Priority",
    "field.tags": "Tags", "field.stage": "Stage", "field.repeat": "Repeat", "rec.none": "No repetition",
    "field.notes": "Notes", "field.assignedTo": "Assigned to", "field.both": "Both", "privacy.label": "Who sees this?",
    "calendar.hint": "Drag a task from the tray onto a day to time-block it. Overlapping ink gets a hatched warning.",
    "calendar.week": "Week", "calendar.month": "Month", "calendar.agenda": "Agenda", "calendar.tray": "Task tray — drag me",
    "calendar.weekOf": "Week of 21 December",
    "tasks.list": "List", "tasks.kanban": "Kanban", "tasks.timeline": "Timeline", "tasks.deps": "Dependencies", "tasks.blocked": "blocked",
    "school.exams": "Exams & countdowns", "school.grades": "Grades (0–20)", "school.avg": "Weighted average 15.8 · pass mark 10", "school.study": "Study plan",
    "life.habits": "Habits", "life.bills": "Bills & subscriptions", "life.goals": "Goals", "life.mum": "Mum's birthday",
    "together.freetime": "When are we both free?", "together.find": "Find our overlap", "together.invites": "Invites",
    "together.invited": "invited you:", "together.dinner": "Dinner Saturday 19:00",
    "together.expenses": "Shared expenses", "together.owes": "Net: moonshine owes sunshine €12.80",
    "together.weekly": "Weekly planning session", "together.weeklyHint": "Sundays 18:00 — a guided page-turn through the week, together.",
    "together.overlapFound": "Both free: Saturday 11:00–13:00 and 17:00–20:00.",
    "settings.appearance": "Appearance", "settings.themeHint": "Custom theme: pick every element colour (purple presets keep the identity).",
    "settings.menu": "Menu order & visibility", "settings.reminders": "Reminders & quiet hours",
    "settings.quietStart": "Quiet from", "settings.quietEnd": "Quiet until", "settings.daily": "Daily summary email",
    "settings.backup": "Backup & export", "settings.backupHint": "Automatic weekly export to this Mac, plus manual export anytime.", "settings.exportNow": "Export now",
    "phone.inbox": "Inbox", "cal.conflict": "Overlap — hatched ink means a clash. Move one item to resolve it.",
    "cal.dropped": "Time-blocked: ", "proj.complete": "Complete milestone",
    "type.task": "Task", "type.event": "Event", "type.assignment": "Assignment", "type.exam": "Exam",
    "type.habit": "Habit", "type.bill": "Bill", "type.note": "Note", "type.deadline": "Deadline",
    "wd.mon": "Mon", "wd.tue": "Tue", "wd.wed": "Wed", "wd.thu": "Thu", "wd.fri": "Fri", "wd.sat": "Sat", "wd.sun": "Sun",
  },
  pt: {
    "nav.file": "Ficheiro", "nav.edit": "Editar", "nav.view": "Ver", "nav.today": "Hoje", "nav.add": "Adicionar",
    "nav.calendar": "Calendário", "nav.tasks": "Tarefas", "nav.projects": "Projetos", "nav.school": "Escola",
    "nav.life": "Vida", "nav.together": "Juntos", "nav.settings": "Definições",
    "add.quick": "Adicionar rapidamente…", "mini.toggle": "Alternar janela mini", "mini.title": "Hoje — mini",
    "common.quit": "Sair do Moonshine", "common.close": "Fechar", "common.editLayout": "Editar disposição",
    "common.accept": "Aceitar", "common.decline": "Recusar", "common.propose": "Propor outra hora",
    "common.reset": "Repor disposição", "common.ready": "pronto", "common.free": "Completo", "common.busy": "Ocupado", "common.private": "Privado",
    "app.tagline": "Projetos, calendário, tarefas, escola e vida — juntos.",
    "sidebox.note": "Duas pessoas, um caderno.",
    "search.button": "Pesquisar", "search.title": "Pesquisar em tudo", "search.ph": "Escreve para pesquisar tarefas, projetos, contas…",
    "inbox.title": "Caixa de lembretes",
    "theme.light": "Claro", "theme.dark": "Escuro", "theme.custom": "Personalizado",
    "preview.desktop": "Computador", "preview.phone": "Telemóvel",
    "today.greeting": "Bom dia, sunshine", "today.sub": "A tua página de hoje — os cartões podem ser ocultados, alargados ou repostos.",
    "today.next": "O que se segue", "today.now": "O que posso fazer agora?", "today.routines": "Rotinas",
    "dash.hide": "Ocultar cartão", "dash.wide": "Largo",
    "add.title": "Adicionar algo novo", "add.sub": "Um formulário completo para qualquer evento, tarefa ou prazo. Primeiro o essencial; o avançado fica dobrado.",
    "add.type": "Tipo", "add.advanced": "Opções avançadas ▸", "add.save": "Adicionar",
    "field.title": "Título", "field.titlePh": "Escreve o título…", "field.when": "Quando", "field.due": "Prazo",
    "field.estimate": "Estimativa (minutos)", "field.space": "Espaço", "field.folder": "Pasta", "field.priority": "Prioridade",
    "field.tags": "Etiquetas", "field.stage": "Etapa", "field.repeat": "Repetir", "rec.none": "Sem repetição",
    "field.notes": "Notas", "field.assignedTo": "Atribuído a", "field.both": "Ambos", "privacy.label": "Quem vê isto?",
    "calendar.hint": "Arrasta uma tarefa da bandeja para um dia para bloquear esse tempo. A tinta sobreposta ganha um aviso hachurado.",
    "calendar.week": "Semana", "calendar.month": "Mês", "calendar.agenda": "Agenda", "calendar.tray": "Bandeja de tarefas — arrasta-me",
    "calendar.weekOf": "Semana de 21 de dezembro",
    "tasks.list": "Lista", "tasks.kanban": "Quadro", "tasks.timeline": "Linha do tempo", "tasks.deps": "Dependências", "tasks.blocked": "bloqueado",
    "school.exams": "Exames e contagens decrescentes", "school.grades": "Notas (0–20)", "school.avg": "Média ponderada 15,8 · nota de passagem 10", "school.study": "Plano de estudo",
    "life.habits": "Hábitos", "life.bills": "Contas e subscrições", "life.goals": "Objetivos", "life.mum": "Aniversário da mãe",
    "together.freetime": "Quando estamos os dois livres?", "together.find": "Encontrar a nossa sobreposição", "together.invites": "Convites",
    "together.invited": "convidou-te:", "together.dinner": "Jantar no sábado às 19:00",
    "together.expenses": "Despesas partilhadas", "together.owes": "Saldo: moonshine deve 12,80 € a sunshine",
    "together.weekly": "Sessão semanal de planeamento", "together.weeklyHint": "Domingos às 18:00 — uma passagem guiada pela semana, juntos.",
    "together.overlapFound": "Ambos livres: sábado 11:00–13:00 e 17:00–20:00.",
    "settings.appearance": "Aspeto", "settings.themeHint": "Tema personalizado: escolhe a cor de cada elemento (as predefinições roxas mantêm a identidade).",
    "settings.menu": "Ordem e visibilidade do menu", "settings.reminders": "Lembretes e horas de silêncio",
    "settings.quietStart": "Silêncio de", "settings.quietEnd": "Silêncio até", "settings.daily": "Resumo diário por email",
    "settings.backup": "Cópia de segurança e exportação", "settings.backupHint": "Exportação semanal automática para este Mac, mais exportação manual quando quiseres.", "settings.exportNow": "Exportar agora",
    "phone.inbox": "Caixa de entrada", "cal.conflict": "Sobreposição — a tinta hachurada assinala um conflito. Move um item para resolver.",
    "cal.dropped": "Tempo bloqueado: ", "proj.complete": "Concluir marco",
    "type.task": "Tarefa", "type.event": "Evento", "type.assignment": "Trabalho", "type.exam": "Exame",
    "type.habit": "Hábito", "type.bill": "Conta", "type.note": "Nota", "type.deadline": "Prazo",
    "wd.mon": "Seg", "wd.tue": "Ter", "wd.wed": "Qua", "wd.thu": "Qui", "wd.fri": "Sex", "wd.sat": "Sáb", "wd.sun": "Dom",
  },
};

let lang = "en";
const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];

const SECTIONS = ["today", "add", "calendar", "tasks", "projects", "school", "life", "together", "settings"];
let menuOrder = [...SECTIONS];
let menuHidden = new Set();
let currentScreen = "today";

const TASKS = [
  { id: "t1", title: "Write project brief (Portfolio site)", meta: "Work · due 11:00", stage: "todo", done: false },
  { id: "t2", title: "Revise statistics notes, ch. 4", meta: "School · 45 min", stage: "doing", done: false },
  { id: "t3", title: "Send invoice #12", meta: "Work · done", stage: "done", done: true },
  { id: "t4", title: "Buy train tickets for the trip", meta: "Personal · Saturday", stage: "todo", done: false },
];
const ROUTINES = [
  { id: "r1", title: "Morning — plan the day (10 min)", done: false },
  { id: "r2", title: "Evening — quick review (10 min)", done: false },
];
const SEARCH_ITEMS = [...TASKS.map((x) => ({ title: x.title, screen: "tasks" })),
  { title: "Portfolio site — Client Ana", screen: "projects" },
  { title: "Electricity bill €48.20", screen: "life" },
  { title: "Statistics exam — in 12 days", screen: "school" },
  { title: "Dinner Saturday 19:00", screen: "together" }];
const INBOX = [
  { id: "n1", title: "Statistics assignment due in 2 days", read: false },
  { id: "n2", title: "moonshine invited you: Dinner Saturday", read: false },
  { id: "n3", title: "Electricity bill due soon — €48.20", read: false },
];

function tickHtml(item) {
  return '<button class="tick' + (item.done ? " on" : "") + '" data-tick="' + item.id + '" aria-label="tick">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round"><path class="checkpath" d="M5 13 l5 5 L20 7"/></svg></button>';
}
function taskRow(task, extra) {
  return '<div class="row">' + tickHtml(task) + '<div class="grow"><span class="petals"><span class="petal p1"></span></span>' +
    '<span class="' + (task.done ? "done-text" : "") + '"><b>' + task.title + '</b></span> <span class="meta">' + (extra === undefined ? (task.meta || "") : extra) + "</span></div></div>";
}

function renderToday() {
  $("#todayNext").innerHTML = TASKS.filter((x) => !x.done).slice(0, 3).map((x) => taskRow(x)).join("");
  $("#todayNow").innerHTML =
    '<div class="row"><div class="grow"><b>Reply to the client email</b> <span class="meta">· 10 min · fits your free slot</span></div></div>' +
    '<div class="row"><div class="grow"><b>Water the plants</b> <span class="chip">low energy</span></div></div>';
  $("#todayRoutines").innerHTML = ROUTINES.map((x) => taskRow(x, "")).join("");
  $("#miniList").innerHTML = TASKS.filter((x) => !x.done).slice(0, 3).map((x) => taskRow(x, "")).join("");
}

function renderTasks() {
  $("#taskListView").innerHTML = TASKS.map((x) => taskRow(x)).join("");
  const cols = [["todo", "To do"], ["doing", "Doing"], ["done", "Done"]];
  $("#taskKanbanView").innerHTML = cols.map(([id, label]) =>
    '<div class="kcol"><h4>' + label + "</h4>" + TASKS.filter((x) => x.stage === id).map((x) =>
      '<div class="kcard"><b>' + x.title + "</b><div class=\"meta\">" + x.meta + "</div></div>").join("") + "</div>").join("");
  $("#taskTimelineView").innerHTML = TASKS.map((x, i) =>
    '<div class="row"><span class="meta" style="width:150px;flex:0 0 150px">' + x.meta + '</span><div class="grow"><b>' + x.title + "</b>" +
    '<div class="inkline"><div style="width:' + (45 + i * 14) + '%"></div></div></div></div>').join("");
}

function renderProjects() {
  $("#projectCards").innerHTML =
    '<div class="card"><h3>Portfolio site — Ana</h3><span class="chip deep">on track</span>' +
    '<div class="bar" style="margin:10px 0"><div id="projBar" style="width:60%"></div></div>' +
    '<p class="meta"><b>Next step:</b> send homepage draft · <b>Waiting on:</b> client photos</p>' +
    '<p class="meta">Time 6h / 10h · Money €0 / €600 earned</p>' +
    '<button class="btn small" id="milestoneBtn">' + t("proj.complete") + "</button> <span id=\"milestoneStamp\"></span></div>" +
    '<div class="card"><h3>Garden planner</h3><span class="chip">at risk — no update in 9 days</span>' +
    '<div class="bar" style="margin:10px 0"><div style="width:25%"></div></div>' +
    '<p class="meta"><b>Next step:</b> pick the first plant list</p></div>';
  const b = $("#milestoneBtn");
  if (b) b.addEventListener("click", () => {
    $("#projBar").style.width = "80%";
    $("#milestoneStamp").innerHTML = '<img class="sealstamp" src="../stage3/background/wax-seal.svg" alt="">';
    b.disabled = true;
  });
}

function renderSchoolLife() {
  $("#examList").innerHTML =
    '<div class="row"><div class="grow"><b>Statistics exam</b></div><span class="chip deep">in 12 days</span></div>' +
    '<div class="row"><div class="grow"><b>Databases assignment</b></div><span class="chip">in 4 days</span></div>';
  $("#studyList").innerHTML =
    '<div class="row"><div class="grow">Probability revision — Tue 19:00 · 45 min</div></div>' +
    '<div class="row"><div class="grow">Past papers — Thu 20:00 · 60 min</div></div>';
  $("#habitList").innerHTML = ["Read 20 minutes", "Walk after lunch", "No phone in bed"].map((h, i) =>
    '<div class="row"><div class="grow">' + h + '</div><div style="display:flex;gap:5px">' +
    [0, 1, 2, 3, 4, 5, 6].map((d) => '<button class="tick habitdot" style="width:20px;height:20px;flex-basis:20px' + (((d + i) % 3 !== 0) ? ";background:var(--primary)" : "") + '" data-habit></button>').join("") + "</div></div>").join("");
}

const CAL_EVENTS = { 0: ["09:00 Class"], 2: ["18:00 Dinner"], 6: ["Trip planning"] };
function renderCalendar(mode) {
  const head = $("#calHead"), grid = $("#calGrid"), agenda = $("#calAgenda");
  const dayNames = ["wd.mon", "wd.tue", "wd.wed", "wd.thu", "wd.fri", "wd.sat", "wd.sun"];
  if (mode === "agenda") {
    grid.parentElement.hidden = true; head.hidden = true; agenda.hidden = false;
    const dayNamesFull = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    agenda.innerHTML = "<h3>" + t("calendar.agenda") + "</h3>" + Object.keys(CAL_EVENTS).map((d) =>
      '<div class="row"><div class="grow"><b>' + dayNamesFull[Number(d)] + "</b> · " + CAL_EVENTS[d].join(", ") + "</div></div>").join("");
    return;
  }
  agenda.hidden = true; grid.parentElement.hidden = false; head.hidden = false;
  head.innerHTML = dayNames.map((k) => '<div class="calhead">' + t(k) + "</div>").join("");
  const count = mode === "month" ? 42 : 7;
  let html = "";
  for (let i = 0; i < count; i++) {
    const dayNum = ((20 + i - 1) % 31) + 1;
    const evs = CAL_EVENTS[i % 7] || [];
    html += '<div class="cell' + (i === 6 ? " today" : "") + '" data-day="' + dayNum + '"><b>' + dayNum + "</b>" +
      evs.map((e) => '<span class="event">' + e + "</span>").join("") + "</div>";
  }
  grid.innerHTML = html;
  bindDropCells();
}

function bindDropCells() {
  $$(".cell").forEach((cell) => {
    cell.addEventListener("dragover", (e) => { e.preventDefault(); cell.classList.add("dragover"); });
    cell.addEventListener("dragleave", () => cell.classList.remove("dragover"));
    cell.addEventListener("drop", (e) => {
      e.preventDefault(); cell.classList.remove("dragover");
      const title = e.dataTransfer.getData("text/plain");
      if (!title) return;
      const ev = document.createElement("span");
      ev.className = "event slipin"; ev.textContent = title;
      cell.appendChild(ev);
      $("#calMsg").textContent = t("cal.dropped") + title;
      if (cell.querySelectorAll(".event").length > 1) {
        cell.classList.add("conflict");
        $("#calMsg").textContent = t("cal.conflict");
      }
    });
  });
}

function renderDragPool() {
  $("#dragPool").innerHTML = TASKS.filter((x) => !x.done).slice(0, 3).map((x) =>
    '<span class="event slipin" draggable="true" data-drag="' + x.title + '">' + x.title + "</span>").join("");
  $$("[data-drag]").forEach((el) => el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", el.getAttribute("data-drag"));
    e.dataTransfer.effectAllowed = "move";
  }));
}

function renderInbox() {
  $("#inboxList").innerHTML = INBOX.map((n) =>
    '<div class="row" data-inbox="' + n.id + '" style="cursor:pointer' + (n.read ? ";opacity:.55" : "") + '"><div class="grow">' + n.title + "</div>" +
    (n.read ? "" : '<span class="badge">•</span>') + "</div>").join("");
  $("#inboxBadge").textContent = String(INBOX.filter((n) => !n.read).length);
  $$("[data-inbox]").forEach((el) => el.addEventListener("click", () => {
    const n = INBOX.find((x) => x.id === el.getAttribute("data-inbox"));
    if (n) { n.read = true; renderInbox(); }
  }));
}

function renderSideNav() {
  $("#sideNav").innerHTML = menuOrder.filter((s) => !menuHidden.has(s)).map((s) =>
    '<button class="navitem' + (s === currentScreen ? " active" : "") + '" data-nav="' + s + '">' +
    '<img class="iconimg" src="../stage3/icons/' + s + '.svg" alt="">' + t("nav." + s) + "</button>").join("");
  $("#mobileNav").innerHTML = menuOrder.filter((s) => !menuHidden.has(s)).map((s) =>
    '<button class="' + (s === currentScreen ? "active" : "") + '" data-nav="' + s + '">' + t("nav." + s) + "</button>").join("");
  $$("[data-nav]").forEach((el) => el.addEventListener("click", () => showScreen(el.getAttribute("data-nav"))));
}

function renderMenuOrder() {
  $("#menuOrderList").innerHTML = menuOrder.map((s, i) =>
    '<div class="row"><div class="grow"><b>' + t("nav." + s) + "</b></div>" +
    '<button class="btn ghost small" data-menuup="' + i + '" ' + (i === 0 ? "disabled" : "") + ">↑</button>" +
    '<button class="btn ghost small" data-menudown="' + i + '" ' + (i === menuOrder.length - 1 ? "disabled" : "") + ">↓</button>" +
    '<button class="btn ' + (menuHidden.has(s) ? "" : "ghost") + ' small" data-menuvis="' + s + '">' + (menuHidden.has(s) ? "—" : "✓") + "</button></div>").join("");
  $$("[data-menuup]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.getAttribute("data-menuup")); [menuOrder[i - 1], menuOrder[i]] = [menuOrder[i], menuOrder[i - 1]]; renderSideNav(); renderMenuOrder(); }));
  $$("[data-menudown]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.getAttribute("data-menudown")); [menuOrder[i + 1], menuOrder[i]] = [menuOrder[i], menuOrder[i + 1]]; renderSideNav(); renderMenuOrder(); }));
  $$("[data-menuvis]").forEach((b) => b.addEventListener("click", () => { const s = b.getAttribute("data-menuvis"); if (menuHidden.has(s)) menuHidden.delete(s); else menuHidden.add(s); renderSideNav(); renderMenuOrder(); }));
}

function showScreen(name) {
  currentScreen = name;
  $$(".screen").forEach((s) => s.classList.toggle("active", s.getAttribute("data-screen") === name));
  renderSideNav();
  window.scrollTo({ top: 0 });
}

/* phone */
let phoneTab = "today";
function renderPhone() {
  const body = $("#phoneBody");
  const navBtn = (id, icon, label) => '<button class="' + (phoneTab === id ? "active" : "") + '" data-phone="' + id + '"><img class="iconimg" src="../stage3/icons/' + icon + '.svg" alt="">' + label + "</button>";
  $("#phoneNav").innerHTML =
    navBtn("today", "today", t("nav.today")) + navBtn("add", "add", t("nav.add")) +
    navBtn("tasks", "tasks", t("nav.tasks")) + navBtn("inbox", "state-recurring", t("phone.inbox"));
  $$("[data-phone]").forEach((b) => b.addEventListener("click", () => { phoneTab = b.getAttribute("data-phone"); renderPhone(); }));
  if (phoneTab === "today") {
    body.innerHTML = "<h2>" + t("today.greeting") + '</h2><div class="card"><h3>' + t("today.next") + "</h3>" +
      TASKS.slice(0, 4).map((x) => taskRow(x)).join("") + "</div>";
  } else if (phoneTab === "add") {
    body.innerHTML = "<h2>" + t("add.title") + '</h2><div class="card">' +
      '<div class="field"><label>' + t("field.title") + '</label><input class="input" id="phoneAddTitle" placeholder="' + t("field.titlePh") + '"></div>' +
      '<div class="field"><label>' + t("field.when") + '</label><input class="input" type="datetime-local" value="2026-12-28T09:00"></div>' +
      '<button class="btn" id="phoneAddBtn">' + t("add.save") + "</button></div>";
    $("#phoneAddBtn").addEventListener("click", () => {
      const v = $("#phoneAddTitle").value.trim();
      if (v) { TASKS.unshift({ id: "p" + Date.now(), title: v, meta: t("phone.inbox") === "" ? "" : "today", stage: "todo", done: false }); renderAll(); phoneTab = "tasks"; renderPhone(); }
    });
  } else if (phoneTab === "tasks") {
    body.innerHTML = "<h2>" + t("nav.tasks") + '</h2><div class="card">' + TASKS.map((x) => taskRow(x)).join("") + "</div>";
  } else {
    body.innerHTML = "<h2>" + t("inbox.title") + '</h2><div class="card">' +
      INBOX.map((n) => '<div class="row"><div class="grow">' + n.title + "</div></div>").join("") + "</div>";
  }
}

function applyLang() {
  document.documentElement.lang = lang === "pt" ? "pt-PT" : "en";
  $$("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
  $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.getAttribute("data-i18n-ph")); });
  $$("#langSeg button").forEach((b) => b.classList.toggle("active", b.getAttribute("data-lang") === lang));
}

function renderAll() {
  renderSideNav(); renderToday(); renderTasks(); renderProjects(); renderSchoolLife();
  renderDragPool(); renderCalendar("week"); renderInbox(); renderMenuOrder(); renderPhone();
  applyLang();
}

/* wiring */
document.addEventListener("click", (e) => {
  const tick = e.target.closest("[data-tick]");
  if (tick) {
    const all = [...TASKS, ...ROUTINES];
    const item = all.find((x) => x.id === tick.getAttribute("data-tick"));
    if (item) { item.done = !item.done; if (item.done && TASKS.includes(item)) item.stage = "done"; renderToday(); renderTasks(); renderPhone(); }
    return;
  }
  const habit = e.target.closest("[data-habit]");
  if (habit) { habit.style.background = habit.style.background ? "" : "var(--primary)"; return; }
  const segBtn = e.target.closest(".seg button");
  if (segBtn && !segBtn.closest("#langSeg,#themeSeg,#deviceSeg")) {
    $$(".seg button", segBtn.parentElement).forEach((b) => b.classList.remove("active"));
    segBtn.classList.add("active");
  }
});

$("#langSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) { lang = b.getAttribute("data-lang"); document.body.classList.add("ambient"); renderAll(); } });
$("#themeSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-theme-val]"); if (!b) return;
  document.documentElement.setAttribute("data-theme", b.getAttribute("data-theme-val"));
  $$("#themeSeg button").forEach((x) => x.classList.toggle("active", x === b));
});
$("#deviceSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-device]"); if (!b) return;
  document.body.classList.toggle("phone-mode", b.getAttribute("data-device") === "phone");
  $$("#deviceSeg button").forEach((x) => x.classList.toggle("active", x === b));
  renderPhone();
});

$("#advToggle").addEventListener("click", () => {
  const p = $("#advPanel"); const open = p.hidden;
  p.hidden = !open;
  $("#advToggle").textContent = t("add.advanced").replace("▸", open ? "▾" : "▸");
  $("#advToggle").setAttribute("aria-expanded", String(open));
});
$("#addSaveBtn").addEventListener("click", () => {
  const title = $("#addTitle").value.trim() || t("type.task") + " · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const item = { id: "n" + Date.now(), title, meta: "just added", stage: "todo", done: false };
  TASKS.unshift(item);
  $("#addStamp").innerHTML = '<img class="sealstamp" src="../stage3/background/wax-seal.svg" alt="">';
  $("#addedList").innerHTML = '<div class="row slipin"><div class="grow"><b>' + title + "</b></div></div>";
  $("#addTitle").value = "";
  renderToday(); renderTasks(); renderDragPool(); renderPhone();
});

const TYPES = ["task", "event", "assignment", "exam", "habit", "bill", "note", "deadline"];
function renderTypeChips() {
  $("#typeChips").innerHTML = TYPES.map((ty, i) =>
    '<button type="button" class="chip' + (i === 0 ? " deep" : "") + '" data-typechip="' + ty + '">' + t("type." + ty) + "</button>").join("");
  $$("[data-typechip]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-typechip]").forEach((x) => x.classList.remove("deep")); b.classList.add("deep");
  }));
}

$("#taskViewSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-taskview]"); if (!b) return;
  const v = b.getAttribute("data-taskview");
  $("#taskListView").hidden = v !== "list"; $("#taskKanbanView").hidden = v !== "kanban"; $("#taskTimelineView").hidden = v !== "timeline";
});
$("#calViewSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-calview]"); if (!b) return;
  renderCalendar(b.getAttribute("data-calview"));
});

$("#dashEditBtn").addEventListener("click", () => {
  $$(".dashtools").forEach((el) => { el.hidden = !el.hidden; });
});
document.addEventListener("click", (e) => {
  const hide = e.target.closest(".hidecard");
  if (hide) {
    const card = hide.closest(".dashcard"); card.style.display = "none";
    const name = card.querySelector("h3").textContent;
    const chip = document.createElement("span");
    chip.className = "chip"; chip.style.cursor = "pointer"; chip.textContent = name + " +";
    chip.addEventListener("click", () => { card.style.display = ""; chip.remove(); });
    $("#hiddenCards").appendChild(chip);
  }
  const wide = e.target.closest(".widecard");
  if (wide) wide.closest(".dashcard").classList.toggle("wide");
});

$("#overlapBtn").addEventListener("click", () => {
  $("#moonA").style.transform = "translateX(58px)";
  $("#moonB").style.transform = "translateX(-58px)";
  $("#stitchPath").style.strokeDashoffset = "0";
  $("#overlapText").textContent = t("together.overlapFound");
});

$("#searchBtn").addEventListener("click", () => { $("#searchOverlay").classList.add("open"); $("#searchInput").focus(); renderSearch(""); });
$("#searchClose").addEventListener("click", () => $("#searchOverlay").classList.remove("open"));
function renderSearch(q) {
  const hits = SEARCH_ITEMS.filter((i) => i.title.toLowerCase().includes(q.toLowerCase()));
  $("#searchResults").innerHTML = hits.length
    ? hits.map((h) => '<div class="row" data-searchgo="' + h.screen + '" style="cursor:pointer"><div class="grow"><b>' + h.title + "</b></div></div>").join("")
    : '<p class="meta">—</p>';
  $$("[data-searchgo]").forEach((el) => el.addEventListener("click", () => {
    $("#searchOverlay").classList.remove("open"); showScreen(el.getAttribute("data-searchgo"));
  }));
}
$("#searchInput").addEventListener("input", (e) => renderSearch(e.target.value));

$("#inboxBtn").addEventListener("click", () => { const o = $("#inboxOverlay"); o.classList.add("open"); o.querySelector(".panel").classList.remove("ribbon-drop"); void o.offsetWidth; o.querySelector(".panel").classList.add("ribbon-drop"); });
$("#inboxClose").addEventListener("click", () => $("#inboxOverlay").classList.remove("open"));

$("#menubarBtn").addEventListener("click", () => $("#menupop").classList.toggle("open"));
$("#menupop").addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]"); if (!b) return;
  const a = b.getAttribute("data-action");
  $("#menupop").classList.remove("open");
  if (a === "goto") showScreen(b.getAttribute("data-target"));
  if (a === "mini") $("#miniWin").classList.toggle("open");
});
$("#miniClose").addEventListener("click", () => $("#miniWin").classList.remove("open"));
$("#menuResetBtn").addEventListener("click", () => { menuOrder = [...SECTIONS]; menuHidden.clear(); renderSideNav(); renderMenuOrder(); });

/* custom theme pickers */
const PICKERS = [["--bg", "#EFE7FA"], ["--surface", "#FBF3E4"], ["--primary", "#7738A8"], ["--ink", "#33155C"], ["--line", "#CBB6E8"]];
$("#customPickers").innerHTML = PICKERS.map(([v, hex]) =>
  '<div class="field"><label>' + v + '</label><input type="color" data-pick="' + v + '" value="' + hex + '"></div>').join("");
$$("[data-pick]").forEach((inp) => inp.addEventListener("input", () => {
  document.documentElement.setAttribute("data-theme", "custom");
  document.documentElement.style.setProperty(inp.getAttribute("data-pick"), inp.value);
}));

/* ambient specks (respect reduce-motion via CSS) */
if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.body.classList.add("ambient");
  const shell = $("#desktopShell");
  [[12, 30], [45, 62], [78, 24], [30, 78], [88, 55]].forEach(([x, y], i) => {
    const s = document.createElement("span");
    s.className = "speck"; s.style.left = x + "%"; s.style.top = y + "%"; s.style.animationDelay = (-i * 1.7) + "s";
    shell.appendChild(s);
  });
}
/* pause ambient when hidden */
document.addEventListener("visibilitychange", () => {
  document.body.style.setProperty("--paused", document.hidden ? "paused" : "running");
  $$(".speck").forEach((s) => { s.style.animationPlayState = document.hidden ? "paused" : "running"; });
});

if (new URLSearchParams(location.search).get("phone") === "1") {
  document.body.classList.add("phone-mode");
  $$("#deviceSeg button").forEach((x) => x.classList.toggle("active", x.getAttribute("data-device") === "phone"));
}
const startScreen = new URLSearchParams(location.search).get("screen");
if (startScreen && SECTIONS.includes(startScreen)) currentScreen = startScreen;

renderTypeChips();
renderAll();
if (startScreen && SECTIONS.includes(startScreen)) showScreen(startScreen);
