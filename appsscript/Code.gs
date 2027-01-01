/**
 * Moonshine reminder emails (M3).
 *
 * Runs in Google Apps Script on Niko's Gmail account, with or without any
 * computer on. A time trigger calls checkReminders() every 5 minutes.
 *
 * Setup (testing phase, exact clicks):
 * 1. script.google.com -> New project -> name it "moonshine-reminders".
 * 2. Replace Code.gs with this file.
 * 3. Project Settings -> Script properties -> add:
 *      SUPABASE_URL          e.g. https://xxxxx.supabase.co
 *      SUPABASE_SERVICE_KEY  service_role key (Settings -> API in Supabase).
 *                            Secret: only in Script Properties, never in code/repo.
 *      SUNSHINE_EMAIL        Niko's email
 *      MOONSHINE_EMAIL       his girlfriend's email
 * 4. Run setupTriggers() once (authorise Gmail access when prompted).
 *    Set the project timezone to Europe/Lisbon (Project Settings) if your
 *    account default differs; quiet hours/daily summary use Europe/Lisbon.
 * 5. Run checkReminders() once manually to smoke-test (sends nothing unless
 *    something is due in the last minutes).
 *
 * Privacy: this script uses the service-role key, which BYPASSES row-level
 * security. It therefore applies the same masking as the database rules:
 * items owned by the other person show fully only when privacy='full',
 * show "Busy" when privacy='busy', and are skipped when 'private'.
 * Items assigned to 'both' are shared and always show fully.
 */

function props() {
  return PropertiesService.getScriptProperties().getProperties();
}

function sb(path, method, body) {
  const p = props();
  const res = UrlFetchApp.fetch(p.SUPABASE_URL + "/rest/v1/" + path, {
    method: method || "get",
    headers: {
      apikey: p.SUPABASE_SERVICE_KEY,
      Authorization: "Bearer " + p.SUPABASE_SERVICE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    payload: body ? JSON.stringify(body) : undefined,
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() >= 400) {
    throw new Error("Supabase " + res.getResponseCode() + ": " + res.getContentText());
  }
  const text = res.getContentText();
  return text ? JSON.parse(text) : null;
}

function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("checkReminders").timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger("checkDailySummary").timeBased().everyHours(1).create();
}

function hhmmInTz(now, tz) {
  const parts = Utilities.formatDate(now, tz || "Europe/Lisbon", "HH:mm").split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}
function inQuiet(now, quiet, tz) {
  if (!quiet || !quiet.start || !quiet.end) return false;
  const cur = hhmmInTz(now, tz);
  const s = quiet.start.split(":").map(Number);
  const e = quiet.end.split(":").map(Number);
  const start = s[0] * 60 + s[1];
  const end = e[0] * 60 + e[1];
  return start <= end ? cur >= start && cur < end : cur >= start || cur < end;
}

function visibleTitle(item, recipient) {
  const shared = item.assignee === "both";
  const owner = shared ? null : (item.assignee || "sunshine");
  if (shared || owner === recipient) return item.title;
  if (item.privacy === "private") return null;
  if (item.privacy === "busy") return "Busy";
  return item.title;
}

function alreadySent(batchId) {
  const rows = sb("reminder_deliveries?batch_id=eq." + encodeURIComponent(batchId) + "&select=id");
  return rows && rows.length > 0;
}

function recordDelivery(batchId, userId, itemId, kind, title) {
  sb("reminder_deliveries", "post", {
    id: Utilities.getUuid(),
    batch_id: batchId,
    user_id: userId,
    item_id: itemId,
    kind: kind,
    status: "sent",
    sent_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  sb("notifications", "post", {
    id: Utilities.getUuid(),
    user_id: userId,
    item_id: itemId,
    kind: kind,
    payload_json: JSON.stringify({ title: title || kind, batch: batchId }),
    read_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
}

function profilesByName() {
  const rows = sb("profiles?select=display_name,reminder_json");
  const out = {};
  (rows || []).forEach(function (r) {
    let prefs = {};
    try { prefs = JSON.parse(r.reminder_json || "{}"); } catch (e) { prefs = {}; }
    out[r.display_name] = prefs;
  });
  return out;
}

function emailFor(name) {
  const p = props();
  return name === "moonshine" ? p.MOONSHINE_EMAIL : p.SUNSHINE_EMAIL;
}

function checkReminders() {
  const now = new Date();
  const profiles = profilesByName();
  const users = ["sunshine", "moonshine"];
  const since = new Date(now.getTime() - 7 * 86400000).toISOString();
  const items = sb(
    "items?deleted_at=is.null&or=(due_at.gte." + encodeURIComponent(since) + ",start_at.gte." + encodeURIComponent(since) + ")" +
    "&select=id,title,assignee,owner_id,privacy,due_at,start_at&limit=500"
  ) || [];

  users.forEach(function (user) {
    const prefs = profiles[user] || {};
    if (inQuiet(now, prefs.quiet, prefs.tz)) return;
    const triggers = (prefs.triggers && prefs.triggers.length ? prefs.triggers : [1440, 60, 0]);
    const lines = [];
    const batches = [];
    items.forEach(function (item) {
      const title = visibleTitle(item, user);
      if (!title) return;
      const base = new Date(item.due_at || item.start_at);
      triggers.forEach(function (mins) {
        const fire = new Date(base.getTime() - mins * 60000);
        const diffMs = now.getTime() - fire.getTime();
        if (diffMs >= 0 && diffMs < 6 * 60000) {
          const dayKey = Utilities.formatDate(base, "Europe/Lisbon", "yyyy-MM-dd");
          const batchId = item.id + ":" + mins + ":" + dayKey + ":" + user;
          if (alreadySent(batchId)) return;
          lines.push("- " + title + " (" + (item.due_at || item.start_at) + ")");
          batches.push({ batchId: batchId, itemId: item.id, title: title });
        }
      });
    });
    if (!lines.length) return;
    MailApp.sendEmail(emailFor(user), "Moonshine reminders (" + lines.length + ")", lines.join("\n"));
    batches.forEach(function (b) { recordDelivery(b.batchId, user, b.itemId, "reminder", b.title); });
  });
}

function checkDailySummary() {
  const now = new Date();
  const profiles = profilesByName();
  const hhmm = Utilities.formatDate(now, "Europe/Lisbon", "HH:mm");
  const curMin = hhmmInTz(now, "Europe/Lisbon");
  const dayKey = Utilities.formatDate(now, "Europe/Lisbon", "yyyy-MM-dd");
  const items = sb("items?deleted_at=is.null&select=id,title,assignee,owner_id,privacy,due_at,start_at&limit=500") || [];
  ["sunshine", "moonshine"].forEach(function (user) {
    const prefs = profiles[user] || {};
    if (!prefs.dailySummary) return;
    const tParts = prefs.dailySummary.split(":").map(Number);
    const targetMin = tParts[0] * 60 + tParts[1];
    // Hourly triggers may not fire at :00 — accept a 65-minute window, dedup prevents repeats (F-09).
    if (curMin < targetMin || curMin >= targetMin + 65) return;
    if (inQuiet(now, prefs.quiet, prefs.tz)) return;
    const batchId = "daily:" + user + ":" + dayKey;
    if (alreadySent(batchId)) return;
    const lines = [];
    items.forEach(function (item) {
      const title = visibleTitle(item, user);
      if (!title) return;
      const base = item.due_at || item.start_at;
      if (base && base.slice(0, 10) === dayKey) lines.push("- " + title + " (" + base + ")");
    });
    if (!lines.length) return;
    MailApp.sendEmail(emailFor(user), "Moonshine today", lines.join("\n"));
    recordDelivery(batchId, user, null, "daily_summary", "Today");
  });
}
