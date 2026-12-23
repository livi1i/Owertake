import {examples} from './mail-examples.js';
import {S,ui,os} from './model.js';
const mailboxes={agency:'enowave@mail.ru',site:'site@enowave.ru',info:'info@enowave.ru'};
export const places=[['','Не указано'],['agency','У агентства'],['client','У клиента'],['external','Сторонняя площадка']];
export const placeLabel=value=>places.find(([key])=>key===value)?.[1]||'Не указано';
export function calendarInfo(value) {
  if(!value)return 'Дата не задана';
  const now=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
  const n=Math.round((Date.parse(value)-Date.parse(now))/86400000);
  return value.split('-').reverse().join('.')+(n<0?' · срок истёк':n===0?' · сегодня':n<=30?' · осталось '+n+' дн.':'');
}
const navKey=()=>'os5.nav.'+S.user.id;
export function navPrefs(){
  try{return {hidden:[],directory:false,...JSON.parse(localStorage.getItem(navKey())||'{}')}}catch{return {hidden:[],directory:false}}
}
export function saveNav(field){
  const prefs=navPrefs(),key=field.dataset.nav;
  if(key==='directory')prefs.directory=field.checked;
  else prefs.hidden=[...new Set([...prefs.hidden.filter(k=>k!==key),...(field.checked?[]:[key])])];
  localStorage.setItem(navKey(),JSON.stringify(prefs));
}
export function menuPreset(mode,groups){
  const visible={sales:['requests','clients','tasks','notifications','projects','partners','briefs','payments','documents','mail','analytics','users'],service:['projects','tasks','notifications','client-service','service-requests','support','infrastructure','clients','mail']}[mode];
  const hidden=groups.flatMap(([,items])=>items.map(([key])=>key)).filter(key=>visible&&!['overview','settings','deals',...visible].includes(key));
  localStorage.setItem(navKey(),JSON.stringify({...navPrefs(),hidden}));
}
export function navSettings(groups,esc){
  const prefs=navPrefs();
  const control=(key,title,on)=>'<label class="office-check"><input type="checkbox" data-nav="'+key+'" '+(on?'checked':'')+'>'+esc(title)+'</label>';
  return '<section class="card"><h2>Меню кабинета</h2><p class="muted">Для этого аккаунта в текущем браузере. Скрытые разделы доступны через поиск.</p>'+
    control('directory','Показывать кнопку «Все разделы»',prefs.directory)+
    '<div class="crm-quick"><button type="button" class="btn soft sm" data-action="menuPreset:all">Показать все</button><button type="button" class="btn soft sm" data-action="menuPreset:sales">Продажи</button><button type="button" class="btn soft sm" data-action="menuPreset:service">Сопровождение</button></div><p class="muted">Обзор и настройки всегда доступны.</p>'+
    '<div class="office-grid">'+groups.map(([group,items])=>'<div><h3>'+esc(group)+'</h3>'+items.filter(([k])=>!['overview','settings','deals'].includes(k)).map(([k,title])=>control(k,k==='requests'?'Воронка продаж':title,!prefs.hidden.includes(k))).join('')+'</div>').join('')+'</div></section>';
}
export function inbox({btn,esc}){
  const client=ui.clientPortal;
  return '<section class="card"><div class="card-head"><h2 class="card-title">'+(client?'Сообщения агентства':'Уведомления клиентам')+'</h2>'+
    (client?btn('Обновить','noticeRefresh','soft sm'):btn('Создать уведомление','composeNotice','primary sm'))+'</div>'+
    (S.notices.map(n=>'<article class="office-note"><small>'+esc(n.created.slice(0,10))+(client?(n.seen?' · Прочитано':' · Новое'):' · '+esc(n.recipient_name||'Все клиенты'))+'</small><h3>'+esc(n.title)+'</h3><p>'+esc(n.message)+'</p>'+
    (client&&!n.seen?btn('Прочитано','seenNotice:'+n.id,'soft sm'):'')+'</article>').join('')||'<p class="muted">Сообщений пока нет.</p>')+'</section>';
}
function mailboxState(key){
  const box=S.mailState?.[key];
  if(!box)return 'Статус недоступен';
  if(!box.configured)return 'Нужен пароль приложения на сервере';
  if(!box.imap||!box.smtp)return 'Требуется '+[!box.imap?'IMAP':'',!box.smtp?'SMTP':''].filter(Boolean).join(' и ');
  return 'Настройки заданы · подключение не проверено';
}
export function boxes({btn}){
  return '<div class="office-grid">'+Object.entries(mailboxes).map(([key,address])=>'<section class="card"><h3>'+address+'</h3><p class="muted">'+mailboxState(key)+'</p><div class="lead-quick">'+btn('Входящие','readBox:'+key,'soft sm')+btn('Написать','writeBox:'+key,'primary sm')+'</div></section>').join('')+'</div>';
}
export async function officeAction(verb,key,id,v,form,refresh,notify){
  const {esc,btn,openModal,field,selection,textarea}=v;
  const customers=S.accounts.filter(a=>a.role==='customer');
  if(verb==='seenNotice'){await os('notices/'+key+'/read','POST',{});return refresh()}
  if(verb==='noticeRefresh')return refresh();
  if(S.user.role!=='admin')return;
  if(verb==='composeNotice'){
    return form('publishNotice','Уведомление в кабинете',
      selection('Получатель','target',[['','Выберите клиента'],...customers.map(a=>[a.id,a.name+' · '+a.email]),['all','Все клиенты']],key||'','required')+
      field('Тема','title','','text','required maxlength="120" list="noticeTopics"')+
      '<datalist id="noticeTopics"><option>Продление домена</option><option>Продление хостинга</option><option>Плановые работы</option><option>Изменения в проекте</option></datalist>'+
      textarea('Сообщение','message')+'<section class="full notice-preview" aria-live="polite"></section>'+'<label hidden data-broadcast class="full"><input type="checkbox" name="confirm"> Подтверждаю публикацию для всех, включая будущих клиентов</label>',
      {label:'Опубликовать',desc:'Для сервисных сообщений. Не публикуйте личные данные и рекламные рассылки для всех.'});
  }
  if(verb==='supportView'){
    const data=await os('account-view/'+key);
    const statuses={active:'В работе',waiting:'Ожидаем клиента',paused:'На паузе',done:'Завершён'};
    return openModal('Доступ клиента','Только просмотр · действие записано в журнал',
      '<h3>Доступные проекты</h3>'+ (data.projects.map(p=>'<p>'+esc(p.title)+' · '+esc(statuses[p.board_status]||'В работе')+'</p>').join('')||'Нет проектов')+
      '<h3>Обращения аккаунта</h3>'+(data.leads.map(l=>'<p>'+esc(l.created.slice(0,10))+' · '+esc(l.service)+'</p>').join('')||'Нет обращений'));
  }
  if(!Object.hasOwn(mailboxes,key))return;
  const draft=verb==='draftBox'?S.mail.find(row=>row.id===id):null;
  if(verb==='writeBox'||draft)return form('sendBox','Новое письмо','<input type="hidden" name="requestId" value="'+crypto.randomUUID()+'">'+selection('Отправитель','sender',Object.entries(mailboxes),key)+field('Получатель','to',draft?.to||'','email','required')+field('Тема','subject',draft?.subject||examples[id]?.[0]||'','text','required maxlength="170"')+textarea('Сообщение','message',draft?.body||examples[id]?.[1]||''),{key,label:'Отправить письмо'});
  if(verb==='readBox'||verb==='readMessage'){
    const data=await os('mailbox/'+key+(id?'/'+id:''));
    return openModal(mailboxes[key],id?'Текст письма':'Последние 25 входящих',
      id?'<p class="office-message">'+esc(data.text)+'</p>'+btn('К письмам','readBox:'+key,'soft'):
      data.items.map(m=>'<div class="list-item"><div><b>'+esc(m.subject)+'</b><small>'+esc(m.date+' · '+m.from)+'</small></div>'+btn('Читать','readMessage:'+key+':'+m.id,'soft sm')+'</div>').join('')||'Нет писем','wide');
  }
}
