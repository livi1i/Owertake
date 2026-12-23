CREATE TABLE IF NOT EXISTS os5_renewal_bills (
 id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES os5_infrastructure(id),
 start_on TEXT NOT NULL, end_on TEXT NOT NULL CHECK(end_on>start_on),
 amount INTEGER NOT NULL CHECK(amount>0), pdf TEXT NOT NULL, digest TEXT NOT NULL,
 author TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL,
 verified_at TEXT, verified_by TEXT REFERENCES users(id),
 UNIQUE(item_id,start_on), UNIQUE(item_id,digest)
);
CREATE UNIQUE INDEX IF NOT EXISTS os5_open_renewal ON os5_renewal_bills(item_id) WHERE verified_at IS NULL;
CREATE TRIGGER IF NOT EXISTS os5_renewal_notify AFTER INSERT ON os5_renewal_bills
BEGIN
 INSERT INTO os5_notices(id,author,recipient,title,message,created)
 SELECT NEW.id||'-'||m.user_id,NEW.author,m.user_id,'Счёт на продление',
 i.title||' до '||NEW.end_on||'. Счёт доступен в разделе «Домен и хостинг».',NEW.created
 FROM os5_infrastructure i JOIN os5_memberships m ON m.project_id=i.project_id WHERE i.id=NEW.item_id;
 INSERT INTO os5_audit(actor_id,entity,entity_id,action,created) VALUES (NEW.author,'renewal',NEW.id,'issued',NEW.created);
END;
CREATE TRIGGER IF NOT EXISTS os5_renewal_paid AFTER UPDATE OF verified_at ON os5_renewal_bills
WHEN NEW.verified_at IS NOT NULL AND OLD.verified_at IS NULL
BEGIN
 UPDATE os5_infrastructure SET renewed_until=NEW.end_on WHERE id=NEW.item_id AND renewed_until=NEW.start_on;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'renewal_conflict') END;
 INSERT INTO os5_audit(actor_id,entity,entity_id,action,created) VALUES (NEW.verified_by,'renewal',NEW.id,'verified',NEW.verified_at);
END;
CREATE INDEX IF NOT EXISTS os5_maintenance_lookup ON os5_maintenance_plans(project_id,active);
CREATE INDEX IF NOT EXISTS os5_support_lookup ON os5_support(project_id,created);
CREATE INDEX IF NOT EXISTS os5_infra_lookup ON os5_infrastructure(project_id,renewed_until);

CREATE TRIGGER IF NOT EXISTS os5_lock_open_renewal BEFORE UPDATE OF renewed_until ON os5_infrastructure
WHEN NEW.renewed_until<>OLD.renewed_until AND EXISTS(SELECT 1 FROM os5_renewal_bills WHERE item_id=OLD.id AND verified_at IS NULL)
BEGIN SELECT RAISE(ABORT,'renewal_conflict'); END;

CREATE TABLE IF NOT EXISTS os5_maintenance_terms (
 plan_id TEXT PRIMARY KEY REFERENCES os5_maintenance_plans(id),
 starts TEXT NOT NULL, ends TEXT, cycle TEXT NOT NULL CHECK(cycle IN ('month','quarter','year')),
 cost INTEGER CHECK(cost>0), CHECK(ends IS NULL OR ends>=starts)
);
CREATE INDEX IF NOT EXISTS os5_maintenance_ends ON os5_maintenance_terms(ends);
