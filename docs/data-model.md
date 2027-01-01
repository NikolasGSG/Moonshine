# Moonshine data model (M0 draft for approval)

Status: **draft — no tables created yet.** One PostgreSQL schema in Supabase is
the server copy; SQLite (desktop) and IndexedDB (phone) hold a local mirror of
the same entities so everything works offline. All amounts are integer euro
cents. All timestamps are `timestamptz` (UTC) plus a stored IANA timezone where
local time matters. IDs are UUIDs generated on the creating device (offline-safe).

## Principles

- One core `items` table for everything time/task-like (events, tasks,
  assignments, exams, habits, bills, trips, meetings…), specialised by
  `item_types` and optional detail rows. This reuses tags, folders, privacy,
  recurrence, history, trash and sync for every kind.
- Customisation is data, not code: custom types, custom fields, stages,
  priorities, tags and folders are rows.
- Every mutable row: `created_at`, `updated_at`, `created_by`, `updated_by`,
  `deleted_at`/`deleted_by` (trash), `version` (increments each change).
- Every field change is appended to `change_history`; sync applies
  field-level, later-change-wins, earlier values stay in history.
- Privacy per item: `full` (default, other user sees details), `busy` (other
  user sees only that something occupies the time), `private` (other user
  sees nothing). Enforced by Postgres row-level security (RLS) **and** by the
  email script (it must apply the same masking before sending).

## Tables

### People and preferences
- `profiles` — one row per account (only two ever): `id` (= auth user id),
  `display_name` (`sunshine` / `moonshine`), `locale` (`en` default, `pt-PT`),
  `timezone`, theme id, `quiet_hours` (json), reminder preferences (json).
- `user_preferences` — per-user layout JSON: `menu_layout` (order, names,
  visibility of the nine sections), `dashboard_layout` (card choice/size/
  position). Reset = delete row / restore defaults.

### Organisation (customisable structure)
- `spaces` — School, Work, Personal by default; user-created ones allowed.
- `folders` — hierarchical (`parent_id`), optionally inside a space.
- `tags`, `item_tags` — free labels with colour/icon.
- `item_types` — built-in (task, event, assignment, exam, habit, bill,
  important_date, meeting_note, milestone, trip, checklist, note, …) plus
  user-created types; each has icon, colour and per-locale label.
- `custom_fields` — definition per type (or global): `key`, label, kind
  (`text|number|date|boolean|select|money|grade|url`), options, required,
  sort order. Values in `item_field_values` (typed columns:
  `value_text`, `value_number`, `value_date`, `value_bool`; unique per
  item+field).
- `stages` — workflow columns per type or per project (name, colour, order,
  done flag). `priorities` — ranked (name per locale, colour, rank).

### Core items
- `items` — `type_id`, `space_id`, `folder_id`, `project_id` (nullable),
  `parent_item_id` (subtasks/sub-items), `title`, `notes`, `stage_id`,
  `priority_id`, `privacy`, `owner_id` (creator), `start_at`, `end_at`,
  `due_at`, `all_day`, `timezone`, `estimate_minutes`, `travel_before_min`,
  `travel_after_min`, `location`, `energy_level` (1–5, for
  "What can I do now?"), `source_item_id` (e.g. task created from meeting
  notes or an accepted help offer).
- `item_assignments` — item ↔ user ("me", "her", or both).
- `item_dependencies` — `item_id` depends on `depends_on_id` (blocks,
  dependency must finish first); drives planning and chain-reaction moves.
- `checklist_items` — ordered lines of a checklist/routine/trip item
  (done flag, assignee, sort).
- `recurrence_rules` — simplified RRULE (`freq`, `interval`, weekdays,
  `until`/`count`, timezone), expanded on read; `recurrence_exceptions`
  (skip or move one occurrence).
- `templates` — reusable snapshots (`payload` json) of an item/project,
  including fields and checklist lines.

### Projects and work (M5)
- `project_details` (1–1 with a project item): `client_id` (nullable),
  goal, scope, definition of done, `where_left_off`, `next_step_item_id`,
  focus mode flag, time budget minutes, health override + health reason.
  Milestones are items with `project_id` (reuse tasks/calendar/tags).
- `clients` — name, contact, notes.
- `project_blockers` (blocker / waiting-on, text, optional linked item),
  `project_ideas`, `project_decisions` (decision + reason), `project_journal`
  (dated progress entries, incl. end-of-project review which can be saved
  back as a template).
- `time_entries` — item/project, user, start/end or minutes, note.
- `money_entries` — kind (`project_cost|income|bill_payment|expense`),
  amount_cents, payer, `project_id`/`item_id`, date, note.
  `expense_splits` — per-user share of a shared expense; "who owes what" is a
  sum over unsettled splits (feature 47).

### School (M6)
- `grade_results` — item (exam/assignment), score 0–20 (checked),
  `weight_percent`, pass mark snapshot; weighted average computed over a set.
- `attendance_records` — item/session, user, date, status
  (present/absent/late/excused), note.
- Study sessions are items (`type=study_session`, linked to the exam item via
  `parent_item_id`), so the study planner (M6) and auto-planner (M8) share
  scheduling code.

### Life (M6)
- `habit_logs` — item, user, date, done, optional value/note (unique per
  item+user+date). `routine_logs` — per routine item, user, date, completed.
- Bills and important dates are items (with recurrence); bill payments are
  `money_entries` of kind `bill_payment`.

### Together (M7)
- `invites` — item, from/to user, status
  (`pending|accepted|declined|proposed`), proposed new start/end, message.
- `help_requests` — item offered to the other user ("ask for help"), status,
  message; accepting sets assignment (and `source_item_id` lineage).
- Trips are items with `trip_details` (destination, budget_cents) plus
  checklist lines and `money_entries`.
- `planning_sessions` — guided weekly session record (date, notes, outcome).

### Attachments (M4; types/limits to confirm then)
- `attachments` — item, Supabase storage path, filename, mime type, size,
  uploaded_by. File bytes live in Supabase Storage (1 GB free).

### Reminders and inbox (M3)
- `reminder_rules` — per user (+ optional item): trigger (minutes before
  due/start, on due date, daily summary time), channels, quiet hours.
- `notifications` — inbox rows: user, item (nullable), kind, payload json
  (privacy already masked), `read_at`. Created by the Apps Script (M3) and by
  in-app events.
- `reminder_deliveries` — audit of grouped email sends (batch id, user,
  items, sent_at, status) to respect the 100-recipients/day cap.

### Sync, history, trash (M2)
- `change_history` — entity table/id, field, old/new value (json), changed
  by/at, device id, unique `change_id` (idempotency key) so retries never
  double-apply. The server applies an incoming field change only if its
  timestamp is newer than the last change to that field (later wins).
- `devices` — user, platform, app version, last seen (diagnostics).
- Local-only (not server tables): each device's outbox queue of pending
  changes in SQLite/IndexedDB, uploaded on reconnect.
- Trash = `deleted_at` set; restorable; permanent purge policy to confirm
  in M2 (proposed: never auto-purge history).

## Access rules (RLS summary)

- Only the two accounts exist; public sign-up disabled.
- Owner: full read/write on own rows. Other user: `full` → sees details
  (edit rights for non-owner on `full` items: **proposed yes — confirm at
  approval**); `busy` → masked view (time only, title "Busy"); `private` →
  no row at all. Masking also applied inside email payloads.
- Per-user rows (preferences, logs, notifications, time entries by default)
  are only writable/readable by their user unless the parent item is `full`
  (e.g. time entries on a shared project).

## Feature traceability (feature → main tables)

| Features | Tables |
|---|---|
| 1 Today dashboard; 56 What now | items, recurrence_rules, notifications, user_preferences |
| 2 Add tab; 3 Spaces; 4 Tags/priorities/search; 39 Themes | items, spaces, tags, priorities, custom_fields, profiles/preferences |
| 5 Reminders; 29 Bills; 30 Dates; 33 Menu bar; 34 Widget | reminder_rules, notifications, reminder_deliveries; items (bill/date types), money_entries |
| 6 Tasks/recurrence; 8 Views; 9 Dependencies; 13 Timetables; 14 Time blocking; 15 Conflicts; 48 Travel/buffers | items, item_dependencies, recurrence_rules/exceptions, checklist_items |
| 7, 60–73 Projects/work | project_details, clients, project_blockers/ideas/decisions/journal, time_entries, money_entries, templates, stages |
| 10 Notes/files; 11 Templates | items.notes, attachments, templates |
| 18–22 School | items (assignment/exam/study_session), grade_results, attendance_records, folders |
| 26–28, 31 Habits/routines/checklists/goals | habit_logs, routine_logs, checklist_items, goals as items linked via parent/dependencies |
| 35–38, 41, 45, 49 Sync/phone/backup/privacy/trash | all above + change_history, devices, local outbox |
| 42–44, 46, 47, 58, 59 Together | invites, help_requests, item_assignments, trip_details, money_entries/expense_splits, planning_sessions |
| 50–55, 57 Planning help | items (estimates, dependencies, buffers), time_entries (pace learning), proposals are **not** stored until approved — approved plans write normal item changes with history |

## Open points for approval

1. Can the other user **edit** a `full` item they did not create/aren't
   assigned to? (Proposed: yes.)
2. Are spaces/folders/tags/custom types shared structure (both see and can
   edit), while menu/dashboard layout stays per-user? (Proposed: yes.)
3. Notes format: plain text/Markdown (proposed) vs rich text.
4. Trash/history retention: keep forever (proposed) vs auto-purge after N days.
5. Bundle identifier placeholder `com.moonshine.app` — change later if wanted.
