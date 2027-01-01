-- Moonshine schema v1 (M1 core desktop, local SQLite).
-- Mirrors docs/data-model.md core subset. IDs are client-generated UUID text.
-- Timestamps are ISO-8601 text (UTC) set by the app; deleted_at = trash.

CREATE TABLE app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE preferences (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE spaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6d28d9',
  icon TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE folders (
  id TEXT PRIMARY KEY,
  space_id TEXT REFERENCES spaces(id),
  parent_id TEXT REFERENCES folders(id),
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#8b5cf6',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#8b5cf6',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE priorities (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  color TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE item_types (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#6d28d9',
  builtin INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE custom_fields (
  id TEXT PRIMARY KEY,
  item_type_id TEXT REFERENCES item_types(id),
  key TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'text',
  options_json TEXT NOT NULL DEFAULT '[]',
  required INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE stages (
  id TEXT PRIMARY KEY,
  item_type_id TEXT REFERENCES item_types(id),
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#8b5cf6',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE items (
  id TEXT PRIMARY KEY,
  type_id TEXT NOT NULL REFERENCES item_types(id),
  space_id TEXT REFERENCES spaces(id),
  folder_id TEXT REFERENCES folders(id),
  project_id TEXT,
  parent_item_id TEXT REFERENCES items(id),
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  stage_id TEXT REFERENCES stages(id),
  priority_id TEXT REFERENCES priorities(id),
  privacy TEXT NOT NULL DEFAULT 'full',
  assignee TEXT NOT NULL DEFAULT 'sunshine',
  start_at TEXT,
  end_at TEXT,
  due_at TEXT,
  all_day INTEGER NOT NULL DEFAULT 0,
  timezone TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  estimate_minutes INTEGER,
  travel_before_min INTEGER NOT NULL DEFAULT 0,
  travel_after_min INTEGER NOT NULL DEFAULT 0,
  location TEXT NOT NULL DEFAULT '',
  energy_level INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE item_tags (
  item_id TEXT NOT NULL REFERENCES items(id),
  tag_id TEXT NOT NULL REFERENCES tags(id),
  PRIMARY KEY (item_id, tag_id)
);

CREATE TABLE item_field_values (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id),
  field_id TEXT NOT NULL REFERENCES custom_fields(id),
  value_text TEXT,
  value_number REAL,
  value_date TEXT,
  value_bool INTEGER,
  UNIQUE (item_id, field_id)
);

CREATE TABLE recurrence_rules (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL UNIQUE REFERENCES items(id),
  freq TEXT NOT NULL,
  interval INTEGER NOT NULL DEFAULT 1,
  weekdays_json TEXT NOT NULL DEFAULT '[]',
  until_date TEXT,
  count_limit INTEGER,
  timezone TEXT NOT NULL DEFAULT 'Europe/Lisbon'
);

CREATE TABLE recurrence_exceptions (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id),
  occurrence_date TEXT NOT NULL,
  action TEXT NOT NULL DEFAULT 'skip',
  new_start_at TEXT,
  UNIQUE (item_id, occurrence_date)
);

CREATE INDEX idx_items_due ON items(due_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_start ON items(start_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_parent ON items(parent_item_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_type ON items(type_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_folders_space ON folders(space_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_custom_fields_type ON custom_fields(item_type_id) WHERE deleted_at IS NULL;
