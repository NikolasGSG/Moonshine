-- Moonshine schema v2 (M2-M8 tables from docs/data-model.md).
-- Timestamps ISO-8601 text set by the app; deleted_at = trash where present.

CREATE TABLE change_history (
  id TEXT PRIMARY KEY,
  entity_table TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  field TEXT NOT NULL,
  old_json TEXT,
  new_json TEXT,
  changed_by TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  device_id TEXT NOT NULL DEFAULT '',
  change_id TEXT NOT NULL UNIQUE
);

CREATE TABLE clients (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE project_details (
  item_id TEXT PRIMARY KEY REFERENCES items(id),
  client_id TEXT REFERENCES clients(id),
  goal TEXT NOT NULL DEFAULT '', scope TEXT NOT NULL DEFAULT '', definition_of_done TEXT NOT NULL DEFAULT '',
  where_left_off TEXT NOT NULL DEFAULT '', next_step_item_id TEXT,
  focus_mode INTEGER NOT NULL DEFAULT 0, time_budget_minutes INTEGER,
  health_override TEXT, health_reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE project_blockers (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES items(id), kind TEXT NOT NULL DEFAULT 'blocker',
  text TEXT NOT NULL, item_id TEXT, waiting_on TEXT NOT NULL DEFAULT '', resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE project_ideas (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES items(id), text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE project_decisions (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES items(id), decision TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE project_journal (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES items(id), entry_date TEXT NOT NULL, text TEXT NOT NULL,
  is_review INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE time_entries (
  id TEXT PRIMARY KEY, item_id TEXT REFERENCES items(id), project_id TEXT,
  user_id TEXT NOT NULL, start_at TEXT, end_at TEXT, minutes INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE money_entries (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, amount_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'EUR',
  payer_id TEXT, project_id TEXT, item_id TEXT, date TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE expense_splits (
  id TEXT PRIMARY KEY, money_entry_id TEXT NOT NULL REFERENCES money_entries(id), user_id TEXT NOT NULL,
  share_cents INTEGER NOT NULL, settled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE grade_results (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), score REAL NOT NULL,
  weight_percent REAL NOT NULL DEFAULT 100, pass_mark_snapshot REAL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT,
  CHECK (score >= 0 AND score <= 20)
);

CREATE TABLE attendance_records (
  id TEXT PRIMARY KEY, item_id TEXT REFERENCES items(id), user_id TEXT NOT NULL, date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'present', note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE habit_logs (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), user_id TEXT NOT NULL, date TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0, value REAL, note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (item_id, user_id, date)
);

CREATE TABLE routine_logs (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), user_id TEXT NOT NULL, date TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (item_id, user_id, date)
);

CREATE TABLE checklist_items (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0, assignee TEXT, sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE item_dependencies (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), depends_on_id TEXT NOT NULL REFERENCES items(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE (item_id, depends_on_id)
);

CREATE TABLE templates (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE attachments (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), storage_path TEXT NOT NULL,
  filename TEXT NOT NULL, mime TEXT NOT NULL DEFAULT '', size_bytes INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE invites (
  id TEXT PRIMARY KEY, item_id TEXT REFERENCES items(id), from_user TEXT NOT NULL, to_user TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', proposed_start TEXT, proposed_end TEXT, message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE help_requests (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id), from_user TEXT NOT NULL, to_user TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE trip_details (
  item_id TEXT PRIMARY KEY REFERENCES items(id), destination TEXT NOT NULL DEFAULT '', budget_cents INTEGER,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE planning_sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, date TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', outcome_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, item_id TEXT, kind TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}',
  read_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE reminder_rules (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, item_id TEXT, trigger_key TEXT NOT NULL, minutes_before INTEGER,
  channels_json TEXT NOT NULL DEFAULT '["email","inbox"]', enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);

CREATE TABLE reminder_deliveries (
  id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, user_id TEXT NOT NULL, item_id TEXT, kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent', sent_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE devices (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, platform TEXT NOT NULL, app_version TEXT NOT NULL DEFAULT '',
  last_seen_at TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE INDEX idx_history_entity ON change_history(entity_table, entity_id);
CREATE INDEX idx_time_project ON time_entries(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_money_project ON money_entries(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_notifications_user ON notifications(user_id, read_at);
CREATE INDEX idx_checklist_item ON checklist_items(item_id) WHERE deleted_at IS NULL;
