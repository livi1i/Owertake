CREATE TABLE IF NOT EXISTS os5_documents (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  context_type TEXT NOT NULL CHECK(context_type IN ('lead','deal','project','request','maintenance','payment')),
  context_id TEXT NOT NULL,
  lead_id TEXT REFERENCES leads(id),
  deal_id TEXT REFERENCES os5_deals(id),
  client_id TEXT REFERENCES os5_clients(id),
  project_id TEXT REFERENCES os5_projects(id),
  quote_id TEXT REFERENCES os5_quotes(id),
  parent_id TEXT REFERENCES os5_documents(id),
  created TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id),
  current_version INTEGER NOT NULL DEFAULT 0,
  published_version INTEGER,
  retired_at TEXT,
  UNIQUE(id,published_version),
  FOREIGN KEY(id,published_version) REFERENCES os5_document_versions(document_id,version)
);
CREATE INDEX IF NOT EXISTS os5_documents_context ON os5_documents(context_type,context_id);
CREATE INDEX IF NOT EXISTS os5_documents_deal ON os5_documents(deal_id,project_id);
CREATE TABLE IF NOT EXISTS os5_document_versions (
  document_id TEXT NOT NULL REFERENCES os5_documents(id),
  version INTEGER NOT NULL CHECK(version>0),
  template_hash TEXT NOT NULL,
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  docx TEXT NOT NULL,
  docx_hash TEXT NOT NULL,
  pdf TEXT,
  pdf_hash TEXT,
  created TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id),
  PRIMARY KEY(document_id,version),
  CHECK((pdf IS NULL)=(pdf_hash IS NULL))
);
CREATE TABLE IF NOT EXISTS os5_document_signatures (
  document_id TEXT NOT NULL REFERENCES os5_documents(id),
  version INTEGER NOT NULL,
  pdf TEXT NOT NULL,
  pdf_hash TEXT NOT NULL,
  basis TEXT NOT NULL,
  reviewed_by TEXT NOT NULL REFERENCES users(id),
  reviewed_at TEXT NOT NULL,
  PRIMARY KEY(document_id,version),
  FOREIGN KEY(document_id,version) REFERENCES os5_document_versions(document_id,version)
);
CREATE TABLE IF NOT EXISTS os5_document_template_reviews (
  kind TEXT NOT NULL,
  template_hash TEXT NOT NULL,
  reviewed_by TEXT NOT NULL REFERENCES users(id),
  reviewed_at TEXT NOT NULL,
  PRIMARY KEY(kind,template_hash)
);
CREATE TABLE IF NOT EXISTS os5_document_qr_reviews (
  kind TEXT NOT NULL,
  template_hash TEXT NOT NULL,
  configuration_hash TEXT NOT NULL,
  evidence TEXT NOT NULL,
  reviewed_by TEXT NOT NULL REFERENCES users(id),
  reviewed_at TEXT NOT NULL,
  PRIMARY KEY(kind,template_hash,configuration_hash)
);
CREATE TRIGGER IF NOT EXISTS os5_document_version_immutable
BEFORE UPDATE ON os5_document_versions BEGIN SELECT RAISE(ABORT,'os5_document_version_immutable'); END;
CREATE TRIGGER IF NOT EXISTS os5_document_signature_immutable
BEFORE UPDATE ON os5_document_signatures BEGIN SELECT RAISE(ABORT,'os5_document_signature_immutable'); END;

-- The existing payment ledger and project rows keep their current foreign keys.
CREATE TABLE IF NOT EXISTS os5_document_finance (
  document_id TEXT PRIMARY KEY REFERENCES os5_documents(id),
  invoice_id TEXT NOT NULL UNIQUE REFERENCES os5_invoices(id),
  version INTEGER NOT NULL,
  advance_minor INTEGER NOT NULL CHECK(advance_minor>=0),
  FOREIGN KEY(document_id,version) REFERENCES os5_document_versions(document_id,version)
);
CREATE TABLE IF NOT EXISTS os5_request_billing (
  ticket_id TEXT PRIMARY KEY REFERENCES os5_support(id),
  category TEXT NOT NULL CHECK(category IN ('warranty','included','paid','clarify')),
  basis TEXT NOT NULL,
  changed_by TEXT NOT NULL REFERENCES users(id),
  changed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS os5_document_brief_responses (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  document_version INTEGER NOT NULL,
  submitted_by TEXT NOT NULL REFERENCES users(id),
  submitted_at TEXT NOT NULL,
  answers TEXT NOT NULL CHECK(json_valid(answers)),
  FOREIGN KEY(document_id,document_version) REFERENCES os5_document_versions(document_id,version)
);
CREATE INDEX IF NOT EXISTS os5_brief_response_doc ON os5_document_brief_responses(document_id,submitted_at);
CREATE TRIGGER IF NOT EXISTS os5_document_finance_immutable
BEFORE UPDATE ON os5_document_finance BEGIN SELECT RAISE(ABORT,'os5_document_finance_immutable'); END;

DROP TRIGGER IF EXISTS os5_project_gate;
CREATE TRIGGER os5_project_gate BEFORE INSERT ON os5_projects
WHEN NEW.deal_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM os5_deals d JOIN os5_invoices i ON i.deal_id=d.id JOIN os5_quotes q ON q.id=i.quote_id
  JOIN os5_briefs b ON b.id=q.brief_id LEFT JOIN os5_document_finance f ON f.invoice_id=i.id
  WHERE EXISTS (SELECT 1 FROM users WHERE id=NEW.created_by AND role='admin') AND d.id=NEW.deal_id
    AND d.client_id=NEW.client_id AND d.owner_id=NEW.owner_id AND d.archived_at IS NULL AND d.stage_id<>'lost'
    AND i.id=NEW.invoice_id AND i.issued_at IS NOT NULL AND i.revoked_at IS NULL
    AND b.deal_id=d.id AND q.deal_id=d.id AND b.approved_at IS NOT NULL
    AND ((f.document_id IS NULL AND EXISTS(
      SELECT 1 FROM os5_signatures s WHERE s.invoice_id=i.id AND s.source_hash=i.pdf_hash AND s.reviewed_at IS NOT NULL
    )) OR (f.document_id IS NOT NULL AND EXISTS(
      SELECT 1 FROM os5_documents doc JOIN os5_document_signatures s ON s.document_id=doc.id AND s.version=f.version
      WHERE doc.id=f.document_id AND doc.deal_id=d.id AND doc.quote_id=q.id AND doc.published_version=f.version
        AND doc.retired_at IS NULL AND doc.kind IN ('contract_b2b','contract_b2c')
    )))
    AND COALESCE((SELECT SUM(p.amount) FROM os5_payments p WHERE p.invoice_id=i.id AND p.verified_at IS NOT NULL),0)>=COALESCE(f.advance_minor,i.start_min)
) BEGIN SELECT RAISE(ABORT,'os5_project_gate'); END;
