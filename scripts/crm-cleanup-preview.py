"""Read-only CRM audit. Only operate on a local copy. No production cleanup mode."""
from pathlib import Path
import argparse, sqlite3, json, datetime
from contextlib import closing
p=argparse.ArgumentParser()
p.add_argument('source',type=Path)
p.add_argument('--simulate',action='store_true')
a=p.parse_args()
base=Path('.local').resolve()
path=a.source.resolve(strict=True)
if not path.is_relative_to(base) or path.suffix!='.sqlite':
    p.error('Use a SQLite copy in .local')
out=base/('crm-audit-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
out.mkdir(mode=0o700)
with closing(sqlite3.connect(path.as_uri()+'?mode=ro',uri=True)) as src, closing(sqlite3.connect(out/'backup.sqlite')) as db:
    src.backup(db)
    if db.execute('pragma integrity_check').fetchone()[0]!='ok' or db.execute('pragma foreign_key_check').fetchone():
        raise ValueError('Database consistency check failed')
    owners=db.execute("select id,email from users where role='admin' order by id").fetchall()
    tables=[row[0] for row in db.execute("select name from sqlite_master where type='table' and name not like 'sqlite_%'")]
    report={'owners':owners,'twoOwners':len(owners)==2,'counts':{},'candidates':[]}
    for table in tables:
        name='"'+table.replace('"','""')+'"'
        report['counts'][table]=db.execute('select count(*) from '+name).fetchone()[0]
    for key,mail in db.execute("select id,email from users where role='client' and lower(email) like '%@example.test'"):
        refs={}
        for table in tables:
            name='"'+table.replace('"','""')+'"'
            for fk in db.execute('pragma foreign_key_list('+name+')'):
                if fk[2]!='users':continue
                col='"'+fk[3].replace('"','""')+'"'
                count=db.execute('select count(*) from '+name+' where '+col+'=?',(key,)).fetchone()[0]
                if count:refs[table+'.'+fk[3]]=count
        report['candidates'].append({'id':key,'references':refs})
    if a.simulate:
        with closing(sqlite3.connect(':memory:')) as sim:
            db.backup(sim)
            sim.execute('pragma foreign_keys=on')
            for row in report['candidates']:
                if not row['references']:
                    sim.execute("delete from users where id=? and role='client'",(row['id'],))
            assert owners==sim.execute("select id,email from users where role='admin' order by id").fetchall()
            assert not sim.execute('pragma foreign_key_check').fetchone()
            report['removedInMemory']=sim.total_changes
    (out/'private-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print(out.name,len(owners),'owners,',len(report['candidates']),'synthetic candidates')
