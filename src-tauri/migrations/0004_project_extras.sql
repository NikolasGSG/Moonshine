-- M5: lineage for tasks created from notes/help, per-project custom stages.
ALTER TABLE items ADD COLUMN source_item_id TEXT;
ALTER TABLE stages ADD COLUMN project_id TEXT;
CREATE INDEX idx_stages_project ON stages(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_source ON items(source_item_id) WHERE deleted_at IS NULL;
