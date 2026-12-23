import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
export function database(path = ":memory:", {os5=false,previewContent=false} = {}) {
  if (path !== ":memory:") mkdirSync(".local", { recursive: true });
  const sqlite = new DatabaseSync(path);
  sqlite.exec("PRAGMA foreign_keys=ON");
  if (
    !sqlite.prepare("SELECT name FROM sqlite_master WHERE name='users'").get()
  )
    sqlite.exec(
      readFileSync(
        new URL("../drizzle/0000_initial.sql", import.meta.url),
        "utf8",
      ),
    );
  if (os5) {
    const migrations = ['0001_os5.sql','0002_os5_lead_workflow.sql','0003_os5_maintenance.sql','0004_os5_documents.sql','0005_os5_collaboration.sql','0006_os5_project_board.sql','0007_os5_deal_access.sql','0008_os5_document_archive.sql','0009_os5_inbox.sql','0010_os5_team.sql','0012_renewals.sql','0013_framework_orders.sql']
      .map(name=>readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
    sqlite.exec('BEGIN IMMEDIATE;\n'+migrations.join('\n')+'\nCOMMIT;');
  }
  if(os5&&!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='os5_project_direct_gate'").get()){
    sqlite.exec('PRAGMA foreign_keys=OFF; PRAGMA legacy_alter_table=ON; BEGIN IMMEDIATE');
    try{
      if(sqlite.prepare('PRAGMA table_info(os5_projects)').all().map(r=>r.name).join()!=='id,deal_id,client_id,invoice_id,owner_id,created_by,title,created'||
        sqlite.prepare("SELECT 1 FROM sqlite_master WHERE tbl_name='os5_projects' AND ((type='index' AND sql IS NOT NULL) OR (type='trigger' AND name NOT IN ('os5_project_gate','os5_create_project_plan','os5_document_link_new_project')))").get())throw Error('Unexpected projects schema');
      sqlite.exec(readFileSync(new URL('../drizzle/0011_direct_projects.sql',import.meta.url),'utf8'));
      if(sqlite.prepare('PRAGMA foreign_key_check').get())throw Error('Project migration failed integrity check');
      sqlite.exec('COMMIT');
    }catch(error){sqlite.exec('ROLLBACK');throw error}
    finally{sqlite.exec('PRAGMA legacy_alter_table=OFF; PRAGMA foreign_keys=ON')}
  }
  if (previewContent) {
    const projects=JSON.parse(readFileSync(new URL('../content/approved-portfolio.json',import.meta.url),'utf8'));
    // Only initialise a missing local public-content record. Preserve deliberate edits, including an empty portfolio.
    sqlite.prepare('INSERT OR IGNORE INTO content(id,data) VALUES (?,?)').run('public',JSON.stringify({projects,prices:{},contacts:{}}));
  }
  return {
    sqlite,
    async batch(commands) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result=commands.map(command=>command.execute());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    prepare(sql) {
      return {
        bind(...p) {
          return {
            execute() { return sqlite.prepare(sql).run(...p); },
            async first() {
              return sqlite.prepare(sql).get(...p) || null;
            },
            async all() {
              return { results: sqlite.prepare(sql).all(...p) };
            },
            async run() {
              return sqlite.prepare(sql).run(...p);
            },
          };
        },
      };
    },
  };
}
