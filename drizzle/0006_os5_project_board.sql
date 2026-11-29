CREATE TABLE IF NOT EXISTS os5_project_board (
  project_id TEXT PRIMARY KEY REFERENCES os5_projects(id),
  status TEXT NOT NULL CHECK(status IN ('active','waiting','paused','done')),
  version INTEGER NOT NULL CHECK(version>0)
);
CREATE TABLE IF NOT EXISTS os5_lead_customer (
  lead_id TEXT PRIMARY KEY REFERENCES leads(id),
  client_id TEXT NOT NULL REFERENCES os5_clients(id)
);
CREATE TRIGGER IF NOT EXISTS os5_document_link_new_deal AFTER INSERT ON os5_deals
WHEN NEW.request_id IS NOT NULL
BEGIN
  UPDATE os5_documents SET deal_id=NEW.id,client_id=NEW.client_id
  WHERE lead_id=NEW.request_id AND deal_id IS NULL AND published_version IS NULL
    AND (client_id IS NULL OR client_id=NEW.client_id);
END;
CREATE TRIGGER IF NOT EXISTS os5_document_link_new_project AFTER INSERT ON os5_projects
BEGIN
  UPDATE os5_documents SET project_id=NEW.id WHERE deal_id=NEW.deal_id AND project_id IS NULL;
END;
CREATE TRIGGER IF NOT EXISTS os5_project_board_done_insert BEFORE INSERT ON os5_project_board
WHEN NEW.status='done' AND (SELECT COUNT(*) FROM os5_milestones WHERE project_id=NEW.project_id AND approved_at IS NOT NULL)<>6
BEGIN SELECT RAISE(ABORT,'os5_project_board_requires_approval'); END;
CREATE TRIGGER IF NOT EXISTS os5_project_board_done_update BEFORE UPDATE ON os5_project_board
WHEN NEW.status='done' AND (SELECT COUNT(*) FROM os5_milestones WHERE project_id=NEW.project_id AND approved_at IS NOT NULL)<>6
BEGIN SELECT RAISE(ABORT,'os5_project_board_requires_approval'); END;
