import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from '../scripts/local-db.mjs';
import {api} from '../server/api.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('fresh local preview exposes six approved projects through the real public API',async()=>{
  const db=database(':memory:',{os5:true,previewContent:true});
  try{
    const response=await api(new Request('https://test.local/api/content'),{DB:db});
    assert.equal(response.status,200);
    assert.deepEqual((await response.json()).projects.map(p=>p.slug),['amoreterno','holodilka','randweelore','xplore','motor-pskov','shariki-pskov']);
  }finally{db.sqlite.close();}
});

test('restarting local preview preserves existing edits and intentionally empty portfolio',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'overtake-preview-'));
  const path=join(dir,'preview.sqlite');
  const original='{"projects":[],"prices":{"custom":10},"contacts":{"email":"local@example.test"}}';
  try{
    const first=database(path);
    first.sqlite.prepare('INSERT INTO content(id,data) VALUES (?,?)').run('public',original);
    first.sqlite.close();
    const next=database(path,{previewContent:true});
    try{assert.equal(next.sqlite.prepare("SELECT data FROM content WHERE id='public'").get().data,original);}
    finally{next.sqlite.close();}
  }finally{await rm(dir,{recursive:true,force:true});}
});
