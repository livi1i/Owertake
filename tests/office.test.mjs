import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {database} from '../scripts/local-db.mjs';
import nodemailer from 'nodemailer';
import {mailbox} from '../server/mailbox.mjs';
import {letter} from '../server/letter.mjs';

test('Existing accounts retain numbers and new ones continue beyond 99999',t=>{
 const {sqlite:db}=database();
 t.after(()=>db.close());
 const add=id=>db.prepare("INSERT INTO users(id,name,email,password,salt,created) VALUES(?,?,?,'x','y','2026')").run(id,id,id+'@example.test');
 const ids=()=>db.prepare('SELECT seq+9999 AS n FROM os5_account_numbers ORDER BY seq').all().map(r=>r.n);
 add('a');add('b');
 const sql=readFileSync('drizzle/0009_os5_inbox.sql','utf8');
 db.exec(sql);db.exec(sql);
 assert.deepEqual(ids(),[10000,10001]);
 db.exec("UPDATE sqlite_sequence SET seq=89999 WHERE name='os5_account_numbers'");
 add('c');add('d');
 assert.deepEqual(ids(),[10000,10001,99999,100000]);
 db.exec("DELETE FROM users WHERE id='d'");
 add('e');db.exec(sql);
 assert.deepEqual(ids(),[10000,10001,99999,100001]);
});
test('Branded mail from all three accounts uses escaped HTML and plain text',async t=>{
 let sent;
 t.mock.method(nodemailer,'createTransport',()=>({sendMail:async mail=>{sent=mail;return {accepted:[mail.to]}},close(){}}));
 for(const id of ['agency','site','info']){
 const result=await mailbox({method:'POST',id,action:'send',body:{subject:'Тест',to:'test@example.test',message:'<b>тест</b>'}},{['ENOWAVE_MAIL_'+id.toUpperCase()]:'mock'});
 assert.ok(result.accepted);
 assert.equal(sent.from.address,id==='agency'?'enowave@mail.ru':id+'@enowave.ru');
 assert.match(sent.html,/&lt;b&gt;тест/);assert.equal(sent.text,'<b>тест</b>');
 }
 assert.match(letter({name:'Алёна'}),/Бесплатная консультация/);
});
