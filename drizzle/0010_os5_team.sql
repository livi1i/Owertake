CREATE TABLE IF NOT EXISTS os5_account_support (
 id TEXT PRIMARY KEY, author_id TEXT NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL CHECK(kind IN ('question','defect','change')),
 subject TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL, resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS os5_account_support_author ON os5_account_support(author_id,created);
CREATE TABLE IF NOT EXISTS os5_account_messages (
 id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL REFERENCES os5_account_support(id),
 sender_id TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS os5_account_thread ON os5_account_messages(ticket_id,created);
CREATE TABLE IF NOT EXISTS os5_task_details(
 task_id TEXT PRIMARY KEY REFERENCES os5_tasks(id) ON DELETE CASCADE,
 assignee TEXT REFERENCES users(id),
 priority TEXT NOT NULL CHECK(priority IN ('normal','high','low'))
);
CREATE INDEX IF NOT EXISTS os5_task_assignee ON os5_task_details(assignee,task_id);
CREATE TABLE IF NOT EXISTS os5_lead_customer(
 lead_id TEXT PRIMARY KEY REFERENCES leads(id),
 client_id TEXT NOT NULL REFERENCES os5_clients(id)
);

CREATE TABLE IF NOT EXISTS os5_client_numbers(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 record_id TEXT NOT NULL UNIQUE REFERENCES os5_clients(id) ON DELETE CASCADE
);
INSERT INTO os5_client_numbers(record_id)
 SELECT id FROM os5_clients WHERE NOT EXISTS(SELECT 1 FROM os5_client_numbers WHERE record_id=os5_clients.id)
 ORDER BY created,id;
CREATE TRIGGER IF NOT EXISTS os5_client_numbers_insert AFTER INSERT ON os5_clients
BEGIN
 INSERT INTO os5_client_numbers(record_id) VALUES(NEW.id);
END;

CREATE TABLE IF NOT EXISTS os5_partner_numbers(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 record_id TEXT NOT NULL UNIQUE REFERENCES os5_partners(id) ON DELETE CASCADE
);
INSERT INTO os5_partner_numbers(record_id)
 SELECT id FROM os5_partners WHERE NOT EXISTS(SELECT 1 FROM os5_partner_numbers WHERE record_id=os5_partners.id)
 ORDER BY created,id;
CREATE TRIGGER IF NOT EXISTS os5_partner_numbers_insert AFTER INSERT ON os5_partners
BEGIN
 INSERT INTO os5_partner_numbers(record_id) VALUES(NEW.id);
END;
