CREATE TABLE IF NOT EXISTS duas (
  id TEXT PRIMARY KEY,
  region_shard TEXT NOT NULL,
  category TEXT NOT NULL,
  body TEXT NOT NULL,
  origin_city TEXT NOT NULL,
  origin_lat REAL,
  origin_lon REAL,
  receipt_token_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  audit_event_id TEXT,
  hold_reason_code TEXT,
  ameen_count INTEGER NOT NULL DEFAULT 0,
  ameen_cities_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_duas_active_feed ON duas (status, expires_at DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_duas_receipt ON duas (receipt_token_hash);
CREATE INDEX IF NOT EXISTS idx_duas_audit_event ON duas (audit_event_id);

CREATE TABLE IF NOT EXISTS ameen_receipts (
  dua_id TEXT NOT NULL,
  voter_hash TEXT NOT NULL,
  watcher_city TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (dua_id, voter_hash)
);

CREATE TABLE IF NOT EXISTS dua_flags (
  dua_id TEXT NOT NULL,
  reporter_hash TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (dua_id, reporter_hash)
);
