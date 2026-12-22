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
    const migrations = ['0001_os5.sql','0002_os5_lead_workflow.sql','0003_os5_maintenance.sql','0004_os5_documents.sql','0005_os5_collaboration.sql','0006_os5_project_board.sql','0007_os5_deal_access.sql','0008_os5_document_archive.sql','0009_os5_inbox.sql']
      .map(name=>readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
    sqlite.exec('BEGIN IMMEDIATE;\n'+migrations.join('\n')+'\nCOMMIT;');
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
