CREATE TABLE IF NOT EXISTS os5_document_archive (
  document_id TEXT PRIMARY KEY REFERENCES os5_documents(id) ON DELETE CASCADE,
  archived_at TEXT NOT NULL,
  archived_by TEXT NOT NULL REFERENCES users(id),
  basis TEXT NOT NULL
);
