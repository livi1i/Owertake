CREATE TABLE IF NOT EXISTS os5_notices (
 id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES users(id), recipient TEXT REFERENCES users(id),
 title TEXT NOT NULL, message TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS os5_notice_reads (
 notice_id TEXT NOT NULL REFERENCES os5_notices(id), user_id TEXT NOT NULL REFERENCES users(id),
 seen TEXT NOT NULL, PRIMARY KEY(notice_id,user_id)
);
CREATE INDEX IF NOT EXISTS os5_notice_recipient ON os5_notices(recipient,created);
CREATE TABLE IF NOT EXISTS os5_host_location (
 item_id TEXT PRIMARY KEY REFERENCES os5_infrastructure(id) ON DELETE CASCADE,
 location TEXT NOT NULL CHECK(location IN ('agency','client','external'))
);

CREATE TABLE IF NOT EXISTS os5_account_numbers (
 seq INTEGER PRIMARY KEY AUTOINCREMENT CHECK(seq>0),
 user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);
INSERT INTO os5_account_numbers(user_id)
 SELECT u.id FROM users u WHERE NOT EXISTS(SELECT 1 FROM os5_account_numbers n WHERE n.user_id=u.id)
 ORDER BY u.created,u.id;
CREATE TRIGGER IF NOT EXISTS os5_account_number AFTER INSERT ON users
BEGIN
 INSERT INTO os5_account_numbers(user_id) VALUES(NEW.id);
END;

CREATE TABLE IF NOT EXISTS os5_brief_types (
 brief_id TEXT PRIMARY KEY REFERENCES os5_briefs(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100)
);
