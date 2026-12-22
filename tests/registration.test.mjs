import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../server/api.mjs';
import {database} from '../scripts/local-db.mjs';

test('registration requires a valid code and consumes it on success',async t=>{
  const DB=database(':memory:',{os5:true});
  t.after(()=>DB.sqlite.close());
  let delivered;
  const welcomes=[];
  const env={DB,SEND_WELCOME:async mail=>welcomes.push(mail),SEND_REGISTRATION_CODE:async mail=>{delivered=mail;}};
  const call=(path,data,settings=env)=>api(new Request('https://test.local/api/'+path,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
  }),settings);
  const credentials={email:'verify@example.test',name:'Test',password:'Registration-test-1234',consent:true,consentVersion:'2026-12-11.1'};
  assert.equal((await call('register',credentials,{DB})).status,503);
  const start=await call('register',credentials);
  assert.equal(start.status,200);
  const {email,challenge}=await start.json();
  assert.match(delivered.code,/^\d{4}$/);
  assert.equal(delivered.to,email);
  assert.equal(DB.sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n,0);
  assert.equal((await call('register/resend',{email,challenge})).status,429);
  assert.equal((await call('register/confirm',{email,challenge,code:delivered.code==='0000'?'0001':'0000'})).status,400);
  const confirm={email,challenge,code:delivered.code};
  assert.equal((await call('register/confirm',confirm)).status,200);
  assert.equal((await call('register/confirm',confirm)).status,400);
  assert.deepEqual(welcomes,[{to:email,name:credentials.name}]);
  assert.equal(DB.sqlite.prepare('SELECT seq+9999 AS n FROM os5_account_numbers').get().n,10000);
  assert.equal((await call('login',credentials)).status,200);
  assert.equal(DB.sqlite.prepare("SELECT COUNT(*) AS n FROM content WHERE id LIKE 'registration:%'").get().n,0);
});
