CREATE TABLE IF NOT EXISTS os5_lead_links (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX IF NOT EXISTS os5_lead_links_lead ON os5_lead_links(lead_id,created);

CREATE TABLE IF NOT EXISTS os5_document_shares (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  code_hash TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  opened_at TEXT,
  FOREIGN KEY(document_id,version) REFERENCES os5_document_versions(document_id,version)
);
CREATE INDEX IF NOT EXISTS os5_document_shares_doc ON os5_document_shares(document_id,created);
CREATE TABLE IF NOT EXISTS os5_document_inbox (
  id TEXT PRIMARY KEY,
  share_id TEXT NOT NULL REFERENCES os5_document_shares(id),
  kind TEXT NOT NULL CHECK(kind IN ('signed','brief')),
  content TEXT NOT NULL,
  digest TEXT NOT NULL,
  received_at TEXT NOT NULL,
  UNIQUE(share_id,kind,digest)
);
CREATE TRIGGER IF NOT EXISTS os5_document_inbox_immutable
BEFORE UPDATE ON os5_document_inbox BEGIN SELECT RAISE(ABORT,'os5_document_inbox_immutable'); END;
