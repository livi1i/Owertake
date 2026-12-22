const lifetime=10*60_000;
const resendDelay=60_000;
const maxAttempts=5;
const consentVersions=['2026-11-16.1','2026-12-04.1','2026-12-08.1','2026-12-11.1'];
const utf8=new TextEncoder();
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

function codeForEmail(){
  const sample=new Uint16Array(1);
  do { crypto.getRandomValues(sample); } while(sample[0]>=60_000);
  return String(sample[0]%10_000).padStart(4,'0');
}

export async function registerWithEmail({db,env,path,body,rate,one,run,password}){
  const confirm=path.endsWith('/confirm'),resend=path.endsWith('/resend');
  await rate(confirm?'registration-verify':'registration-send',confirm?30:8);
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  if(email.length>200||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return respond({error:'Проверьте адрес электронной почты'},400);
  const key='registration:'+await digest(email);
  const now=Date.now();
  const token=typeof body.challenge==='string'?body.challenge:'';
  const tokenHash=await digest(token);

  if(confirm){
    if(!/^[a-f0-9-]{36}$/.test(token)||typeof body.code!=='string'||!/^\d{4}$/.test(body.code))return respond({error:'Введите четырёхзначный код'},400);
    const row=await one("UPDATE content SET data=json_set(data,'$.attempts',json_extract(data,'$.attempts')+1) WHERE id=? AND json_extract(data,'$.tokenHash')=? AND json_extract(data,'$.expires')>? AND json_extract(data,'$.attempts')<? RETURNING data",key,tokenHash,now,maxAttempts);
    if(!row)return respond({error:'Код истёк или исчерпаны попытки. Запросите новый код.'},400);
    const draft=JSON.parse(row.data);
    if(draft.codeHash!==await digest(token+':'+body.code))return respond({error:'Неверный код подтверждения'},400);

    const id=crypto.randomUUID(),created=new Date().toISOString();
    const matches="id=? AND json_extract(data,'$.tokenHash')=? AND json_extract(data,'$.expires')>?";
    const consent={recordId:id,purpose:'account',version:draft.consentVersion,accepted:true,created:draft.consentedAt};
    const [insert]=await db.batch([
      db.prepare(`INSERT INTO users(id,name,email,password,salt,created) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM content WHERE ${matches}) ON CONFLICT(email) DO NOTHING`).bind(id,draft.name,email,draft.password,draft.salt,created,key,tokenHash,Date.now()),
      db.prepare('INSERT INTO content(id,data) SELECT ?,? WHERE EXISTS (SELECT 1 FROM users WHERE id=?)').bind('consent:'+id,JSON.stringify(consent),id),
      db.prepare("DELETE FROM content WHERE id=? AND json_extract(data,'$.tokenHash')=?").bind(key,tokenHash),
    ]);
    if(!(insert.meta?.changes ?? insert.changes))return respond({error:'Не удалось завершить регистрацию. Войдите или запросите новый код.'},409);
    try{await env.SEND_WELCOME?.({to:email,name:draft.name})}catch{console.warn('Welcome email failed')}
    return respond({ok:true});
  }

  if(typeof env.SEND_REGISTRATION_CODE!=='function')return respond({error:'Отправка кодов сейчас недоступна'},503);
  await run("DELETE FROM content WHERE id LIKE 'registration:%' AND json_extract(data,'$.expires')<=?",now);
  const current=await one('SELECT data FROM content WHERE id=?',key);
  let draft=current?JSON.parse(current.data):null;
  if(resend&&(!draft||draft.tokenHash!==tokenHash))return respond({error:'Начните регистрацию заново'},400);
  if(draft&&draft.sentAt+resendDelay>now)return respond({error:'Повторный код можно запросить через минуту'},429);
  if(!resend){
    const name=typeof body.name==='string'?body.name.trim().slice(0,80):'';
    if(!name||typeof body.password!=='string'||body.password.length<10||body.password.length>128||body.consent!==true)return respond({error:'Укажите имя, пароль от 10 до 128 символов и подтвердите согласие'},400);
    if(await one('SELECT id FROM users WHERE email=?',email))return respond({error:'Не удалось зарегистрироваться с этой почтой'},400);
    const salt=crypto.randomUUID();
    draft={name,salt,password:await password(body.password,salt),consentVersion:consentVersions.includes(body.consentVersion)?body.consentVersion:'legacy-unspecified',consentedAt:new Date(now).toISOString()};
  }
  const challenge=crypto.randomUUID(),code=codeForEmail();
  const next={...draft,tokenHash:await digest(challenge),codeHash:await digest(challenge+':'+code),attempts:0,sentAt:now,expires:now+lifetime};
  const saved=await run("INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE json_extract(content.data,'$.sentAt')<=?",key,JSON.stringify(next),now-resendDelay);
  if(!(saved.meta?.changes ?? saved.changes))return respond({error:'Повторный код можно запросить через минуту'},429);
  try{
    await env.SEND_REGISTRATION_CODE({to:email,code});
  }catch{
    await run("DELETE FROM content WHERE id=? AND json_extract(data,'$.tokenHash')=?",key,next.tokenHash);
    return respond({error:'Не удалось отправить код. Попробуйте позже.'},503);
  }
  return respond({challenge,email,resendAfter:60});
}
