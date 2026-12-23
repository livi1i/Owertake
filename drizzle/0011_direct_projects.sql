-- Execute only inside the guarded project migration with legacy_alter_table ON.
ALTER TABLE os5_projects RENAME TO os5_projects_before_direct;
CREATE TABLE IF NOT EXISTS os5_projects (
  id TEXT PRIMARY KEY, deal_id TEXT UNIQUE REFERENCES os5_deals(id), client_id TEXT NOT NULL REFERENCES os5_clients(id),
  invoice_id TEXT UNIQUE REFERENCES os5_invoices(id), owner_id TEXT NOT NULL REFERENCES users(id),
  created_by TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, created TEXT NOT NULL,
  CHECK ((deal_id IS NULL) = (invoice_id IS NULL))
);
INSERT INTO os5_projects SELECT id,deal_id,client_id,invoice_id,owner_id,created_by,title,created FROM os5_projects_before_direct;
DROP TABLE os5_projects_before_direct;
CREATE TRIGGER IF NOT EXISTS os5_create_project_plan AFTER INSERT ON os5_projects
BEGIN
  INSERT INTO os5_milestones VALUES(NEW.id,1,'Старт',NULL,NULL),(NEW.id,2,'ТЗ и структура',NULL,NULL),(NEW.id,3,'Дизайн',NULL,NULL),
    (NEW.id,4,'Разработка',NULL,NULL),(NEW.id,5,'Тестирование',NULL,NULL),(NEW.id,6,'Сдача',NULL,NULL);
  INSERT INTO os5_tasks(id,project_id,deal_id,title,created)
    VALUES(NEW.id||'-kickoff',NEW.id,NEW.deal_id,'Согласовать план запуска',NEW.created);
  UPDATE os5_deals SET stage_id='won',version=version+1 WHERE id=NEW.deal_id;
  INSERT INTO os5_audit(actor_id,entity,entity_id,action,created)
    VALUES(NEW.created_by,'project',NEW.id,CASE WHEN NEW.deal_id IS NULL THEN 'direct' ELSE 'converted' END,NEW.created);
END;
CREATE TRIGGER IF NOT EXISTS os5_document_link_new_project AFTER INSERT ON os5_projects
BEGIN
  UPDATE os5_documents SET project_id=NEW.id WHERE deal_id=NEW.deal_id AND project_id IS NULL;
END;
CREATE TRIGGER os5_project_direct_gate BEFORE INSERT ON os5_projects
WHEN NEW.deal_id IS NULL AND (
 NEW.id NOT LIKE 'direct-%' OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.created_by AND role='admin')
 OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.owner_id AND role IN ('admin','manager'))
 OR NOT EXISTS(SELECT 1 FROM os5_clients WHERE id=NEW.client_id AND archived_at IS NULL)
)
BEGIN SELECT RAISE(ABORT,'os5_direct_project_gate'); END;
CREATE TRIGGER os5_project_lock_links BEFORE UPDATE OF deal_id,invoice_id ON os5_projects
WHEN OLD.deal_id IS NOT NEW.deal_id OR OLD.invoice_id IS NOT NEW.invoice_id
BEGIN SELECT RAISE(ABORT,'os5_project_links'); END;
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
