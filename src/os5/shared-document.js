import {makeLogo} from './brand.js';

const safe=value=>String(value??'').replace(/[&<>"']/g,character=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[character]);

export function showSharedDocument({pdfData}) {
  const root=document.getElementById('app');
  const token=location.hash.slice(1);
  let code='';
  let loading=false;
  let opened;
  const wrap=(title,body)=>`<main class="workspace share-workspace"><section class="card" aria-labelledby="share-title">
    <a href="/home" class="share-brand" aria-label="ENOWAVE — главная"></a><h1 id="share-title">${safe(title)}</h1>${body}
    <p class="share-status" role="status"></p></section></main>`;
  const status=message=>{root.querySelector('.share-status').textContent=message;};
  const valid=/^[a-f0-9]{64}$/.test(token);
  root.innerHTML=wrap('Документ от ENOWAVE',valid?
    `<p class="muted">Введите код, который вам передал менеджер отдельным сообщением.</p>
    <form class="share-form" data-share="open"><label for="share-code">Код доступа</label>
    <input id="share-code" name="code" class="input" required autocomplete="off" spellcheck="false"
      autocapitalize="characters" pattern="[A-Fa-f0-9]{12}" maxlength="12">
    <button class="btn primary" type="submit">Открыть документ</button></form>`:
    '<p class="muted">Откройте полную ссылку из сообщения менеджера.</p>');

  const logo=makeLogo();
  root.querySelector('.share-brand').append(logo);

  async function call(action, data={}) {
    const response=await fetch('/api/document-share',{method:'POST',credentials:'omit',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({token,code,action,...data})});
    if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Действие недоступно. Свяжитесь с менеджером.');
    return response;
  }
  function show(data) {
    const expires=new Date(data.expiresAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'medium',timeStyle:'short'});
    const upload=data.canUpload?`<form class="share-form" data-share="signed"><h2>Подписанный экземпляр</h2>
      <p class="muted">Приложите подписанный PDF. Менеджер проверит файл после получения.</p>
      <label for="share-pdf">Файл PDF до 1 МБ</label><input id="share-pdf" name="pdf" type="file" class="input" accept=".pdf,application/pdf" required>
      <button class="btn primary" type="submit">Отправить на проверку</button></form>`:'';
    const brief=data.fields?`<form class="share-form" data-share="brief"><h2>Заполнить бриф</h2>${Object.entries(data.fields).map(([name,label])=>
      `<label for="share-${safe(name)}">${safe(label)}</label><textarea id="share-${safe(name)}" class="textarea" name="${safe(name)}"
        maxlength="2500" rows="2" ${name==='project_goal'?'required':''}></textarea>`).join('')}
      <button class="btn primary" type="submit">Передать ответы</button></form>`:'';
    root.innerHTML=wrap(data.title,`<p class="muted">${safe(data.number)} · версия ${Number(data.version)}</p>
      <button class="btn soft" type="button" data-share-download>Скачать PDF</button>
      <p class="muted">Ссылка действует до ${safe(expires)} по Москве.</p>${upload}${brief}`);
    root.querySelector('.share-brand').append(logo);
    root.querySelector('h1').tabIndex=-1;
    root.querySelector('h1').focus();
  }
  root.addEventListener('submit',async event=>{
    const form=event.target.closest('[data-share]');
    if(!form)return;
    event.preventDefault();
    if(loading)return;
    loading=true;
    const button=event.submitter;
    if(button)button.disabled=true;
    const data=Object.fromEntries(new FormData(form));
    const action=form.dataset.share;
    status('Выполняем запрос…');
    try {
      if(action==='open') {
        code=data.code;
        opened=await (await call('open')).json();
        show(opened);
      } else {
        await call(action,action==='signed'?{pdf:await pdfData(data.pdf,1048576)}:{answers:data});
        status(action==='signed'?'PDF получен. Менеджер проверит его перед подтверждением.':'Ответы получены.');
        form.reset();
      }
    } catch(error) {status(error.message);}
    finally {loading=false;if(button)button.disabled=false;}
  });
  root.addEventListener('click',async event=>{
    const button=event.target.closest('[data-share-download]');
    if(!button||!opened||loading)return;
    loading=true;button.disabled=true;
    try {
      const blob=await (await call('download')).blob();
      const url=URL.createObjectURL(blob);
      const anchor=document.createElement('a');
      anchor.href=url;anchor.download=opened.number+'.pdf';anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status('PDF готов к скачиванию.');
    } catch(error) {status(error.message);}
    finally {loading=false;button.disabled=false;}
  });
}
