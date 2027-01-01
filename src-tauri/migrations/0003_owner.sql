-- M2: item ownership for privacy/sync (creator display name).
ALTER TABLE items ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'sunshine';
CREATE INDEX idx_items_owner ON items(owner_id) WHERE deleted_at IS NULL;
