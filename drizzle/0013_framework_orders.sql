CREATE TABLE IF NOT EXISTS os5_frameworks (
 id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES os5_clients(id),
 number TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('B2B','B2C')),
 signed_on TEXT NOT NULL, pdf TEXT NOT NULL, digest TEXT NOT NULL UNIQUE,
 reviewer TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS os5_framework_orders (
 deal_id TEXT PRIMARY KEY REFERENCES os5_deals(id),
 framework_id TEXT NOT NULL REFERENCES os5_frameworks(id),
 number TEXT NOT NULL, reviewer TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL,
 UNIQUE(framework_id,number)
);
CREATE INDEX IF NOT EXISTS os5_framework_clients ON os5_frameworks(client_id);
CREATE TRIGGER IF NOT EXISTS os5_order_customer BEFORE INSERT ON os5_framework_orders
WHEN NOT EXISTS(SELECT 1 FROM os5_deals d JOIN os5_frameworks f ON d.client_id=f.client_id
 WHERE d.id=NEW.deal_id AND f.id=NEW.framework_id AND d.archived_at IS NULL)
BEGIN SELECT RAISE(ABORT,'os5_order_customer'); END;
CREATE TABLE IF NOT EXISTS os5_order_acts (
 invoice_id TEXT PRIMARY KEY REFERENCES os5_invoices(id), number TEXT NOT NULL UNIQUE,
 pdf TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, reviewer TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS os5_act_receipt BEFORE INSERT ON os5_order_acts
WHEN NOT EXISTS(SELECT 1 FROM os5_invoices i WHERE i.id=NEW.invoice_id AND i.revoked_at IS NULL
 AND i.issued_at IS NOT NULL AND i.total<=(SELECT COALESCE(SUM(amount),0) FROM os5_payments WHERE invoice_id=i.id AND verified_at IS NOT NULL))
BEGIN SELECT RAISE(ABORT,'os5_act_receipt'); END;
CREATE TRIGGER IF NOT EXISTS os5_act_lock BEFORE UPDATE OF revoked_at ON os5_invoices
WHEN NEW.revoked_at IS NOT NULL AND EXISTS(SELECT 1 FROM os5_order_acts WHERE invoice_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'os5_act_lock'); END;

CREATE TABLE IF NOT EXISTS os5_outgoing (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(id), mailbox TEXT NOT NULL,
 recipient TEXT NOT NULL, subject TEXT NOT NULL, fingerprint TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','accepted','unknown','failed')), created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS os5_outgoing_time ON os5_outgoing(created);

CREATE TRIGGER IF NOT EXISTS os5_ticket_response AFTER INSERT ON os5_account_messages
WHEN EXISTS(SELECT 1 FROM users WHERE id=NEW.sender_id AND role='admin')
BEGIN
 INSERT INTO os5_notices(id,author,recipient,title,message,created)
 SELECT NEW.id,NEW.sender_id,author_id,'Ответ по обращению',subject||' · Откройте раздел «'||
 CASE WHEN kind='change' THEN 'Разовые работы' ELSE 'Поддержка 24/7' END||'».',NEW.created
 FROM os5_account_support WHERE id=NEW.ticket_id;
END;
CREATE TRIGGER IF NOT EXISTS os5_active_project_client BEFORE UPDATE OF archived_at ON os5_clients
WHEN NEW.archived_at IS NOT NULL AND EXISTS(SELECT 1 FROM os5_projects WHERE client_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'os5_client_has_deals'); END;
