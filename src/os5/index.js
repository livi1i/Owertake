import {bindTypography} from '../lib/russian-type.ts';
import {createTemplates} from './templates.js';
import {S,ui,clientPages,defaultAppearance,applyData,pageData,os,request,get,id,minor,rubles,leadStages,projectBoardStages} from './model.js';
import {playEntrance,refreshBrand,toggleMotion} from './brand.js';
import {mayAssignLead,pipelineView,boardStage,canDrop} from './pipeline.js';
import {documentWorkspace} from './document-flow.js';
import {showSharedDocument} from './shared-document.js';
import {LEGAL_VERSION} from '../lib/consent-version.ts';

document.addEventListener('pointerover',event=>{const point=event.target.closest('[data-point]');if(point)point.closest('[data-plot]').querySelector('[data-cursor]').value=point.dataset.point});
import {recalculate} from './outlook.js';
document.addEventListener('input',e=>recalculate(e.target,S.analytics?.days||[]));
import {officeAction,menuPreset,saveNav,places} from './office.js';
bindTypography(document.body);

const managerPages=['overview','tasks','guide','requests','deals','projects','client-service','service-requests','support','infrastructure','settings'];
const owner=()=>S.user?.role==='admin';
const allowedPages=()=>ui.clientPortal?clientPages:owner()?view.nav.flatMap(([,items])=>items.map(([key])=>key)):managerPages;
const staffNav=()=>view.nav.map(([label,items])=>[label,items.filter(([key])=>allowedPages().includes(key))]).filter(([,items])=>items.length);
const onlyClientProjects=()=>S.projects;
const supported=action=>{
  const [verb,type,record]=action.split(':');
  if (verb==='go') return allowedPages().includes(type);
  if (verb==='stageEditor') return owner()&&type==='deals';
  if (verb==='archive') return owner()&&['clients','deals'].includes(type);
  if (verb==='add') return type==='support'||(owner()&&!(type==='doc'&&S.docflowAvailable)&&['directProject','request','client','deal','partner','brief','task','infra','doc','payment','mail','membership'].includes(type));
  if (verb==='edit') return (type==='request'&&S.user.role==='manager')||(owner()&&['task','request','deal','client','brief','infra','mail','user','partner'].includes(type));
  if (verb==='taskDone') return owner()||S.user.role==='manager';
  if(verb==='purge')return owner();
  return !['sessionRevoke','security'].includes(verb);
};

let toastTimer;
function notify(message) {
  const el=document.getElementById('toast');
  el.textContent=message;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('visible'),3600);
}
function showError(error) {
  if (error.status===401 && S.user && error.path!=='login') return location.reload();
  const target=document.querySelector('#modal-root .modal');
  if (target) {
    let alert=target.querySelector('[data-form-error]');
    if (!alert) {
      alert=document.createElement('p');
      alert.className='notice peach';
      alert.dataset.formError='';
      alert.setAttribute('role','alert');
      target.append(alert);
    }
    alert.textContent=error.message;
  }
  notify(error.message);
}
let latestRead=0;
async function loadSection(page){
  const [result,notifications]=await Promise.all([pageData(page),owner()&&page!=='notifications'?os('notifications'):null]);
  if(notifications)result.notifications=notifications;
  return result;
}
async function refresh(destination) {
  const read=++latestRead;
  const navigating=typeof destination==='string';
  const page=navigating?destination:ui.page;
  const root=document.getElementById('app');
  root.setAttribute('aria-busy','true');
  let result;
  try{result=await loadSection(page);}
  catch(error){if(read===latestRead)throw error;return;}
  finally{if(read===latestRead)root.removeAttribute('aria-busy');}
  if(read!==latestRead)return;
  if(navigating){
    ui.page=page;ui.tab='';ui.pop='';
    history.pushState(null,'','/cabinet?view='+page);
    window.scrollTo({top:0,behavior:'auto'});
  }
  const currentBoard=document.querySelector('.pipeline-board');
  const boardOffset=currentBoard?.scrollLeft??0;
  applyData(result);
  view.render();
  const nextBoard=document.querySelector('.pipeline-board');
  if (nextBoard&&currentBoard) nextBoard.scrollLeft=boardOffset;
}
function accountRows() {
  const {esc,icon}=view;
  return `<div class="account-row account-current"><span class="avatar">${esc(S.profile.name.slice(0,1))}</span>
    <span class="account-identity"><b>${esc(S.profile.name)}</b><small>№${S.accountNumber} · ${esc(S.profile.email)}</small></span>${icon('check')}</div>
    <div class="divider"></div>
    <button type="button" class="account-row" data-action="accountSwitch">${icon('users')}<span>Сменить аккаунт</span></button>
    <button type="button" class="account-row" data-action="accountCreate">${icon('plus')}<span>Добавить аккаунт</span></button>
    <button type="button" class="account-row" data-action="accountLogout">${icon('logout')}<span>Выйти</span></button>`;
}
function overview() {
  const today=followDate(0);
  const pending=S.tasks.filter(t=>!t.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  const overdue=pending.filter(t=>t.due&&t.due<today).length;
  const {head,icon,btn,metric,esc,tag,rawEvents}=view;
  const steps=S.dealStages.map(stage=>({label:stage.label,value:S.deals.filter(deal=>deal.stage===stage.id).length}));
  const top=Math.max(1,...steps.map(step=>step.value));
  return '<section class="workspace-masthead" data-workspace-background="services">'+head('Рабочий стол','Заявки, сделки, проекты и задачи команды.',
    (owner()?btn('Аналитика','go:analytics','soft')+btn(icon('plus')+' Новый лид','add:request','primary'):'') )+
    '</section><div class="metric-grid">'+metric('Лиды',owner()?'Входящие обращения':'Ваши обращения',S.requests.length,'inbox')+
    metric('Открытые сделки','Перейти в воронку',S.counts.deals??S.deals.filter(deal=>!['won','lost'].includes(deal.stage)).length,'deal')+
    metric('Активные проекты','Этапы и согласования',S.counts.projects??S.projects.length,'folder','green')+
    metric('Задачи на контроле','Незакрытые задачи',owner()?pending.length:'—','tasks','peach')+'</div>'+
    '<div class="grid two"><div class="card"><div class="card-head"><div><div class="card-title">Последние лиды</div><div class="card-sub">Контакты и этап обработки обращения</div></div>'+
    btn('Воронка лидов','go:requests','soft sm')+'</div>'+
    (S.requests.slice(0,6).map(row=>'<div class="list-item"><div class="list-round">'+icon('inbox')+'</div><div><b>'+esc(row.name)+'</b><small>'+esc(row.contact)+' · '+esc(row.source)+'</small></div>'+
      tag(row.status,'peach')+btn('Открыть','detail:request:'+row.id,'sm')+'</div>').join('')||'<div class="empty">Нет новых обращений</div>')+
    '</div><div class="card"><div class="card-head"><div class="card-title">Нужны действия'+(overdue?' · Просрочено: '+overdue:'')+'</div>'+btn('Мои задачи','go:tasks','soft sm')+'</div>'+
    (pending.slice(0,5).map(task=>{
      const deal=get('deals',task.dealId);
      const due=!task.due?'Без срока':task.due===today?'Сегодня':(task.due<today?'Просрочено · ':'')+task.due.split('-').reverse().join('.');
      return '<div class="list-item"><div class="list-round">'+icon('clock')+'</div><div><b>'+esc(task.title)+'</b><small>'+esc(due)+(deal&&!task.title.includes(deal.title)?' · '+esc(deal.title):'')+'</small></div>'+
        (deal?btn('К сделке','taskDeal:'+deal.id,'soft sm'):'')+'</div>';
    }).join('')||'<div class="empty">Нет открытых задач</div>')+'</div></div>'+
    '<div class="grid equal"><div class="card"><div class="card-head"><h3 class="card-title">Продажи — путь к заказу</h3>'+btn('Открыть воронку','go:deals','soft sm')+'</div>'+
    (steps.some(step=>step.value)?steps.map(step=>'<div class="crm-stage"><div class="row between"><span>'+esc(step.label)+'</span><b>'+step.value+'</b></div><div class="crm-gauge"><i style="width:'+step.value/top*100+'%"></i></div></div>').join(''):'<div class="empty">Пока нет сделок для диаграммы</div>')+
    '</div><div class="card"><div class="card-head"><h3 class="card-title">История действий</h3>'+btn('Уведомления','go:notifications','soft sm')+'</div>'+(rawEvents()||'<div class="empty">Нет событий</div>')+'</div></div>';
}
const todayInMoscow=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function duration(minutes) {
  if (minutes<60) return minutes+' мин';
  return Math.floor(minutes/60)+' ч'+(minutes%60?' '+minutes%60+' мин':'');
}
function maintenanceTable() {
  const {table,esc,btn,tag}=view;
  if (!S.maintenance.length) return '<p class="muted">Регулярные услуги пока не подключены.</p>';
  return table(['Услуга','Клиент и проект','Лимит','Использовано','Статус'],S.maintenance.map(plan=>{
    const today=todayInMoscow();
    const title=esc(plan.title);
    const rate=plan.cost?money(plan.cost/100)+' / '+({month:'мес.',quarter:'квартал',year:'год'}[plan.cycle]):'';
    const range=[plan.starts!=='0001-01-01'&&plan.starts,plan.ends].filter(Boolean).join(' — ');
    const note=[rate,range,plan.responsible].filter(Boolean).map(esc).join(' · ');
    const used=Number(plan.used_minutes);
    return '<tr><td>'+(ui.clientPortal?'<b>'+title+'</b>':btn(title,'maintenanceDetail:'+plan.id,'sm'))+'<small style="display:block">'+note+'</small>'+
      '</td><td><b>'+esc(plan.client_name)+'</b><br>'+esc(plan.project_title)+'</td><td>'+duration(plan.monthly_minutes)+
      '</td><td>'+duration(used)+'<div class="crm-gauge"><i style="width:'+Math.min(100,100*used/Math.max(1,plan.monthly_minutes))+'%"></i></div>'+(used>plan.monthly_minutes?' '+tag('Сверх лимита','peach'):'')+'</td><td>'+
      (plan.ends&&plan.ends<today?tag('Завершено','gray'):plan.starts>today?tag('Запланировано','soft'):plan.active?tag('Активно','green'):tag('На паузе','gray'))+'</td></tr>';
  }));
}
function clientService() {
  const {head,metric,table,esc,btn}=view;
  if (ui.clientPortal) return head('Обслуживание','Подключённые услуги, лимиты и использованное время за календарный месяц.')+
    '<section class="card">'+maintenanceTable()+'</section>';
  const today=todayInMoscow();
  const upcoming=new Date(today+'T00:00:00Z');
  upcoming.setUTCDate(upcoming.getUTCDate()+30);
  const due=S.infrastructure.filter(row=>row.until&&row.until<=upcoming.toISOString().slice(0,10));
  const project=row=>get('projects',row.projectId)?.title||'—';
  return head('Обслуживание','Регулярные услуги по проектам, учёт времени и продления.',
      owner()?btn('Добавить обслуживание','maintenanceAdd','primary'):'')+
    '<div class="metric-grid service-metrics">'+metric('Действующие услуги','Регулярное обслуживание',S.maintenance.filter(plan=>plan.active).length,'support')+
    metric('Продления','Просрочены или в ближайшие 30 дней',due.length,'globe')+
    metric('Активные записи','Домены и хостинг',S.infrastructure.length,'server')+'</div>'+
    '<div class="service-panels"><section class="card"><div class="card-head"><div><h2 class="card-title">Регулярные услуги</h2>'+
    '<p class="card-sub">Лимиты и списания за календарный месяц, по Москве.</p></div></div>'+
    maintenanceTable()+'</section>'+
    '<section class="card"><div class="card-head"><h2 class="card-title">Ближайшие продления</h2>'+
    btn('Домены и хостинг','go:infrastructure','soft sm')+'</div>'+
    table(['Услуга','Проект','До'],due.map(row=>'<tr><td>'+esc(row.name)+'</td><td>'+esc(project(row))+
      '</td><td>'+esc(row.until)+'</td></tr>'))+'</section></div>';
}
const view=createTemplates({S,ui,refresh,notify,showError,allowedPages,staffNav,accountRows,overview,
  onlyClientProjects,supported,refreshBrand,playEntrance,pipeline:type=>pipelineView(view,type),clientService,docsPanel:()=>flow.register(),docArchive:()=>flow.archivePanel()});
const {esc,btn,field,selection,textarea,wrapper,openModal,tag,table,icon,money}=view;
const opts=(rows,label='title')=>[['','— Выберите —'],...rows.map(row=>[row.id,row[label]])];
const briefOpts=()=>opts(S.briefs.filter(row=>row.approved).map(row=>({...row,label:(get('deals',row.dealId)?.title||row.dealId)+' · '+row.template})),'label');
const choice=(label,name,rows,selected='',key)=>selection(label,name,opts(rows,key),selected,'required');
const fileField=(label)=>'<div class="field"><label for="os5-pdf">'+label+'</label><input id="os5-pdf" class="input" name="pdf" type="file" accept="application/pdf,.pdf" required></div>';
const check=(label,name)=>'<label class="field full"><span><input type="checkbox" name="'+name+'" required> '+label+'</span></label>';
const download=(path,label)=>'<a class="btn soft sm" href="/api/os5/'+esc(path)+'">'+esc(label)+'</a>';
const form=(type,title,fields,{key='',desc='',label='Сохранить'}={})=>{
  const body=wrapper(type,fields,key).replace(/>Создать запись<|>Сохранить изменения</,'>'+label+'<');
  openModal(title,desc,body,'wide');
};

function passwordField(create=false) {
  return `<div class="field"><label for="f-password">Пароль</label>
    <div class="workspace-password">
      <input class="input" id="f-password" name="password" type="password" required spellcheck="false" autocapitalize="none"
        ${create?'minlength="10" maxlength="128" autocomplete="new-password"':'autocomplete="current-password"'}>
      <button type="button" class="workspace-password-toggle" data-action="togglePassword" aria-label="Показать пароль" aria-controls="f-password">${icon('eye')}</button>
    </div></div>`;
}
function accountForm(create, email='', created=false) {
  const fields=(create?field('Имя','name','','text','required maxlength="80" autocomplete="name"'):'')+
    field('Электронная почта','email',email,'email','required maxlength="200" autocomplete="username"')+
    passwordField(create)+(create?field('Повторите пароль','confirmation','','password','required minlength="10" maxlength="128" autocomplete="new-password"'):'<a href="/account?recover=1">Забыли пароль?</a>')+
    (create?check('Согласен с <a href="/personal-data-consent" target="_blank" rel="noopener">обработкой персональных данных</a> и <a href="/privacy" target="_blank" rel="noopener">политикой конфиденциальности</a>','consent'):'');
  form(create?'accountCreate':'accountSwitch',create?'Добавить аккаунт':'Сменить аккаунт',fields,{
    label:create?'Получить код':'Войти',
    desc:create?'Зарегистрируйте новый клиентский аккаунт.':created?'Аккаунт создан. Введите новый пароль для входа.':'Войдите с почтой и паролем другого аккаунта.',
  });
}

function accountVerification({email,challenge}) {
  const identity='<input type="hidden" name="email" value="'+esc(email)+'"><input type="hidden" name="challenge" value="'+esc(challenge)+'">';
  const code=field('Код подтверждения','code','','text','required maxlength="4" pattern="[0-9]{4}" inputmode="numeric" autocomplete="one-time-code"');
  const confirm=wrapper('accountConfirm',identity+code,'').replace(/>Создать запись<|>Сохранить изменения</,'>Подтвердить и создать аккаунт<');
  const resend=wrapper('accountResend',identity,'').replace(/>Создать запись<|>Сохранить изменения</,'>Отправить новый код<');
  openModal('Подтвердите почту','Код отправлен на '+email+'. Он действует 10 минут.',confirm+resend,'wide');
}

function contactLink(value) {
  const contact=String(value||'').trim();
  const phone=contact.replace(/[ ()-]/g,'');
  const telegram=contact.match(/^(?:@|https:\/\/t\.me\/)([a-z][a-z0-9_]{4,31})$/i);
  if(/^\+?\d{7,15}$/.test(phone)) return ['Позвонить','tel:'+phone];
  if(telegram) return ['Telegram','https://t.me/'+telegram[1]];
  if(/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact)) return ['Написать письмо','mailto:'+contact];
}
function followUpBar(row,dealId) {
  const link=contactLink(row?.contact);
  return '<div class="card lead-quick"><strong>Следующий контакт</strong>'+
    (link?'<a class="btn soft sm" target="_blank" rel="noopener noreferrer" href="'+esc(link[1])+'">'+link[0]+'</a>':'')+
    (row?.contact?btn('Копировать контакт','copyContact:'+row.id,'soft sm'):'')+
    (owner()&&dealId?btn('Поставить задачу','followDeal:'+dealId,'primary sm'):'')+
    btn('В календарь','followCalendar:'+(row?'request':'deal')+':'+(row?.id||dealId),'soft sm')+'</div>';
}
function followDate(days) {
  const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
  return new Date(Date.parse(day)+days*86400000).toISOString().slice(0,10);
}
function followForm(calendar,key,title) {
  form(calendar?'calendarContact':'followTask',calendar?'Добавить в календарь':'Задача по сделке',
    '<input type="hidden" name="subject" value="'+esc(title)+'">'+selection('Действие','action',['Связаться','Позвонить','Отправить предложение','Уточнить решение','Проверить оплату'].map(v=>[v,v]))+
    field('Дата','due',followDate(1),'date','required min="'+followDate(0)+'"')+
    '<div class="full lead-quick">'+[0,1,3,7].map((n,i)=>btn(['Сегодня','Завтра','Через 3 дня','Через неделю'][i],'followDay:'+n,'soft sm')).join('')+'</div>',
    {key,label:calendar?'Скачать .ics':'Создать задачу',desc:title+(calendar?' · Откройте файл в календаре и сохраните событие.':'')});
}
function calendarDownload(day,title) {
  const text=title.replace(/\\/g,'\\\\').replace(/[\r\n]+/g,' ').replace(/[;,]/g,'\\$&');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ENOWAVE//CRM//RU','BEGIN:VEVENT',
    'UID:'+crypto.randomUUID()+'@enowave.ru','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z'),
    'DTSTART;VALUE=DATE:'+day.replaceAll('-',''),'SUMMARY:'+text,'END:VEVENT','END:VCALENDAR',''];
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
  a.download='ENOWAVE-'+day+'.ics';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const requestOptions=['Сайт или веб-сервис','Telegram-бот или Mini App','CRM и интеграции',
  'AI и автоматизация','Доработка проекта','Сопровождение и хостинг','Дизайн'];
function leadFields(row={}) {
  const selected=row.service==='Направление не указано'?'':row.service||'';
  const custom=!!selected&&!requestOptions.includes(selected);
  const linked=owner()&&!row.dealId&&S.clients.length?
    selection('Карточка клиента','clientId',opts(S.clients,'name'),row.clientId||''):'';
  return field('Имя заказчика · обязательно','name',row.name||'','text','required maxlength="80"')+
    field('Телефон, почта или Telegram · обязательно','contact',row.contact||'','text','required maxlength="200"')+
    `<details class="lead-direction full"><summary><span>Направление <small>необязательно</small></span>
      <strong data-direction-value>${esc(custom?'Другая задача':selected||'Выберите направление')}</strong>${icon('chevron','sm')}</summary>
      <fieldset><legend class="sr-only">Направление лида</legend>${[['','Без направления'],...requestOptions.map(value=>[value,value]),['custom','Другая задача']]
        .map(([value,label])=>`<label><input type="radio" name="serviceOption" value="${esc(value)}"
        ${value===(custom?'custom':selected)?'checked':''}> <span>${esc(label)}</span></label>`).join('')}</fieldset></details>`+
    `<div class="full" data-lead-custom ${custom?'':'hidden'}>${field('Как назвать задачу','customService',custom?row.service:'','text','maxlength="100" '+(custom?'required':''))}</div>`+
    textarea('Описание задачи · необязательно','description',row.description||'')+
    (linked?`<details class="full lead-direction" ${row.clientId?'open':''}><summary>Привязать существующего клиента</summary>${linked}</details>`:'');
}
function taskFields(row={}){
  return field('Задача','title',row.title||'','text','required maxlength="200"')+
    selection('Ответственный','assignee',[['','Не назначен'],...S.staff.map(u=>[u.id,u.name])],row.assignee||'')+
    selection('Приоритет','priority',[['normal','Обычный'],['high','Высокий'],['low','Низкий']],row.priority||'normal')+
    field('Срок','due',row.due||'','date');
}
function add(type,preset='') {
  if(type==='directProject'){
    if(!S.clients.length)return add('client');
    return form(type,'Новый проект',field('Название проекта','title','','text','required maxlength="200"')+
      choice('Клиент','clientId',S.clients,preset,'name')+choice('Ответственный','ownerId',S.staff,S.user.id,'name')+
      field('Срок согласования плана','due','','date')+'<input type="hidden" name="requestId" value="'+crypto.randomUUID()+'">',
      {label:'Создать проект',desc:'Без сделки и счёта. Доступ клиенту можно выдать отдельно в карточке проекта.'});
  }
  if(type==='task')return form('task','Новая задача',selection('Сделка','dealId',opts(S.deals),'','required')+taskFields(),{label:'Создать задачу'});
  if (type==='request') return form(type,'Новый лид',leadFields()+
    check('Клиент дал согласие на обработку данных для ответа на заявку','consent'),{label:'Создать лид'});
  if (type==='doc') return form(type,'Новый счёт-договор',choice('Подтверждённая смета','quoteId',S.quotes.map(row=>({...row,label:row.title+' · '+money(row.total)+' · v'+row.revision})),'','label')+
    field('Сумма для начала работ, ₽','start','','text','inputmode="decimal"')+textarea('График платежей и условия','terms'),{desc:'Оставьте сумму для начала пустой для полной оплаты.'});
  if(type==='payment'&&!S.docs.some(row=>row.issued&&!row.revoked))return openModal('Добавить поступление','Сначала выпустите документ по сделке. Затем выберите его при сверке оплаты.',btn('К договорам','go:documents','primary'));
  if (type==='payment') return form(type,'Поступление из банка',choice('Договор или ранее оформленный документ','invoiceId',
    S.docs.filter(row=>row.issued&&!row.revoked).map(row=>({...row,label:(row.documentFlowId?'Договор ':'Ранее оформлен ') + row.number})),preset,'label')+
    field('Сумма, ₽','amount','','text','inputmode="decimal" required')+field('Идентификатор банковской операции','reference','','text','required')+
    field('Дата по выписке','occurredOn','','date','required')+textarea('Основание и ссылка на запись выписки','proof')+
    selection('Возврат по платежу (необязательно)','refundOf',opts(S.payments.filter(row=>row.verified&&row.amount>0).map(row=>({...row,label:row.reference+' · '+money(row.amount)})),'label')));
  if (type==='membership') return form(type,'Предоставить доступ к проекту',choice('Проект','projectId',S.projects,preset)+
    choice('Пользователь','userId',S.accounts.filter(row=>row.role==='customer'),'','email')+textarea('Основание проверки полномочий','basis'));
  if (type==='mail') return form(type,'Новое письмо',field('Получатель','to','','email','required')+field('Тема','subject',preset,'text','required')+
    textarea('Текст письма','body'),{label:'Сохранить черновик',desc:'Черновик сохраняется в CRM. Перед отправкой можно выбрать ящик.'});
  view.formOpen(type,'',type==='deal'?{clientId:preset}:type==='support'?{projectId:preset||ui.activeProject,
    oneOff:['service-requests','client-requests'].includes(ui.page)}:type==='brief'?{template:preset||'Сайт'}:{});
}
const display=(rows)=>'<div class="card">'+rows.map(([label,value])=>'<div class="list-item"><div><b>'+esc(label)+'</b><small>'+esc(value||'—')+'</small></div></div>').join('')+'</div>';
const actions=(...buttons)=>'<div class="form-actions">'+buttons.join('')+'</div>';
const opened=(name,key,body)=>openModal(name,key,body,'wide');

const ticketPath=key=>(get('support',key)?.account?'account-support/':'support/')+key;
async function orderSummary(key){
  const {frameworks,order,invoice}=await os('orders/'+key);
  const linked=frameworks.find(f=>f.id===order?.framework_id);
  return '<section class="card"><h3 class="card-title">Договор и заказ</h3>'+
    (linked?'<p>Заказ № '+esc(order.number)+'</p>'+download('orders/'+key+'/contract','Рамочный договор № '+linked.number):
      actions(btn('Загрузить подписанный договор','orderContract:'+key,'soft sm'),frameworks.length?btn('Выбрать договор клиента','orderLink:'+key,'soft sm'):''))+
    (invoice?(invoice.act?download('orders/'+key+'/act','Акт № '+invoice.act):btn('Загрузить подписанный акт','orderAct:'+key,'soft sm')):'')+'</section>';
}
async function detail(type,key) {
  if (type==='deal') {
    const deal=get('deals',key);
    if (!deal) return;
    const doc=S.docs.find(row=>row.dealId===key&&!row.revoked&&!row.documentFlowId);
    const briefs=S.briefs.filter(row=>row.dealId===key);
    const quote=S.quotes.find(row=>row.dealId===key);
    const step=['new','contact','discovery','brief','offer','contract'];
    const stepIndex=step.indexOf(deal.stage);
    const next=stepIndex>=0?S.dealStages.find(stage=>stage.id===step[stepIndex+1]):null;
    const current=S.dealStages.find(stage=>stage.id===deal.stage)?.label||'—';
    const workflow='<section class="card deal-next"><div><h3 class="card-title">Текущий этап · '+esc(current)+'</h3>'+
      (next?'<p class="muted">Далее · '+esc(next.label)+'</p>':
        '<p class="muted">'+(deal.projectId?'Проект запущен. Этапы доступны в карточке проекта.':
          deal.stage==='lost'?'Сделка завершена без проекта. Чтобы продолжить, верните её в работу.':
          'Для запуска выпустите договор, проверьте подписи и сверьте аванс, если он предусмотрен.')+'</p>')+'</div>'+
      (next?btn('Перейти к этапу «'+esc(next.label)+'»','advanceDeal:'+key+':'+next.id,'primary sm'):
        deal.projectId?btn('Открыть проект','linkedProject:'+deal.projectId,'primary sm'):'')+'</section>';
    const orderPanel=owner()?await orderSummary(key):'';
    const access=owner()&&S.docflowAvailable?await os('deals/'+key+'/access'):null;
    const accessCard=access?'<section class="card"><div class="card-head"><h3 class="card-title">Доступ клиента к документам</h3>'+
      btn('Привязать аккаунт','grantDealAccess:'+key,'soft sm')+'</div>'+
      (access.items.length?access.items.map(row=>'<div class="list-item"><div><b>'+esc(row.name)+'</b><small>'+esc(row.email)+'</small></div>'+
        btn('Отозвать','revokeDealAccess:'+key+':'+id(row.user_id),'soft sm')+'</div>').join(''):
        '<p class="muted">Подтвердите аккаунт клиента, чтобы выпущенные договоры и счета появились в его кабинете до запуска проекта.</p>')+'</section>':'';
    const linkedFiles=deal.requestId&&owner()?(await request('leads/'+deal.requestId+'/attachments')).attachments.filter(f=>!f.archived):[];
    const folder=deal.requestId&&owner()?'<section class="card"><div class="card-head"><h3>Материалы сделки</h3>'+btn('Добавить документ','leadFile:'+deal.requestId,'soft sm')+'</div><p class="muted">Общие файлы с лидом. Подпись и оплату проверяйте в документах отдельно.</p>'+linkedFiles.map(f=>'<p><a href="/api/attachments/'+id(f.id)+'">'+esc(f.filename)+'</a></p>').join('')+'</section>':'';
    const body=workflow+folder+followUpBar(S.requests.find(r=>r.dealId===key),key)+display([['Название',deal.title],['Клиент',get('clients',deal.clientId)?.name||deal.clientName],['Смета',quote?money(quote.total):'Не рассчитана'],...(doc?[['Ранее оформленный документ',doc.number]]:[])])+
      (briefs.length?'<div class="card">'+table(['Бриф','Статус'],briefs.map(row=>'<tr><td>'+btn(row.template,'detail:brief:'+row.id,'sm')+'</td><td>'+tag(row.status)+'</td></tr>'))+'</div>':'')+
      orderPanel+accessCard+actions(owner()?btn('Бриф','newBrief:'+key,'soft'):'',owner()?btn('Смета','newQuote:'+key,'soft'):'',
        deal.stage!=='won'?btn('Перенести','chooseStage:deals:'+key,'soft'):'',
        deal.stage!=='won'&&(owner()||deal.ownerId===S.user.id)?btn('Сменить ответственного','assign:'+key,'soft'):'',doc?btn('Ранее оформленный документ','detail:doc:'+doc.id,'soft'):'',
        flow.action('deal',key),
        owner()&&!deal.projectId?btn('Передать в проекты','convert:'+key,'primary'):'',btn('В архив','archive:deals:'+key,'danger'));
    return opened('Сделка',deal.title,body);
  }
  if (type==='request') {
    const row=get('requests',key);
    if (!row) return;
    const [{links,archivedLinks,events},{attachments},{messages}]=await Promise.all([os('requests/'+key+'/materials'),request('leads/'+key+'/attachments'),
      request('leads/'+key+'/messages')]);
    const date=value=>new Date(value).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Moscow'});
    const eventNames={'framework-draft':'Сформирован рамочный договор 10.27',created:'Лид создан',updated:'Карточка обновлена',assigned:'Ответственный изменён',
      stage:'Этап изменён',converted:'Лид переведён в сделку','link-added':'Ссылка добавлена','link-archived':'Ссылка в архиве','link-restored':'Ссылка восстановлена'};
    const linksList=links.map(link=>`<li><div><a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${esc(link.title)}</a>
      <small>${esc(new URL(link.url).hostname)}</small></div>${btn('В архив','leadArchiveLink:'+key+':'+link.id,'sm soft')}</li>`).join('');
    const files=attachments.filter(file=>!file.archived).map(file=>{
      const path='/api/attachments/'+id(file.id);
      const preview=/\.(png|webp|jpe?g)$/i.test(file.filename)?`<img class="lead-file-preview" src="${path}?preview=image" alt="" loading="lazy" width="54" height="48">`:icon('doc');
      return `<li>${preview}<div><a href="${path}">${esc(file.filename)}</a><small>${Math.ceil(file.size/1024)} КБ · ${file.internal?'Для команды':'Клиентский файл'}</small></div>
        ${file.canArchive?btn('В архив','leadArchiveFile:'+key+':'+file.id,'sm soft'):''}</li>`;
    }).join('');
    const activity=events.map(event=>`<li><div><b>${esc(eventNames[event.action]||event.action)}</b>
      <small>${esc(date(event.created))}${event.author?' · '+esc(event.author):''}</small></div></li>`).join('');
    const archived=archivedLinks.map(link=>`<li><div>${esc(link.title)}</div>${btn('Восстановить','leadRestoreLink:'+key+':'+link.id,'soft sm')}</li>`).join('')+
      attachments.filter(file=>file.archived).map(file=>`<li><div>${esc(file.filename)}</div>${file.canArchive?btn('Восстановить','leadRestoreFile:'+key+':'+file.id,'soft sm'):''}</li>`).join('');
    return opened(row.name,'Карточка лида · '+row.status,
      followUpBar(row,row.dealId)+actions(row.stage==='new'?btn('Связались','contacted:'+key,'primary'):'',row.dealId&&(owner()||get('deals',row.dealId))||owner()&&row.stage==='qualified'?btn(row.dealId?'Открыть сделку':'В сделки','requestToDeal:'+key,'primary'):'',
        row.dealId?'':btn('Перенести','chooseStage:requests:'+key,'soft'),
        mayAssignLead(row)?btn(row.ownerId?'Сменить ответственного':'Назначить ответственного','assignLead:'+key,'soft'):'',
        btn('Редактировать','edit:request:'+key,'soft'),(S.framework?btn('Рамочный 10.27','framework:'+key,'soft'):'')+flow.action('lead',key))+
      `<div class="lead-detail-grid"><section class="card"><h3>Данные лида</h3>${display([['Контакт',row.contact],['Услуга',row.service],
        ['Описание',row.description],['Источник',row.source],['Ответственный',row.ownerName||'Без ответственного']])}</section>
        <section class="card"><h3>История изменений</h3>${activity?'<ul class="lead-material-list">'+activity+'</ul>':'<p class="muted">История пока пуста.</p>'}</section></div>
        <div class="lead-detail-grid"><section class="card"><div class="card-head"><h3>Файлы</h3>${btn('Добавить файл','leadFile:'+key,'soft sm')}</div>
          ${files?'<ul class="lead-material-list">'+files+'</ul>':'<p class="muted">Приложите файл, изображение или PDF.</p>'}</section>
        <section class="card"><div class="card-head"><h3>Ссылки</h3>${btn('Добавить ссылку','leadLink:'+key,'soft sm')}</div>
          ${linksList?'<ul class="lead-material-list">'+linksList+'</ul>':'<p class="muted">Добавьте ссылку на материалы или референсы.</p>'}</section></div>`+
      (archived?`<details class="card"><summary>Архив материалов</summary><ul class="lead-material-list">${archived}</ul></details>`:'')+
      (row.userId?`<section class="card"><h3>Переписка с клиентом</h3>${leadMessages(messages)}${btn('Написать','leadMessage:'+key,'soft')}</section>`:''));
  }
  if (type==='client') {
    const row=get('clients',key);
    if (!row) return;
    const {deals,projects}=await os('clients/'+key);
    return opened('Клиент',key,display([['Клиент',row.name],['Email',row.email],['Телефон',row.phone],['Адрес',row.address],['ИНН',row.inn]])+
      '<div class="grid equal"><div class="card"><h3 class="card-title">Сделки</h3>'+deals.map(deal=>btn(esc(deal.title),'detail:deal:'+id(deal.id),'sm')).join('')+
      '</div><div class="card"><h3 class="card-title">Проекты</h3>'+projects.map(project=>btn(esc(project.title),'detail:project:'+id(project.id),'sm')).join('')+'</div></div>'+
      actions(btn('Новая сделка','add:deal:'+key,'primary'),btn('Изменить','edit:client:'+key,'soft'),btn('В архив','archive:clients:'+key,'danger')));
  }
  if (type==='brief') {
    const row=get('briefs',key);
    if (!row) return;
    return opened('Бриф',key,display([['Версия',row.template],['Задачи',row.goal],['Состояние',row.status]])+
      actions(row.approved?btn('Составить смету','newQuote:'+row.dealId,'primary'):btn('Согласовать бриф','approveBrief:'+key,'primary'),btn('Новая версия','edit:brief:'+key,'soft')));
  }
  if (type==='doc') {
    const {invoice,client,quote,signatures}=await os('invoices/'+key);
    const actual=JSON.parse(quote.lines);
    const body=display([['Номер',invoice.number],['Заказчик',client.name],['Сумма',money(rubles(invoice.total))],
      ['Условие старта',money(rubles(invoice.start_min))],['График',invoice.terms],['SHA-256',invoice.pdf_hash]])+
      '<div class="card">'+table(['Позиция','Кол-во','Цена'],actual.map(row=>'<tr><td>'+esc(row.name)+(row.discountBps?' · скидка '+row.discountBps/100+'%':'')+'</td><td>'+Number(row.quantity)+'</td><td>'+money(rubles(row.unitAmount))+'</td></tr>'))+'</div>'+
      (signatures.length?'<div class="card"><h3 class="card-title">Подписанные экземпляры</h3>'+signatures.map(signature=>'<div class="list-item"><div><b>'+
        esc(signature.created)+'</b><small>'+esc(signature.review_basis||'Подписи ожидают проверки')+'</small></div>'+
        download('signatures/'+id(signature.id)+'/pdf','Скачать')+(signature.reviewed_at?'':btn('Проверить','reviewSignature:'+id(signature.id),'soft sm'))+'</div>').join('')+'</div>':'')+
      actions(invoice.revoked_at?'':invoice.issued_at?download('invoices/'+key+'/pdf','Скачать счёт-договор')+btn('Загрузить подписанный PDF','signed:'+key,'soft')+
        btn('Добавить поступление','add:payment:'+key,'soft'):btn('Выпустить PDF','issue:'+key,'primary'),invoice.revoked_at?'':btn('Отозвать','revoke:'+key,'danger'));
    return opened('Ранее оформленный счёт-договор',invoice.number,body);
  }
  if (type==='payment') {
    const row=get('payments',key);
    return opened('Оплата',key,display([['Основание',row.number],['Сумма',money(row.amount)],['Запись банка',row.reference],['Выписка',row.proof],['Состояние',row.verified?'Сверено':'Ожидает сверки']])+
      actions(row.verified?'':btn('Подтвердить сверку','verifyPay:'+key,'primary'),row.verified?flow.action('payment',key):''));
  }
  if (type==='project') {
    const {project,milestones,documents,infrastructure}=await os('projects/'+key);
    const body=display([['Проект',project.title],['Заказчик',project.client_name]])+'<div class="card"><h3 class="card-title">Ход проекта</h3>'+
      milestones.map(row=>'<div class="list-item"><div><b>'+esc(row.title)+'</b><small>'+(row.approved_at?'Согласован':row.ready_at?'На согласовании':'Впереди')+'</small></div>'+
        (!row.ready_at&&owner()?btn('На согласование','readyMilestone:'+key+':'+Number(row.position),'soft sm'):'')+'</div>').join('')+'</div>'+
      actions(...documents.map(row=>download('invoices/'+id(row.id)+'/pdf',row.number)),flow.action('project',key),owner()?btn('Доступ к проекту','add:membership:'+key,'soft'):'',btn('Новое обращение','add:support:'+key,'soft'));
    return opened('Проект',project.title,body);
  }
  if (type==='support') {
    const row=get('support',key);
    if (!row) return;
    const {messages}=await os(ticketPath(key)+'/messages');
    return opened(row.title,'Обращение',display([['Сообщение',row.body],['Тип',row.type]])+
      '<div class="card">'+messages.map(message=>'<div class="list-item"><div><b>'+esc(message.author)+'</b><small>'+esc(message.body)+'</small></div></div>').join('')+'</div>'+
      wrapper('reply',textarea('Ответ','body'),key).replace('>Сохранить изменения<','>Отправить ответ<')+
      actions(row.account?'':flow.action('request',key),!row.account&&!ui.clientPortal&&S.docflowAvailable?btn('Классифицировать','flowClassify:'+key,'soft'):'',
        ui.clientPortal?'':btn(row.status==='Закрыто'?'Открыть снова':'Завершить обращение','resolveSupport:'+key,'soft')));
  }
  if (type==='mail') {
    const row=get('mail',key);
    return form('mail','Черновик',field('Получатель','to',row.to,'email','required')+
      field('Тема','subject',row.subject,'text','required')+textarea('Текст','body',row.body),{key,desc:'Сохраните изменения и нажмите «К отправке» в списке черновиков.'});
  }
  if (type==='user') {
    const row=get('accounts',key);
    return opened('Аккаунт',key,display([['Номер кабинета','№'+row.number],['Имя',row.name],['Email',row.email],['Роль',row.role],['Дата регистрации',row.date]])+
      actions(row.role==='customer'?btn('Что видит клиент','supportView:'+key,'soft')+btn('Создать лид','userLead:'+key,'primary')+btn('Доступ к проекту','userAccess:'+key,'soft')+btn('Уведомить','composeNotice:'+key,'soft'):'',row.role==='owner'?'':btn('Изменить роль','edit:user:'+key,'soft')));
  }
  if (type==='partner') {
    const row=get('partners',key);
    return opened('Партнёр',key,display([['Партнёр',row.name],['Ссылка',location.origin+'/?ref='+row.code],['Заявки',String(row.requests)],['Статус',row.active?'Активен':'Пауза']])+
      actions(btn('Копировать ссылку','copyPartner:'+key,'soft'),btn(row.active?'Приостановить':'Возобновить','togglePartner:'+key,'soft')));
  }
  if (type==='service') {
    const row=get('services',key);
    return form('editPrice','Изменить услугу',field('Название','name',row.name,'text','required maxlength="200"')+
      selection('Категория','groupId',[...new Map(S.services.map(s=>[s.groupId,s.groupName]))],row.categoryId,'required')+
      textarea('Состав работ','scope',row.scope)+selection('Единица','period',[['once','За работу'],['month','Месяц'],['year','Год'],['hour','Час'],['km','Километр']],row.period)+
      selection('Доступность','active',[['yes','В продаже'],['no','Скрыта']],row.active?'yes':'no')+
      '<input type="hidden" name="revision" value="'+row.revision+'">'+
      field('Цена, ₽','amount',String(row.price),'text','required inputmode="decimal"')+
      '<input type="hidden" name="previous" value="'+Math.round(row.price*100)+'">',
      {key,label:'Сохранить услугу',desc:'Уже оформленные сметы сохранят прежнюю цену.'});
  }
}
let dealDraft=null;
let mutation=false;
async function saved(message='Сохранено', after) {
  view.closeModal();
  await refresh();
  if (after) await after();
  notify(message);
}
async function move(type,key,stage) {
  const record=get(type,key);
  if (record&&stage!==boardStage(type,record)) await os(type+'/'+key+'/stage','POST',{stageId:stage,version:record.version});
  if(type==='requests'&&stage==='qualified'&&owner()) return handoffLead(key);
  return saved('Карточка перенесена');
}
async function openHandoff(deal) {
  await view.navigate('deals');
  await detail('deal',id(deal.id));
  notify(deal.existing?'Сделка уже создана':'Лид перенесён в сделки · На связи');
}
function handoffForm(row,draft={}) {
  return form('convertRequest','Выберите клиента для сделки',
    field('Название сделки','title',draft.title||(row.service==='Направление не указано'?row.name:row.service)||row.name,'text','required')+
    choice('Существующий клиент','clientId',S.clients,draft.clientId||row.clientId||'','name')+
    '<div class="full">'+btn('Создать клиента','clientForRequest:'+row.id,'soft sm')+'</div>',
    {key:row.id,label:'Перенести в сделки',desc:'Уточните карточку клиента. После переноса сделка откроется на этапе «На связи».'});
}
async function handoffLead(key) {
  try {return await openHandoff(await os('requests/'+key+'/convert','POST',{auto:true}));}
  catch(error) {
    if(!error.result?.needsClient) throw error;
    await refresh();
    handoffForm(get('requests',key));
  }
}
function fieldText(type, title, label, key) {
  return form(type,title,textarea(label,'basis'),{key,label:'Подтвердить'});
}
function quoteFields(index) {
  return choice('Позиция прайса','lineCode'+index,S.services.filter(row=>row.active&&row.period==='once').map(row=>({...row,label:row.name+' · '+money(row.price)})),'','label')+
    field('Количество','lineQuantity'+index,'1','number','min="1" max="1000" required')+
    field('Скидка за единицу, %','lineDiscount'+index,'0','number','min="0" max="99.99" step="0.01" required');
}
function newQuote(dealId) {
  const options=briefOpts();
  const selected=S.briefs.find(row=>row.dealId===dealId&&row.approved)?.id;
  return form('quote','Смета',selection('Согласованный бриф','briefId',options,selected||'','required')+
    quoteFields(0)+'<div class="full"></div><div class="full">'+btn('Добавить строку','quoteLine','soft sm')+'</div>',{label:'Создать смету'});
}
const pdfData=(file,limit=524288)=>new Promise((resolve,reject)=>{
  if (!file?.size||file.size>limit) return reject(Error(limit>524288?'Выберите PDF не больше 1 МБ':'Выберите PDF не больше 512 КБ'));
  const reader=new FileReader();
  reader.addEventListener('load',()=>resolve(reader.result.split(',')[1]),{once:true});
  reader.addEventListener('error',()=>reject(Error('Файл не удалось прочитать')),{once:true});
  reader.readAsDataURL(file);
});
const flow=documentWorkspace({S,ui,os,view,form,choice,check,download,pdfData,notify});

function edit(type,key) {
  if(type==='partner'){
    const row=get('partners',key);
    return form('editpartner','Условия промокода',field('Выгода','benefit',row.benefit,'text','maxlength=200 list="benefits"')+'<datalist id="benefits"><option value="Бесплатная консультация"></datalist>'+field('Действует по дату включительно · МСК','until',row.until,'date')+field('Название услуги · пусто для всех','service',row.service,'text','maxlength=100'),{key});
  }
  const fields={
    request:()=>leadFields(get('requests',key)),
    deal:()=>field('Название сделки','title',get('deals',key).title,'text','required'),
    task:()=>{const row=get('tasks',key);return taskFields(row);},
    infra:()=>selection('Размещение','location',places,get('infrastructure',key).location)+field('Оплачено до','until',get('infrastructure',key).until,'date','required'),
    user:()=>selection('Роль','role',[['client','Клиент'],['manager','Менеджер']],get('accounts',key).role==='manager'?'manager':'client')+
      field('Комментарий · необязательно','basis','','text','maxlength=1200'),
  };
  if (fields[type]) return form('edit'+type,'Редактировать запись',fields[type](),{key});
  if (type==='mail') return detail('mail',key);
  if (type==='brief') return view.formOpen('brief',key);
  if (type==='client') return view.formOpen('client',key);
}

async function onAction(el) {
  if(el.dataset.action==='importLeads'&&owner())return (await import('./lead-import.js')).importLeads(view,os,refresh);
  const [verb,type,key,sub]=el.dataset.action.split(':');
  if(verb.startsWith('flow')&&verb!=='flowInfo') return flow.dispatch(verb,type,key);
  if(verb==='menuPreset'&&!ui.clientPortal){menuPreset(type,staffNav());view.render();return notify('Меню обновлено')}
  if(['draftBox','seenNotice','noticeRefresh','composeNotice','supportView','writeBox','readBox','readMessage'].includes(verb))return officeAction(verb,type,key,view,form,refresh,notify);
  if(verb==='registrations'&&owner()){await view.navigate('users');ui.tab='Без обращений';return view.render()}
  if(verb==='framework'&&owner()){
    const row=get('requests',type);
    return form('draftFramework','Рамочный договор 10.27',
      selection('Назначение заказа','kind',[['','Выберите назначение'],['B2B','B2B · для бизнеса'],['B2C','B2C · для личных нужд']],'','required')+
      field('Номер договора','contract_number','','text','required maxlength="70"')+
      field('Дата договора','date',followDate(0),'date','required')+
      field('Подписант','customer_signer',row.name,'text','required')+
      textarea('Заказчик в преамбуле · обязательно','customer_preamble',row.name)+
      textarea('Реквизиты заказчика · обязательно','customer_requisites',row.name+'\n'+row.contact),
      {key:type,label:'Скачать черновик DOCX',desc:'Без первого заказа. Проверьте ФИО, полномочия и реквизиты. Приложение останется незаполненным. Черновик не меняет статус подписания.'});
  }
  if(verb==='userLead'&&owner()){
    const user=get('accounts',type);
    if(user?.role!=='customer')return;
    return form('request','Обращение клиента','<input type="hidden" name="accountId" value="'+esc(user.id)+'">'+
      leadFields({name:user.name,contact:user.email})+check('Клиент обратился и дал согласие на обработку данных','consent'),
      {desc:'Заявка и её описание появятся у клиента. Указывайте только согласованные сведения.',label:'Создать лид'});
  }
  if(verb==='userAccess'&&owner())return form('membership','Доступ к проекту',choice('Проект','projectId',S.projects)+
    choice('Аккаунт','userId',S.accounts.filter(a=>a.role==='customer'),type,'email')+textarea('Основание проверки полномочий','basis'),{label:'Предоставить доступ'});
  if(verb==='taskDeal'&&owner()){await view.navigate('deals');return detail('deal',type);}
  if(verb==='contacted'&&get('requests',type)?.stage==='new')return move('requests',type,'contact');
  if(verb==='copyContact'){
    const value=get('requests',type)?.contact;
    if(value){await navigator.clipboard.writeText(value);notify('Контакт скопирован');}
    return;
  }
  if(verb==='followDay'){
    el.closest('form').elements.due.value=followDate(Number(type));
    return;
  }
  if(verb==='followDeal'&&owner())return followForm(false,type,get('deals',type)?.title||'Сделка');
  if(verb==='followCalendar'){
    const row=get(type==='request'?'requests':'deals',key);
    return followForm(true,key,row.name||row.title);
  }
  if(verb==='leadLink')return form(verb,'Ссылка в карточке лида',field('Название','title','','text','required maxlength="140"')+
    field('Адрес HTTPS','url','','url','required maxlength="1800"'),{key:type,label:'Добавить ссылку'});
  if(verb==='leadFile')return form(verb,'Файл в карточке лида',selection('Тип документа','category',['Материал','Подписанный договор','Счёт','Акт','Приложение','Другое'])+
    '<div class="field full"><label for="lead-upload">Выберите файл</label><input class="input" id="lead-upload" name="file" type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.txt" required></div>',
    {key:type,label:'Загрузить файл',desc:'PDF, DOCX, PNG, JPG, WebP или TXT до 2 МБ. Файл виден только команде.'});
  if(verb==='leadRestoreLink'||verb==='leadRestoreFile') {
    if(verb==='leadRestoreLink')await os('requests/'+type+'/materials/'+id(key),'PUT',{archived:false});
    else await request('attachments/'+id(key),'PUT',{archived:false});
    return saved('Материал восстановлен',()=>detail('request',type));
  }
  if(verb==='leadArchiveLink'||verb==='leadArchiveFile')return form(verb,'Перенести в архив',
    '<input type="hidden" name="item" value="'+esc(key)+'">'+check('Убрать материал из активной карточки','confirmed'),{key:type,label:'В архив'});
  if(verb==='clientIntakeForm'&&ui.clientPortal)return form(verb,'Обсудить проект',
    field('Имя','name',S.profile.name,'text','required maxlength="80"')+
    field('Телефон или почта','contact',S.profile.email,'text','required maxlength="200"')+
    field('Что нужно','service','','text','required maxlength="100"')+textarea('Опишите задачу','description')+
    check('Согласен на <a href="/personal-data-consent" target="_blank" rel="noopener">обработку персональных данных</a> для ответа на заявку','consent'),
    {label:'Отправить заявку'});
  if(verb==='portalRefresh'&&ui.clientPortal) {
    await refresh();
    return notify(S.portalHasProjects?'Доступ к проекту открыт':'Проект пока не подключён');
  }
  if(verb==='clientLead'&&ui.clientPortal)return clientLead(type);
  if(verb==='leadMessage')return form(verb,'Сообщение',textarea('Ваше сообщение','text'),{key:type,label:'Отправить'});
  if (verb==='togglePassword') {
    const input=el.parentElement.querySelector('input');
    const visible=input.type==='password';
    input.type=visible?'text':'password';
    el.setAttribute('aria-label',visible?'Скрыть пароль':'Показать пароль');
    el.innerHTML=icon(visible?'eyeOff':'eye');
    return;
  }
  if (verb==='go') return view.navigate(type||el.dataset.value);
  if (verb==='tab') { ui.tab=type||el.dataset.value; return view.render(); }
  if (verb==='settings') {
    view.navigate(ui.clientPortal?'client-settings':'settings');
    ui.tab=ui.clientPortal?'':type;
    return view.render();
  }
  if (verb==='directory') return view.directory();
  if (verb==='toggleMotion') return toggleMotion();
  if (verb==='flowInfo') return view.flowInfo();
  if (verb==='pop') {
    view.pop(el.dataset.value);
    if (ui.pop==='bell') {
      const visibleUnread=S.notifications.slice(0,3).filter(row=>!row.read);
      await readNotifications(visibleUnread);
      if (visibleUnread.length) {
        const restoreFocus=document.activeElement===el;
        view.render();
        if (restoreFocus) document.querySelector('[data-action="pop"][data-value="bell"]')?.focus({preventScroll:true});
      }
    }
    return;
  }
  if (verb==='closePop') {ui.pop='';return view.renderPop();}
  if (verb==='closeModal') {
    const draft=dealDraft;
    dealDraft=null;
    if (draft) return view.formOpen('deal','',draft);
    return view.closeModal();
  }
  if (verb==='archivePolicy') return openModal('Правила хранения','Архив', '<p class="notice">Архивные карточки можно восстановить. Финансовые документы и подтверждения остаются в учёте.</p>');
  if (verb==='detail') return detail(type,key||el.dataset.id);
  if(verb==='chooseAvatar'||verb==='removeAvatar'){
    const remove=verb==='removeAvatar';
    return form('avatar',remove?'Удалить фото?':'Фото профиля',remove?'<input type="hidden" name="remove" value="1">':
      field('PNG, JPEG или WebP до 3 МБ','photo','','file','accept="image/png,image/jpeg,image/webp" required')+
      '<img alt="Предпросмотр" class="profile-preview" width="96" height="96" hidden>',
      {label:remove?'Удалить':'Сохранить фото'});
  }
  if (verb==='add') {
    if(type==='request'&&owner()&&!S.clients.length) applyData({clients:await os('clients')});
    if (type==='client'&&document.querySelector('form[data-form="deal"]')) dealDraft=Object.fromEntries(new FormData(document.querySelector('form[data-form="deal"]')));
    if (type==='payment'&&!S.payments.length) applyData({payments:await os('payments')});
    return add(type,key);
  }
  if (verb==='edit') return edit(type,key);
  if (verb==='requestToDeal') {
    const row=get('requests',type);
    if(!row)return;
    if (row.dealId) {
      await view.navigate('deals');
      return detail('deal',row.dealId);
    }
    if(row.stage!=='qualified')return notify('Сначала перенесите лид в «Квалифицированный лид».');
    return handoffLead(type);
  }
  if (verb==='clientForRequest') {
    dealDraft={...Object.fromEntries(new FormData(document.querySelector('form[data-form="convertRequest"]'))),requestId:type};
    return view.formOpen('client','',{name:get('requests',type)?.name});
  }
  if (verb==='grantDealAccess'&&owner()) {
    const [{items},{items:accounts}]=await Promise.all([os('deals/'+type+'/access'),os('users')]);
    const linked=new Set(items.map(row=>row.user_id));
    const available=accounts.filter(row=>row.role==='client'&&!linked.has(row.id));
    if(!available.length)return notify('Нет зарегистрированных аккаунтов клиента для привязки.');
    return form(verb,'Доступ клиента к документам',choice('Аккаунт клиента','userId',available,'','email')+
      textarea('Как подтверждены полномочия клиента','basis'),{key:type,label:'Предоставить доступ'});
  }
  if (verb==='revokeDealAccess'&&owner()) return form(verb,'Отозвать доступ к документам сделки',
    '<p>Доступ, предоставленный отдельно через проект или ссылку, управляется в их карточках.</p>',
    {key:type+':'+key,label:'Отозвать доступ'});
  if (verb==='assign'||verb==='assignLead') {
    const record=get(verb==='assignLead'?'requests':'deals',type);
    if (verb==='assignLead'&&!mayAssignLead(record)) return;
    if (!S.staff.length) applyData({staff:await os('staff')});
    return form(verb,'Ответственный',choice('Сотрудник','userId',
      verb==='assignLead'?S.staff.filter(person=>person.canOwnLead):S.staff,record.ownerId,'name'),{key:type});
  }
  if (verb==='chooseStage') {
    const isLead=type==='requests';
    const isProject=type==='projects';
    const record=get(type,key);
    if (!record) return;
    const stages=isLead?leadStages.filter(row=>!row.locked):isProject?projectBoardStages:S.dealStages.filter(row=>row.id!=='won');
    const fields=`<fieldset class="stage-picker full"><legend>${isProject?'Рабочий статус':'Этап воронки'}</legend>
      ${stages.map(stage=>`<label><input type="radio" name="stage" value="${esc(stage.id)}"
        ${stage.id===boardStage(type,record)?'checked':''} ${!canDrop(type,record,stage.id)?'disabled':''} required>
        <span>${esc(stage.label)}${stage.id===boardStage(type,record)?'<small>Текущий</small>':''}
        ${!canDrop(type,record,stage.id)?'<small>После согласования всех этапов</small>':''}</span></label>`).join('')}</fieldset>`;
    return form(isProject?'projectStageMove':isLead?'leadStageMove':'stageMove','Перенести карточку',fields,
      {key,label:'Перенести',desc:isLead?record.service:record.title});
  }
  if(verb==='advanceDeal') {
    const deal=get('deals',type);
    if(!deal)return;
    await os('deals/'+type+'/stage','POST',{stageId:key,version:deal.version});
    return saved('Этап сделки обновлён',()=>detail('deal',type));
  }
  if(verb==='linkedProject') {
    await view.navigate('projects');
    return detail('project',type);
  }
  if (verb==='resolveSupport') {
    const closed=get('support',type).status==='Закрыто';
    await os(ticketPath(type)+'/resolve','POST',{resolved:!closed});
    return saved(closed?'Обращение открыто снова':'Обращение завершено');
  }
  if (verb==='newBrief') return view.formOpen('brief','',{dealId:type});
  if (verb==='newQuote') return newQuote(type);
  if (verb==='quoteLine') {
    const grid=el.closest('.form-grid'), index=grid.querySelectorAll('[name^="lineCode"]').length;
    if (index<30) el.parentNode.insertAdjacentHTML('beforebegin',quoteFields(index));
    if (index===29) el.disabled=true;
    return;
  }
  if (verb==='stageEditor') return view.stageEdit('deals');
  if (verb==='deleteStage') {
    await os('stages/'+key,'DELETE',{});
    await refresh();
    return view.stageEdit('deals');
  }
  if (verb==='convert') {
    const project=await os('deals/'+type+'/project','POST',{});
    await view.navigate('projects');
    await detail('project',id(project.id));
    return notify(project.existing?'Проект уже создан':'Проект готов к работе');
  }
  if (verb==='approveBrief') return fieldText('approveBrief','Согласовать бриф','Основание согласования с заказчиком',type);
  if (verb==='verifyPay') return form(verb,'Подтверждение по банку',textarea('Как проверили выписку','basis')+
    '<label class="field full"><span><input type="checkbox" name="startProject" checked> Передать в проекты, если договор подписан и аванса достаточно</span></label>',
    {key:type,label:'Подтвердить сверку'});
  if (verb==='revoke') return fieldText('revoke','Отозвать счёт-договор','Причина отзыва',type);
  if (verb==='reviewSignature') return form(verb,'Проверка подписи',textarea('Основание проверки','basis')+
    check('Проверены подписи обеих сторон именно этой версии','bothParties'),{key:type,label:'Подтвердить'});
  if (verb==='signed'||verb==='issue') return form(verb,verb==='issue'?'Выпуск счёта-договора':'Подписанный экземпляр',
    fileField('Файл PDF')+(verb==='issue'?check('Сверены смета, реквизиты и график платежей','reviewed'):''),
    {key:type,label:verb==='issue'?'Выпустить':'Загрузить'});
  if (verb==='approveMilestone'||verb==='readyMilestone') {
    await os('projects/'+type+'/milestones/'+key,verb==='readyMilestone'?'PUT':'POST',{});
    return saved(verb==='readyMilestone'?'Этап на согласовании':'Этап согласован',verb==='readyMilestone'?()=>detail('project',type):null);
  }
  if (verb==='archive') {await os(type+'/'+key+'/archive','POST',{});return saved('Перенесено в архив');}
  if(verb==='purge'){
    const row=get('archive',type);
    return form('purge','Удалить навсегда?',field('Введите УДАЛИТЬ','confirm','','text','required autocomplete="off"')+
      '<input type="hidden" name="archivedAt" value="'+esc(row.archivedAt)+'">',{key:type,label:'Удалить навсегда',desc:esc(row.label)+' · Восстановить запись после удаления нельзя. Связанные записи защищены.'});
  }
  if (verb==='restore') {await os(get('archive',type).collection+'/'+type+'/restore','POST',{});return saved('Восстановлено');}
  if (verb==='taskDone') {await os('tasks/'+type+'/done','POST',{done:!get('tasks',type).done});return saved('Задача обновлена');}
  if (verb==='read'||verb==='readAll') {
    await readNotifications(S.notifications.filter(row=>!row.read&&(verb==='readAll'||row.id===type)));
    await refresh();
    if (verb==='read') {
      if (ui.page!=='requests') applyData({requests:await os('requests')});
      return detail('request',type);
    }
    return;
  }
  if (verb==='copyPartner') {await navigator.clipboard.writeText(location.origin+'/?ref='+get('partners',type).code);return notify('Ссылка скопирована');}
  if (verb==='togglePartner') {
    await os('partners/'+type+'/toggle','POST',{active:!get('partners',type).active});
    return saved('Статус партнёра обновлён');
  }
  if (verb==='appearance'||verb==='resetAppearance') {
    const next=verb==='resetAppearance'?defaultAppearance:{...S.appearance,[type]:key};
    viewResult(await os('preferences','PUT',{...next,theme:'light',density:next.density==='comfort'?'comfortable':next.density}));
    ui.pop='';
    return view.render();
  }
  if (verb==='switch') {
    S.notify=(await os('alert-settings','PUT',{key:type,enabled:!S.notify[type]})).settings;
    return view.render();
  }
  if (verb==='briefTemplate') return view.formOpen('brief','',{template:type});
  if (verb==='mailTpl') return officeAction('writeBox','info',type,view,form,refresh,notify);
  if(owner()&&['orderContract','orderLink','orderAct'].includes(verb)){
    const {frameworks,invoice}=await os('orders/'+type);
    const act=verb==='orderAct',link=verb==='orderLink';
    return form(verb,act?'Подписанный акт':'Заказ по рамочному договору',
      (link?selection('Рамочный договор','frameworkId',frameworks.map(f=>[f.id,f.kind+' · '+f.number+' · '+f.signed_on]),'','required'):
      (act?'<input type="hidden" name="invoiceId" value="'+esc(invoice.id)+'">':selection('Тип договора','kind',['B2B','B2C'],'B2B')+
      field('Номер договора','contractNumber','','text','required maxlength="80"')+field('Дата подписания','date','','date','required'))+
      field('Подписанный PDF до 512 КБ','pdf','','file','accept=".pdf" required'))+
      field(act?'Номер акта':'Номер заказа','number','','text','required maxlength="80"')+
      check('Сверил стороны, реквизиты и подписи','reviewed'),{key:type,label:'Сохранить',desc:'После подтверждения файл нельзя заменить. Для каждого заказа используйте отдельную сделку.'});
  }
  if(verb==='renewal'&&owner()){
    const item=get('infrastructure',type);
    return form('renewal','Счёт на продление',field('Новый срок','end','','date','required min="'+item.until+'"')+
      field('Сумма, ₽','amount','','text','required inputmode="decimal"')+field('Счёт PDF до 512 КБ','pdf','','file','accept=".pdf" required'),
      {key:type,desc:'Клиент получит уведомление в кабинете. Оплата подтверждается отдельно.',label:'Выставить счёт'});
  }
  if(verb==='verifyRenewal'&&owner()){
    const row=S.renewals.find(r=>r.id===type);
    return form('verifyRenewal','Сверка оплаты',field('Поступило, ₽','amount','','text','required inputmode="decimal"')+
      check('Проверил поступление по выписке','received'),{key:type,label:'Подтвердить оплату',desc:'Сумма счёта — '+money(row.amount/100)});
  }
  if (verb==='maintenanceAdd'&&owner()) return form(verb,'Добавить обслуживание',
    choice('Проект','projectId',S.projects,'','title')+
    field('Название услуги','title','','text','required maxlength="200"')+
    field('Начало','starts',todayInMoscow(),'date','required')+field('Окончание','ends','','date')+
    selection('Период оплаты','cycle',[['month','Месяц'],['quarter','Квартал'],['year','Год']],'month')+
    field('Стоимость за период, ₽','cost','','text','inputmode="decimal"')+
    field('Лимит в месяц, мин','monthlyMinutes','','number','required min="1" max="44640" step="1"'),
    {desc:'Например, для поддержки сайта 2 часа в месяц укажите 120 минут.'});
  if (verb==='maintenanceDetail') return maintenanceDetail(type);
  if (verb==='maintenanceWork') return form(verb,'Записать выполненные работы',
    field('Дата работ','workedOn',todayInMoscow(),'date','required max="'+todayInMoscow()+'"')+
    field('Минуты','minutes','','number','required min="1" max="1440" step="1"')+
    textarea('Что сделали','note'),{key:type,label:'Записать время'});
  if (verb==='maintenanceToggle'&&owner()) {
    await os('maintenance/'+type,'PUT',{active:!get('maintenance',type).active});
    return saved('Статус обслуживания обновлён',()=>maintenanceDetail(type));
  }
  if (verb==='accountSwitch'||verb==='accountCreate') return accountForm(verb==='accountCreate');
  if (verb==='accountLogout') {await request('logout','POST',{});return location.assign('/');}
}
function leadMessages(messages) {
  return messages.length?'<ul class="lead-material-list">'+messages.map(item=>'<li><div><b>'+
    esc(item.name)+'</b><p>'+esc(item.text)+'</p></div></li>').join('')+'</ul>':'<p class="muted">Сообщений пока нет.</p>';
}
async function clientLead(key) {
  const row=S.portalLeads.find(lead=>lead.id===key);
  if(!row)return;
  const {messages}=await request('leads/'+key+'/messages');
  return opened(row.service,row.pipelineStatus||row.status,display([['Задача',row.description]])+
    '<section class="card"><h3>Переписка</h3>'+leadMessages(messages)+btn('Написать','leadMessage:'+key,'soft')+'</section>');
}
async function maintenanceDetail(key) {
  const plan=get('maintenance',key);
  if (!plan) return;
  const {work}=await os('maintenance/'+key);
  return opened(plan.title,plan.client_name+' · '+plan.project_title,
    display([['Лимит в месяц',duration(plan.monthly_minutes)],['Использовано в этом месяце',duration(Number(plan.used_minutes))],
      ['Остаток',duration(Math.max(0,plan.monthly_minutes-Number(plan.used_minutes)))],['Статус',plan.active?'Активно':'На паузе']])+
    '<div class="card"><h3 class="card-title">Журнал работ</h3>'+
    table(['Дата','Работа','Сотрудник','Время'],work.map(row=>'<tr><td>'+esc(row.worked_on)+'</td><td>'+esc(row.note)+
      '</td><td>'+esc(row.actor_name||'—')+'</td><td>'+duration(row.minutes)+'</td></tr>'))+'</div>'+
    actions(flow.action('maintenance',key),plan.active?btn('Записать время','maintenanceWork:'+key,'primary'):'',
      owner()?btn(plan.active?'Приостановить':'Возобновить','maintenanceToggle:'+key,'soft'):''));
}
async function readNotifications(rows) {
  for (const row of rows) {
    await os('notifications/'+row.id+'/read','POST',{});
    row.read=true;
  }
}
function viewResult(result) {applyData({preferences:result});}

async function submit(element) {
  const data=Object.fromEntries(new FormData(element));
  const type=element.dataset.form,key=element.dataset.id;
  if(type==='avatar'){
    const image=data.remove?null:element.dataset.preview;
    if(!data.remove&&!image)throw Error('Дождитесь предпросмотра или выберите другой файл');
    await os('avatar','PUT',{image});
    S.avatar=image;
    return saved('Фото профиля обновлено');
  }
  if(type==='purge'){
    await os(get('archive',key).collection+'/'+key+'/purge','POST',data);
    return saved('Запись удалена');
  }
  if(type==='directProject'){
    await os('projects','POST',data);
    return saved('Проект создан');
  }
  if(type==='editPrice'){
    const amount=minor(data.amount);
    if(!amount)throw Error('Стоимость должна быть больше нуля');
    await os('prices/'+encodeURIComponent(key),'PUT',{amount,previous:Number(data.previous),revision:Number(data.revision),offer:{name:data.name,scope:data.scope,period:data.period,groupId:data.groupId,active:data.active==='yes'}});
    return saved('Услуга обновлена');
  }
  if(type==='draftFramework'){
    const {docx}=await os('framework/'+key,'POST',data);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(docx),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
    link.download='ENOWAVE-'+data.kind+'-'+data.date+'.docx';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    return saved('Черновик сформирован',()=>detail('request',key));
  }
  if(type==='publishNotice'){
    await os('notices','POST',{...data,confirm:data.confirm==='on'});
    return saved('Уведомление опубликовано в кабинете');
  }
  if(type==='sendBox'){
    const result=await os('mailbox/'+(data.sender||key)+'/send','POST',data);
    if(!result.accepted)throw Error('Отправка не подтверждена');
    return saved('Почтовый сервер принял письмо');
  }
  if(type==='calendarContact'){
    calendarDownload(data.due,data.action+' · '+data.subject);
    return view.closeModal();
  }
  if(type==='followTask'&&owner()){
    await os('tasks','POST',{dealId:key,title:data.action+' · '+(get('deals',key)?.title||'Сделка').slice(0,80),dueOn:data.due});
    return saved('Задача добавлена на '+data.due.split('-').reverse().join('.'));
  }
  if(type.startsWith('flow')) return flow.submit(type,key,data);
  if(type==='clientIntakeForm'&&ui.clientPortal) {
    await request('leads','POST',{...data,consent:data.consent==='on',consentVersion:LEGAL_VERSION});
    return saved('Заявка отправлена');
  }
  if(type==='leadMessage') {
    await request('leads/'+key+'/messages','POST',data);
    return saved('Сообщение отправлено',()=>ui.clientPortal?clientLead(key):detail('request',key));
  }
  if(type==='leadLink') {
    await os('requests/'+key+'/materials','POST',data);
    return saved('Ссылка добавлена',()=>detail('request',key));
  }
  if(type==='leadFile') {
    const file=data.file;
    if(!file?.size||file.size>2097152)throw Error('Выберите файл размером до 2 МБ');
    const base64=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.onerror=()=>reject(Error('Не удалось прочитать файл'));
      reader.readAsDataURL(file);
    });
    await request('leads/'+key+'/attachments','POST',{filename:(data.category==='Материал'?'':data.category+' — ')+file.name,base64,internal:true});
    return saved('Файл добавлен',()=>detail('request',key));
  }
  if(type==='leadArchiveLink'||type==='leadArchiveFile') {
    if(data.confirmed!=='on')return;
    if(type==='leadArchiveLink')await os('requests/'+key+'/materials/'+id(data.item),'PUT',{});
    else await request('attachments/'+id(data.item),'PUT',{archived:true});
    return saved('Материал в архиве',()=>detail('request',key));
  }
  if (type==='login'||type==='accountSwitch') {
    await request('login','POST',{email:data.email,password:data.password});
    return type==='accountSwitch'?location.assign('/cabinet'):location.reload();
  }
  if (type==='accountCreate') {
    if(data.password!==data.confirmation)throw new Error('Пароли не совпадают');
    return accountVerification(await request('register','POST',{name:data.name,email:data.email,password:data.password,consent:data.consent==='on',consentVersion:LEGAL_VERSION}));
  }
  if (type==='accountConfirm') {
    await request('register/confirm','POST',data);
    return accountForm(false,data.email,true);
  }
  if (type==='accountResend') {
    return accountVerification(await request('register/resend','POST',data));
  }
  if(['orderContract','orderLink','orderAct'].includes(type)){
    await os('orders/'+key+(type==='orderAct'?'/act':'/link'),'POST',{...data,reviewed:!!data.reviewed,pdf:data.pdf?await pdfData(data.pdf):undefined});
    return saved('Документ сохранён',()=>detail('deal',key));
  }
  if(type==='renewal'){
    await os('renewals','POST',{itemId:key,start:get('infrastructure',key).until,end:data.end,amount:minor(data.amount),pdf:await pdfData(data.pdf)});
    return saved('Счёт выставлен');
  }
  if(type==='verifyRenewal'){
    await os('renewals/'+key+'/verify','POST',{amount:minor(data.amount),received:!!data.received});
    return saved('Продление оплачено');
  }
  if (type==='maintenanceAdd') {
    await os('maintenance','POST',{...data,cost:data.cost?minor(data.cost):null,monthlyMinutes:Number(data.monthlyMinutes)});
    return saved('Обслуживание добавлено');
  }
  if (type==='maintenanceWork') {
    await os('maintenance/'+key+'/work','POST',{...data,minutes:Number(data.minutes)});
    return saved('Время записано',()=>maintenanceDetail(key));
  }
  if (type==='client') {
    const payload={...data,kind:data.kind==='individual'?'person':data.kind,taxId:data.inn};
    let result;
    try {result=await os(key?'clients/'+key:'clients',key?'PUT':'POST',payload);}
    catch(error) {
      if (!key&&error.result?.existing&&dealDraft&&id(error.result.id)) result=error.result;
      else if (!key&&error.result?.existing) throw Error('Контрагент с таким контактом уже существует. Откройте его карточку в реестре.');
      else throw error;
    }
    if (!dealDraft) return saved('Карточка сохранена');
    const draft={...dealDraft,clientId:result.id};
    dealDraft=null;
    applyData({clients:await os('clients')});
    if (draft.requestId) return handoffForm(get('requests',draft.requestId),{...draft,clientId:result.id});
    return view.formOpen('deal','',draft);
  }
  if (type==='request') {
    const {id}=await os('requests','POST',{...data,service:data.serviceOption==='custom'?data.customService:(data.serviceOption??data.service),consent:data.consent==='on'});
    return saved('Лид создан',()=>detail('request',id));
  }
  else if (type==='deal'||type==='convertRequest') {
    const route=type==='deal'?'deals':'requests/'+key+'/convert';
    const deal=await os(route,'POST',{clientId:data.clientId,title:data.title,auto:type==='convertRequest'});
    if(type==='convertRequest')return openHandoff(deal);
    await view.navigate('deals');
    await detail('deal',id(deal.id));
    return notify(deal.existing?'Сделка уже создана':'Сделка создана');
  }
  else if (type==='grantDealAccess'&&owner()) {
    await os('deals/'+key+'/access','POST',data);
    return saved('Доступ предоставлен',()=>detail('deal',key));
  }
  else if (type==='revokeDealAccess'&&owner()) {
    const [dealId,userId]=key.split(':');
    await os('deals/'+dealId+'/access/'+userId,'DELETE',{});
    return saved('Доступ отозван',()=>detail('deal',dealId));
  }
  else if (type==='brief') await os('briefs','POST',{dealId:data.dealId,scope:data.goal,template:data.template});
  else if (type==='task') await os('tasks','POST',{dealId:data.dealId,title:data.title,dueOn:data.due,assignee:data.assignee,priority:data.priority});
  else if(type==='editpartner') await os('partners/'+key,'PUT',data);
  else if(type==='partner') await os('partners','POST',data);
  else if (type==='support') await os(data.projectId==='account'?'account-support':'projects/'+id(data.projectId)+'/support','POST',{
    kind:{Консультация:'question',Доработка:'change',Ошибка:'defect'}[data.type],subject:data.title,body:data.body,
  });
  else if (type==='infra') await os('projects/'+id(data.projectId)+'/infrastructure','POST',{
    kind:data.kind==='Домен'?'domain':'hosting',title:data.name,provider:data.provider,location:data.location,renewedUntil:data.until,payer:data.owner==='Клиент'?'client':'agency',
  });
  else if (type==='doc') await os('invoices','POST',{quoteId:data.quoteId,terms:data.terms,...(data.start?{startMinor:minor(data.start)}:{})});
  else if (type==='payment') await os('payments','POST',{...data,amount:minor(data.amount)});
  else if (type==='membership') await os('projects/'+id(data.projectId)+'/memberships','POST',{userId:data.userId,basis:data.basis});
  else if (type==='mail') await os(key?'mail/'+key:'mail',key?'PUT':'POST',{recipient:data.to,subject:data.subject,body:data.body});
  else if (type==='reply') {await os(ticketPath(key)+'/messages','POST',{body:data.body});return saved('Ответ добавлен',()=>detail('support',key));}
  else if (type==='editrequest') {
    await os('requests/'+key,'PUT',{...data,service:data.serviceOption==='custom'?data.customService:data.serviceOption,version:get('requests',key)?.version});
    return saved('Лид обновлён',()=>detail('request',key));
  }
  else if (type==='editdeal') await os('deals/'+key,'PUT',{title:data.title,version:get('deals',key).version});
  else if (type==='edittask') await os('tasks/'+key,'PUT',{title:data.title,dueOn:data.due,assignee:data.assignee,priority:data.priority});
  else if (type==='editinfra') await os('infrastructure/'+key,'PUT',{location:data.location,renewedUntil:data.until});
  else if (type==='edituser') await os('users/'+key+'/role','POST',data);
  else if (['stageMove','leadStageMove','projectStageMove'].includes(type)) {
    return move(type==='projectStageMove'?'projects':type==='stageMove'?'deals':'requests',key,data.stage);
  }
  else if (type==='assign'||type==='assignLead') {
    const resource=type==='assign'?'deals':'requests';
    await os(resource+'/'+key+'/assign','POST',{userId:data.userId,version:get(resource,key).version});
    return saved('Ответственный назначен');
  }
  else if (type==='quote') {
    const lines=Object.keys(data).filter(key=>key.startsWith('lineCode')).map(key=>({code:data[key],discountBps:Math.round(Number(data['lineDiscount'+key.slice(8)])*100),quantity:Number(data['lineQuantity'+key.slice(8)])}));
    await os('quotes','POST',{briefId:data.briefId,lines});
  }
  else if (type==='organization') await os('org','PUT',{...data,taxId:data.inn,registration:data.ogrnip,correspondent:data.corr});
  else if (type==='profile') {
    if (data.email!==S.profile.email) throw Error('Изменение почты требует подтверждения нового адреса');
    const {settings}=await os('profile','PUT',{name:data.name,phone:data.phone,tz:data.tz});
    S.profile={...S.profile,...settings,name:data.name};
  }
  else if (type==='approveBrief') await os('briefs/'+key+'/approve','POST',{basis:data.basis});
  else if (type==='verifyPay') {
    const {project}=await os('payments/'+key+'/verify','POST',{basis:data.basis,startProject:data.startProject==='on'});
    if(project?.id) {
      await view.navigate('projects');
      await detail('project',id(project.id));
      return notify(project.existing?'Поступление сверено · проект уже существует':'Поступление сверено · проект создан');
    }
    return saved(project?.reason?'Поступление сверено. '+project.reason:'Поступление сверено');
  }
  else if (type==='revoke') await os('invoices/'+key+'/revoke','POST',{basis:data.basis});
  else if (type==='reviewSignature') await os('signatures/'+key+'/review','POST',{basis:data.basis,bothParties:data.bothParties==='on'});
  else if (type==='issue'||type==='signed') await os('invoices/'+key+'/'+type,'POST',{pdf:await pdfData(data.pdf),reviewed:data.reviewed==='on'});
  else if (type==='addStage'||type==='renameStage') {
    await os(key?'stages/'+key:'stages',key?'PUT':'POST',{title:data.name});
    await refresh();
    return view.stageEdit('deals');
  }
  else throw Error('Действие сейчас недоступно');
  return saved();
}
async function run(work,button) {
  if (mutation) return;
  mutation=true;
  if (button) button.disabled=true;
  try {await work();}catch(error){showError(error);}
  finally {mutation=false;if(button?.isConnected)button.disabled=false;}
}

document.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]');
  if (action) {
    event.preventDefault();
    if(!mutation&&(action.dataset.action==='go'||action.dataset.action.startsWith('go:'))){
      Promise.resolve(onAction(action)).catch(showError);
      return;
    }
    if(document.getElementById('app')?.hasAttribute('aria-busy'))return notify('Загружаем данные раздела…');
    run(()=>onAction(action));
  }
  else if(event.target.matches('[data-close-cover]')) view.closeModal();
});
document.addEventListener('submit',event=>{
  const form=event.target.closest('form[data-form]');
  if (form) {event.preventDefault();run(()=>submit(form),event.submitter);}
});
import {updateConversion} from './analytics.js';
document.addEventListener('change',event=>{
  if(event.target.name==='photo'&&event.target.closest('form[data-form="avatar"]')){
    const input=event.target,container=input.form,preview=container.querySelector('img'),file=input.files[0];
    delete container.dataset.preview;
    preview.hidden=true;
    if(!file)return;
    if(file.size>3145728||!['image/png','image/jpeg','image/webp'].includes(file.type))return notify('Выберите PNG, JPEG или WebP до 3 МБ');
    createImageBitmap(file).then(bitmap=>{
      try{
        if(file!==input.files[0]||!input.isConnected)return;
        const canvas=document.createElement('canvas'),side=Math.min(bitmap.width,bitmap.height);
        canvas.width=canvas.height=192;
        canvas.getContext('2d').drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,192,192);
        preview.src=canvas.toDataURL('image/png');preview.hidden=false;
        container.dataset.preview=preview.src.split(',')[1];
      }finally{bitmap.close()}
    }).catch(()=>notify('Не удалось прочитать изображение'));
    return;
  }
  if(event.target.closest('.crm-conversion'))return updateConversion(event.target,S.analytics?.conversion);
  if(event.target.matches('[data-nav]')){
    const key=event.target.dataset.nav;
    saveNav(event.target);
    view.render();
    document.querySelector('[data-nav="'+key+'"]')?.focus({preventScroll:true});
    return;
  }
  if(event.target.name==='target'&&event.target.form?.dataset.form==='publishNotice'){
    const warning=event.target.form.querySelector('[data-broadcast]');
    warning.hidden=event.target.value!=='all';
    warning.firstElementChild.checked=false;
    warning.firstElementChild.required=!warning.hidden;
  }
  flow.changed(event);
  const field=event.target;
  if(field.form&&['request','editrequest'].includes(field.form.dataset.form)) {
    if(field.name==='serviceOption') {
      const custom=field.form.querySelector('[data-lead-custom]');
      custom.hidden=field.value!=='custom';
      custom.querySelector('input').required=!custom.hidden;
      field.form.querySelector('[data-direction-value]').textContent=field.value?field.closest('label').textContent.trim():'Выберите направление';
    }
    if(field.name==='clientId') {
      const client=get('clients',field.value);
      if(client) {
        field.form.elements.namedItem('name').value=client.name;
        field.form.elements.namedItem('contact').value=[client.phone,client.email].filter(Boolean).join(' · ');
      }
    }
  }
  if (event.target.name==='activeProject') {ui.activeProject=id(event.target.value);refresh().catch(showError);}
  if (event.target.name==='leadFilter') {
    ui.leadFilter=event.target.value;
    view.render();
    document.querySelector('[name="leadFilter"]')?.focus({preventScroll:true});
  }
});
document.addEventListener('click',event=>{
  if(!event.detail)return;
  const radio=event.target.closest('.lead-direction input[type="radio"]');
  if(!radio)return;
  const menu=radio.closest('details');
  menu.open=false;
  menu.querySelector('summary').focus({preventScroll:true});
});
document.addEventListener('input',event=>{
  if(event.target.id==='account-query'){const q=event.target.value.trim().replace(/^№\s*/,'').toLowerCase();for(const row of document.querySelectorAll('tr[data-account]'))row.hidden=/^\d{5,}$/.test(q)?row.dataset.account.split(' ')[0]!==q:!row.dataset.account.toLowerCase().includes(q);return;}
  if(event.target.name==='flow-search')flow.changed(event);
  if (event.target.id!=='directory-search') return;
  const query=event.target.value.trim().toLowerCase().replaceAll('ё','е');
  for(const group of document.querySelectorAll('.directory-group')) {
    const buttons=[...group.querySelectorAll('.directory-link')];
    for(const button of buttons) button.hidden=!button.dataset.name.replaceAll('ё','е').includes(query);
    group.hidden=buttons.every(button=>button.hidden);
  }
});
document.addEventListener('keydown',event=>{
  const dialog=document.querySelector('#modal-root .modal');
  if(event.target.closest('dialog.crm-picker'))return;
  if (dialog&&event.key==='Tab') {
    const focusable=[...dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary')]
      .filter(control=>!control.closest('[hidden]')&&control.getClientRects().length);
    const first=focusable[0],last=focusable.at(-1);
    if (event.shiftKey&&document.activeElement===first) {event.preventDefault();last?.focus();}
    else if (!event.shiftKey&&document.activeElement===last) {event.preventDefault();first?.focus();}
  }
  if (event.key==='Escape') {ui.pop='';view.renderPop();view.closeModal();}
  if (S.user&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k') {
    event.preventDefault();view.directory();document.getElementById('directory-search')?.focus();
  }
  if (event.target.matches('.deal-card[data-action]')&&['Enter',' '].includes(event.key)) {event.preventDefault();event.target.click();}
});
let draggedCard;
let dropLane;
function clearDropLane() {
  dropLane?.classList.remove('dragover');
  dropLane=null;
}
function leadHandoffTarget(target,active) {
  return active?.type==='requests'&&owner()&&get('requests',active.key)?.stage==='qualified'&&
    target?.closest('[data-lead-handoff], .sales-switch [data-action="go:deals"], .nav-item[data-action="go"][data-value="deals"]');
}
function pipelineDropTarget(target,active) {
  const handoff=leadHandoffTarget(target,active);
  if(handoff)return {element:handoff,handoff:true};
  const lane=target?.closest('.pipeline-lane[data-locked="false"]');
  if(lane&&lane.dataset.pipeline===active.type&&canDrop(active.type,get(active.type,active.key),lane.dataset.stage))
    return {element:lane,stage:lane.dataset.stage};
  return null;
}
function showPipelineTarget(target) {
  if(dropLane===target)return;
  clearDropLane();
  if(target) {
    dropLane=target;
    dropLane.classList.add('dragover');
  }
}
let pointerCard;
let movedGrip;
document.addEventListener('pointerdown',event=>{
  const grip=event.target.closest('[data-pipeline-grip]');
  if(!grip||event.button!==0||pointerCard)return;
  const card=grip.closest('.pipeline-card');
  movedGrip=null;
  pointerCard={pointer:event.pointerId,grip,card,type:card.dataset.dragType,key:card.dataset.dragId,x:event.clientX,y:event.clientY};
  grip.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove',event=>{
  const active=pointerCard;
  if(!active||active.pointer!==event.pointerId)return;
  if(!active.moved&&Math.hypot(event.clientX-active.x,event.clientY-active.y)<7)return;
  active.moved=true;
  active.card.classList.add('pipeline-dragging');
  const underneath=document.elementFromPoint(event.clientX,event.clientY);
  const board=underneath?.closest('.pipeline-board');
  if(board) {
    const bounds=board.getBoundingClientRect();
    if(event.clientX<bounds.left+48)board.scrollLeft-=22;
    else if(event.clientX>bounds.right-48)board.scrollLeft+=22;
  }
  showPipelineTarget(pipelineDropTarget(underneath,active)?.element);
});
function releasePointerCard(event) {
  const active=pointerCard;
  if(!active||active.pointer!==event.pointerId)return;
  pointerCard=null;
  if(!active.moved)return;
  movedGrip=active.grip;
  active.card.classList.remove('pipeline-dragging');
  clearDropLane();
  if(event.type!=='pointerup')return;
  const target=pipelineDropTarget(document.elementFromPoint(event.clientX,event.clientY),active);
  if(target)run(()=>target.handoff?handoffLead(active.key):move(active.type,active.key,target.stage));
}
document.addEventListener('pointerup',releasePointerCard);
document.addEventListener('pointercancel',releasePointerCard);
document.addEventListener('click',event=>{
  if(event.detail&&movedGrip&&movedGrip.contains(event.target)) {
    movedGrip=null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
},true);
document.addEventListener('dragstart',event=>{
  if(pointerCard) {event.preventDefault();return;}
  const card=event.target.closest('.pipeline-card[draggable="true"]');
  if (!card||!event.dataTransfer) return;
  draggedCard={type:card.dataset.dragType,key:card.dataset.dragId,element:card};
  card.classList.add('pipeline-dragging');
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',draggedCard.key);
});
document.addEventListener('dragover',event=>{
  const handoff=leadHandoffTarget(event.target,draggedCard);
  const lane=handoff||event.target.closest('.pipeline-lane[data-locked="false"]');
  const board=event.target.closest('.pipeline-board');
  if(board&&draggedCard) {
    const rect=board.getBoundingClientRect();
    const distance=50;
    if(event.clientX<rect.left+distance)board.scrollLeft-=22;
    else if(event.clientX>rect.right-distance)board.scrollLeft+=22;
  }
  if (!handoff&&(!lane||lane.dataset.pipeline!==draggedCard?.type||!canDrop(draggedCard.type,get(draggedCard.type,draggedCard.key),lane.dataset.stage))) {
    clearDropLane();
    return;
  }
  event.preventDefault();
  event.dataTransfer.dropEffect='move';
  showPipelineTarget(lane);
});
document.addEventListener('dragleave',event=>{
  if (dropLane&&(!(event.relatedTarget instanceof Node)||!dropLane.contains(event.relatedTarget))) clearDropLane();
});
document.addEventListener('dragend',()=>{
  clearDropLane();
  draggedCard?.element.classList.remove('pipeline-dragging');
  draggedCard=null;
});
document.addEventListener('drop',event=>{
  const lane=event.target.closest('.pipeline-lane[data-locked="false"]');
  const active=draggedCard;
  clearDropLane();
  if(leadHandoffTarget(event.target,active)) {
    event.preventDefault();
    return run(()=>handoffLead(active.key));
  }
  if (!active||!lane||lane.dataset.pipeline!==active.type||!canDrop(active.type,get(active.type,active.key),lane.dataset.stage)) return;
  event.preventDefault();
  run(()=>move(active.type,active.key,lane.dataset.stage));
});
function currentPage() {
  const key=new URLSearchParams(location.search).get('view')||location.pathname.split('/')[2];
  const mapped={preferences:'settings',prices:'services',documents:ui.clientPortal?'client-documents':'documents',
    projects:ui.clientPortal?'client-portal':'projects',support:ui.clientPortal?'client-support':'support',infrastructure:ui.clientPortal?'client-infra':'infrastructure'}[key]||key;
  return allowedPages().includes(mapped)?mapped:ui.clientPortal?'client-portal':'overview';
}
window.addEventListener('popstate',()=>{
  if (!S.user) return;
  ui.page=currentPage();ui.tab='';ui.pop='';view.closeModal();refresh().catch(showError);
});

async function start() {
  if(location.pathname==='/cabinet/share') {
    document.body.className='theme-light';
    showSharedDocument({pdfData});
    return;
  }
  const {user}=await request('me');
  if (!user) {
    const params=new URLSearchParams({next:location.pathname+location.search});
    location.replace('/account?'+params);
    return;
  }
  S.user=user;
  ui.clientPortal=user.role==='client';
  ui.page=currentPage();
  const initialPage=ui.page;
  const [prefs,profile,alerts,docflow,framework,section]=await Promise.all([os('preferences'),os('profile'),os('alert-settings'),
    os('document-flow/status').catch(error=>{if(error.status===404||error.status===403)return {};throw error;}),
    owner()?os('framework').catch(error=>{if(error.status===404)return {};throw error;}):{},
    !ui.clientPortal&&initialPage!=='documents'?loadSection(initialPage):null]);
  S.framework=Boolean(framework.enabled);
  S.docflowAvailable=Boolean(docflow.enabled);
  S.docflowRender=Boolean(docflow.render);
  S.docflowPdf=Boolean(docflow.pdf);
  S.avatar=profile.avatar;
  S.accountNumber=profile.accountNumber;
  S.profile={...S.profile,...profile.settings,name:user.name,email:user.email};
  S.notify=alerts.settings;
  applyData({preferences:prefs});
  if(section&&ui.page===initialPage){applyData(section);view.render();}
  else await refresh();
}
start().catch(error=>{
  const root=document.getElementById('app');
  root.innerHTML='<main class="workspace"><h1>Не удалось открыть ENOWAVE</h1><p></p><a class="btn" href="/cabinet">Повторить</a> <a class="btn soft" href="/account">Существующий кабинет</a></main>';
  root.querySelector('p').textContent=error.message;
});
