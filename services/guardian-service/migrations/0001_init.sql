CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  actor_type TEXT NOT NULL,            -- system_rule | workers_ai | moderator
  actor_id TEXT NOT NULL,              -- rule version, model id, or pseudonymized moderator hash
  decision TEXT NOT NULL,              -- approved | soft_rejected | flagged_review | crisis_intercept | approve | remove | confirm_crisis_hold | control_change
  reason_code TEXT NOT NULL,
  rule_or_model_version TEXT NOT NULL,
  region_shard TEXT NOT NULL,          -- emea | apac | americas
  target_dua_id TEXT,                  -- NULL for soft_rejected/crisis_intercept
  text_sha256 TEXT NOT NULL,           -- SHA-256 of normalized text (or control payload hash); NEVER raw rejected plaintext
  metadata_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_audit_events_created ON audit_events (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_shard ON audit_events (region_shard, created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only');
END;

CREATE TABLE IF NOT EXISTS moderation_queue (
  id TEXT PRIMARY KEY,
  dua_id TEXT,
  audit_event_id TEXT NOT NULL,
  region_shard TEXT NOT NULL,
  trigger_source TEXT NOT NULL,        -- ai_flagged | user_report
  reason_code TEXT NOT NULL,
  rule_or_model_version TEXT NOT NULL,
  ai_confidence REAL,
  preview_text TEXT NOT NULL,          -- held ONLY while pending; scrubbed to '[resolved]' on resolution!
  text_sha256 TEXT NOT NULL,
  origin_city TEXT NOT NULL DEFAULT 'Somewhere on Earth',
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | resolved
  resolution TEXT,                     -- approve | remove | confirm_crisis_hold
  reason_note TEXT,
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_mod_queue_status ON moderation_queue (status, region_shard, created_at DESC);

CREATE TABLE IF NOT EXISTS region_controls (
  region_shard TEXT PRIMARY KEY,       -- emea | apac | americas
  slow_mode INTEGER NOT NULL DEFAULT 0,
  paused INTEGER NOT NULL DEFAULT 0,
  reason_note TEXT NOT NULL DEFAULT 'Normal operations',
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);

INSERT OR IGNORE INTO region_controls (region_shard, slow_mode, paused, reason_note, updated_at, updated_by)
VALUES
  ('emea', 0, 0, 'Normal operations', '2026-12-07T00:00:00.000Z', 'system'),
  ('apac', 0, 0, 'Normal operations', '2026-12-07T00:00:00.000Z', 'system'),
  ('americas', 0, 0, 'Normal operations', '2026-12-07T00:00:00.000Z', 'system');
