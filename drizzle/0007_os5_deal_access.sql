CREATE TABLE IF NOT EXISTS os5_deal_access (
  deal_id TEXT NOT NULL REFERENCES os5_deals(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  granted_by TEXT NOT NULL REFERENCES users(id),
  basis TEXT NOT NULL,
  created TEXT NOT NULL,
  PRIMARY KEY(deal_id,user_id)
);
CREATE INDEX IF NOT EXISTS os5_deal_access_user ON os5_deal_access(user_id,deal_id);
