"""Offline rehearsal. Never accepts a path to an operational database."""
import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory


def check(db):
    assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    assert not db.execute("PRAGMA foreign_key_check").fetchall()


sql = {int(p.name[:4]): p.read_text(encoding="utf-8")
       for p in (Path(__file__).resolve().parents[1] / "drizzle").glob("00*.sql")}
with TemporaryDirectory() as folder:
    root = Path(folder)
    db = sqlite3.connect(root / "test.sqlite")
    snapshot = sqlite3.connect(root / "snapshot.sqlite")
    restored = sqlite3.connect(root / "restored.sqlite")
    try:
        db.execute("PRAGMA foreign_keys=ON")
        for index in range(11):
            db.executescript(sql[index])
        db.execute("INSERT INTO users VALUES('owner','Test','owner@example.test','-','-','admin','2026-01-01')")
        db.execute("INSERT INTO os5_clients(id,kind,name,created) VALUES('c','person','Test','2026-01-01')")
        db.commit()
        check(db)
        baseline = list(db.iterdump())
        db.backup(snapshot)
        check(snapshot)
        db.executescript("PRAGMA foreign_keys=OFF; PRAGMA legacy_alter_table=ON; BEGIN IMMEDIATE;\n" + sql[11])
        check(db)
        db.commit()
        db.executescript("PRAGMA legacy_alter_table=OFF; PRAGMA foreign_keys=ON;")
        for _ in range(2):
            db.executescript(sql[12] + "\n" + sql[13])
        db.execute("INSERT INTO os5_projects(id,client_id,owner_id,created_by,title,created) VALUES('direct-test','c','owner','owner','QA','2026-01-01')")
        db.commit()
        check(db)
        assert db.execute("SELECT COUNT(*) FROM os5_projects").fetchone() == (1,)
        snapshot.backup(restored)
        check(restored)
        assert list(restored.iterdump()) == baseline
        print("PASS: migrations 0011-13, direct project, SQLite backup and logical restore incl. schema")
    finally:
        for connection in (restored, snapshot, db):
            connection.close()
