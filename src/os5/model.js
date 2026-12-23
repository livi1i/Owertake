const projectStages = [
  ['kickoff','Старт'], ['structure','ТЗ и структура'], ['design','Дизайн'],
  ['development','Разработка'], ['testing','Тестирование'], ['handoff','Сдача'],
  ['complete','Завершён'],
].map(([id,label]) => ({id,label}));
export const projectBoardStages=[
  {id:'active',label:'В работе'},
  {id:'waiting',label:'Ожидаем клиента'},
  {id:'paused',label:'На паузе'},
  {id:'done',label:'Завершён'},
];

export const defaultAppearance = {theme:'light',accent:'blue',layout:'left',density:'comfort'};
export const leadStages=[
  {id:'new',label:'Новые'},
  {id:'contact',label:'На связи'},
  {id:'qualified',label:'Квалифицированный лид'},
  {id:'closed',label:'Брак'},
  {id:'converted',label:'Переведены в сделки',locked:true},
];
export const S = {
  user:null, appearance:{...defaultAppearance}, profile:{name:'',email:'',phone:'',tz:'Europe/Moscow'},
  organization:{}, notify:{}, clients:[], requests:[], deals:[], dealStages:[], projects:[], staff:[],
  projectStages, briefs:[], quotes:[], docs:[], payments:[], partners:[], accounts:[],
  sessions:[], loginHistory:[], notifications:[], tasks:[], services:[], mail:[], support:[],
  renewals:[],infrastructure:[], maintenance:[], archive:[], events:[], counts:{},docflowAvailable:false,docflowRender:false,docflowPdf:false,
  flowDocuments:[],archiveDocuments:[],portalHasProjects:false,notices:[],portalLeads:[],analytics:null,
};
export const ui = {page:'overview',tab:'',pop:'',modal:'',clientPortal:false,activeProject:'',leadFilter:'all'};
export const clientPages=['client-portal','client-notices','client-intake','client-maintenance','client-requests','client-support','client-documents','client-infra','client-settings'];

export const id = value => /^[a-zA-Z0-9_-]{1,120}$/.test(value ?? '') ? value : '';
const iso = value => /^\d{4}-\d{2}-\d{2}/.test(value ?? '') ? value.slice(0,10) : '';
const jsonObject = value => {
  try { return (typeof value==='string'?JSON.parse(value):value)||{}; } catch { return {}; }
};
export const rubles = minor => Number(minor)/100;
export const minor = value => {
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(value)) throw Error('Укажите сумму в рублях с точностью до копейки');
  return Math.round(Number(value.replace(',','.'))*100);
};

const pendingReads=new Map();
export function request(path,method='GET',body){
  if(method!=='GET'){
    pendingReads.clear();
    return sendRequest(path,method,body);
  }
  const key=(S.user?.id||'')+':'+path;
  if(!pendingReads.has(key)){
    const promise=sendRequest(path,method,body).finally(()=>{if(pendingReads.get(key)===promise)pendingReads.delete(key)});
    pendingReads.set(key,promise);
  }
  return pendingReads.get(key);
}
async function sendRequest(path,method='GET',body) {
  const response = await fetch('/api/'+path, {
    method, credentials:'same-origin', cache:'no-store',
    ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
  });
  const result=await response.json().catch(()=>{throw Object.assign(new Error('Сервер вернул неполный ответ. Обновите страницу.'),{status:response.status,path})});
  if (!response.ok) {
    const error=new Error(result.error||'Сервер не смог выполнить действие');
    throw Object.assign(error,{status:response.status, result, path});
  }
  return result;
}
export const os = (path,method,body) => request('os5/'+path,method,body);
export const get = (group,key) => S[group]?.find(record=>record.id===key);

const portalCollection = {
  'client-portal':['projects'],'client-intake':['projects'],'client-maintenance':['maintenance','projects'],
  'client-support':['projects','account-support'],'client-requests':['projects','account-support'],
  'client-documents':['projects'],'client-infra':['projects','renewals'],'client-settings':['preferences','projects'],
};
const ownerCollection = {
  overview:['overview','requests','tasks','audit','stages','deals'],
  tasks:['tasks','deals','projects','staff'], notifications:['notifications','users','notices'],
  requests:['users','requests','clients','deals','stages','staff'], deals:['deals','clients','stages','invoices','briefs','quotes','prices','staff'],
  clients:['clients','deals','stages','projects'], partners:['partners'],
  projects:['projects','clients','users','staff'], briefs:['briefs','deals','prices'],
  support:['support','projects','clients','account-support'],'service-requests':['support','projects','account-support'],infrastructure:['infrastructure','projects','clients','renewals'],
  'client-service':['maintenance','infrastructure','projects'],
  documents:['invoices','deals','quotes','clients','payments','requests','projects'],payments:['payments','invoices','clients','deals'],
  mail:['mail','clients','outgoing'], analytics:['analytics'],services:['prices'],users:['users','projects','audit','requests'],
  settings:['preferences','org'],archive:['archive'],
};
const managerCollection = {
  tasks:['tasks','deals','projects'],overview:['requests','deals','projects','stages'],requests:['requests','staff','deals','stages'],
  deals:['deals','stages','staff'],projects:['projects'],support:['support','projects'],'service-requests':['support','projects'],
  infrastructure:['infrastructure','projects'],'client-service':['maintenance','infrastructure','projects'],settings:['preferences'],
};

export async function pageData(page) {
  const role=S.user.role;
  const collection=(role==='admin'?ownerCollection:role==='manager'?managerCollection:portalCollection)[page]||[];
  const results=Object.fromEntries(await Promise.all(collection.map(async key=>[key,await os(key)])));
  if(role==='admin'&&['settings','mail'].includes(page))results.mailState=(await os('mailbox').catch(()=>({}))).boxes||{};
  if(role==='client')results.notices=await os('notices');
  if(role==='client'&&(page==='client-intake'||page==='client-portal'&&!results.projects.projects.length))results.portalLeads=(await request('leads')).leads;
  if (S.docflowAvailable&&(['documents','client-documents'].includes(page)||
    role==='client'&&page==='client-portal'&&!results.projects.projects.length)) results.documentFlow=await os('document-flow');
  if(S.docflowAvailable&&page==='archive'&&role==='admin') results.archiveDocuments=await os('document-flow?archive=1').catch(error=>{
    if(error.status===404||error.status===500) return {items:[]};
    throw error;
  });
  if (results.projects && (page==='projects'||['client-portal','client-support','client-requests','client-documents','client-infra'].includes(page))) {
    const listed=results.projects.projects;
    const selected=listed.find(row=>row.id===ui.activeProject)||listed[0];
    results.selectedProject=selected?.id||'';
    const wanted=role==='client'&&page!=='client-portal'?listed:selected?[selected]:[];
    results.projectDetails=await Promise.all(wanted.map(row=>os('projects/'+id(row.id))));
  }
  return results;
}

const supportTypes={question:'Консультация',defect:'Ошибка',change:'Доработка'};
const payerTypes={agency:'Агентство',client:'Клиент'};
function supportRow(row) {
  return {id:id(row.id),projectId:id(row.project_id),title:row.subject,body:row.body,
    type:supportTypes[row.kind],status:row.resolved_at?'Закрыто':'Открыто',date:iso(row.created)};
}
function infraRow(row) {
  return {id:id(row.id),projectId:id(row.project_id),name:row.title,location:row.location||'',provider:row.provider,
    kind:row.kind==='domain'?'Домен':'Хостинг',until:iso(row.renewed_until),owner:payerTypes[row.payer]};
}

export function applyData(result) {
  const data=key=>result[key]?.items;
  if(result.documentFlow) S.flowDocuments=result.documentFlow.items;
  if(result.archiveDocuments) S.archiveDocuments=result.archiveDocuments.items;
  if(result.mailState)S.mailState=result.mailState;
  if(result.analytics) S.analytics=result.analytics;
  if(result.portalLeads)S.portalLeads=result.portalLeads;
  if(result.projects&&S.user?.role==='client')S.portalHasProjects=result.projects.projects.length>0;
  if (result.preferences?.preferences) {
    const {density,...prefs}=result.preferences.preferences;
    S.appearance={...prefs,density:density==='compact'?'compact':'comfort'};
  }
  if (result.org) {
    const org=result.org.organization||{};
    S.organization={...org,inn:org.taxId,ogrnip:org.registration,corr:org.correspondent};
  }
  if (data('clients')) S.clients=data('clients').map(row=>({
    ...jsonObject(row.details),number:'EW-C-'+String(row.display_number).padStart(4,'0'),id:id(row.id),kind:row.kind==='person'?'individual':row.kind,
    name:row.name,person:jsonObject(row.details).signatory||row.name,
    email:row.email,phone:row.phone,inn:row.tax_id,date:iso(row.created),
  }));
  if (data('deals')) S.deals=data('deals').map(row=>({
    id:id(row.id),title:row.title,clientId:id(row.client_id),clientName:row.client_name,stage:id(row.stage_id),
    projectId:id(row.project_id),requestId:id(row.request_id),ownerId:id(row.owner_id),version:row.version,
    created:iso(row.created),amount:null,
  }));
  if (data('requests')) S.requests=data('requests').map(row=>({
    id:id(row.id),userId:id(row.user_id),clientId:id(row.client_id),name:row.name,contact:row.contact,description:row.description,service:row.service,
    source:row.partner_name?'Партнёр · '+row.partner_name:row.consent_source==='staff-recorded'?'Добавлен в CRM':'Форма заявки',
    stage:row.deal_id?'converted':row.stage||'new',
    status:leadStages.find(stage=>stage.id===(row.deal_id?'converted':row.stage||'new'))?.label,
    ownerId:id(row.responsible_id),ownerName:row.site_responsible?'Сайт':row.responsible_name,siteResponsible:Boolean(row.site_responsible),version:Number(row.version??0),
    dealId:id(row.deal_id),date:iso(row.created),
  }));
  if (data('staff')) S.staff=data('staff').map(row=>({id:id(row.id),name:row.name,canOwnLead:Boolean(row.can_own_lead)}));
  if (data('stages')) S.dealStages=data('stages').map(row=>({id:id(row.id),label:row.title,terminal:Boolean(row.terminal)}));
  if (data('briefs')) S.briefs=data('briefs').map(row=>({
    id:id(row.id),dealId:id(row.deal_id),template:row.template||'Бриф',revision:Number(row.revision),
    goal:row.scope,status:row.approved_at?'Согласован':'Черновик',approved:Boolean(row.approved_at),
  }));
  if (data('invoices')) S.docs=data('invoices').map(row=>({
    id:id(row.id),number:row.number,dealId:id(row.deal_id),clientId:get('deals',row.deal_id)?.clientId,
    kind:'new',documentFlowId:id(row.document_id),amount:rubles(row.total),paid:rubles(row.paid),signedVerified:Number(row.reviewed)>0,
    status:row.revoked_at?'Отозван':row.issued_at?'Выставлен':'Черновик',
    issued:Boolean(row.issued_at),revoked:Boolean(row.revoked_at),date:iso(row.created),
  }));
  if (data('quotes')) S.quotes=data('quotes').map(row=>({
    id:id(row.id),dealId:id(row.deal_id),briefId:id(row.brief_id),title:row.deal_title,
    total:rubles(row.total),revision:Number(row.revision),
  }));
  if (data('payments')) S.payments=data('payments').map(row=>({
    id:id(row.id),invoiceId:id(row.invoice_id),number:row.number,amount:rubles(row.amount),
    verified:Boolean(row.verified_at),date:iso(row.occurred_on),reference:row.bank_ref,proof:row.proof,
  }));
  if (data('tasks')) S.tasks=data('tasks').map(row=>({
    id:id(row.id),dealId:id(row.deal_id),projectId:id(row.project_id),title:row.title,due:iso(row.due_on),done:Boolean(row.done_at),priority:row.priority||'normal',assignee:row.assignee||'',employee:row.employee||'',
  }));
  if (data('notifications')) S.notifications=data('notifications').map(row=>({
    id:id(row.id),title:'Новая заявка',text:row.name,date:iso(row.created),read:Boolean(row.read_at),
  }));
  if (data('partners')) S.partners=data('partners').map(row=>({
    id:id(row.id),name:row.name,number:'EW-P-'+String(row.display_number).padStart(4,'0'),code:row.code,until:row.rule_until||'',benefit:row.rule_benefit||'',service:row.rule_service||'',expired:!!row.rule_until&&row.rule_until<new Date(Date.now()+10800000).toISOString().slice(0,10),active:Boolean(row.active),requests:Number(row.referrals),orders:Number(row.orders||0),
  }));
  if(data('notices'))S.notices=data('notices');
  if (data('users')) S.accounts=data('users').map(row=>({
    id:id(row.id),name:row.name,number:row.accountNumber,email:row.email,inquiries:Number(row.inquiries||0),memberships:Number(row.memberships||0),status:'Зарегистрирован',
    role:row.role==='admin'?'owner':row.role==='manager'?'manager':'customer',date:iso(row.created),
  }));
  if (data('mail')) S.mail=data('mail').map(row=>({
    id:id(row.id),to:row.recipient,body:row.body,subject:row.subject,date:iso(row.updated_at),folder:'Черновики',
  }));
  if (data('prices')) S.services=data('prices').map(row=>({
    id:id(row.code),name:row.name,active:row.active!==false,revision:row.revision||0,groupId:row.groupId,groupName:row.groupName,categoryId:row.categoryId||row.groupId,category:row.category||row.period,scope:row.scope,period:row.period,price:rubles(row.minor),
  }));
  if (data('archive')) S.archive=data('archive').map(row=>({
    id:id(row.id),collection:row.kind==='client'?'clients':'deals',label:row.title,archivedAt:row.archived_at,deletedAt:iso(row.archived_at),object:{id:id(row.id)},
  }));
  if (data('audit')) S.events=data('audit').map(row=>({text:row.entity+' · '+row.action,date:iso(row.created)})).reverse();
  if (data('support')) S.support=data('support').map(supportRow);
  S.renewals=data('renewals')||[];
  if(data('outgoing'))S.outgoing=data('outgoing');
  if (data('maintenance')) S.maintenance=data('maintenance');
  if (data('infrastructure')) S.infrastructure=data('infrastructure').map(infraRow);
  if (result.projects) S.projects=result.projects.projects.map(row=>{
    const detail=result.projectDetails?.find(item=>item.project.id===row.id);
    const milestones=detail?.milestones||[];
    const done=detail?milestones.filter(step=>step.approved_at).length:Number(row.completed_count??0);
    const domain=detail?.infrastructure.find(item=>item.kind==='domain');
    const hosting=detail?.infrastructure.find(item=>item.kind==='hosting');
    return {id:id(row.id),title:row.title,clientId:id(detail?.project.client_id||row.client_id),clientName:row.client_name,
      created:iso(row.created),milestones,documents:detail?.documents||[],details:detail,
      invoiceId:id(detail?.documents[0]?.id), progress: Math.round(done/6*100),
      stage:projectStages[done].id,boardStage:id(row.board_status)||(done===6?'done':'active'),version:Number(row.board_version||0),
      ownerId:id(row.owner_id),dealId:id(row.deal_id),domain:domain?.title,domainUntil:iso(domain?.renewed_until),
      hosting:hosting?.title,hostingUntil:iso(hosting?.renewed_until)};
  });
  if (result.projectDetails && S.user.role==='client') {
    ui.activeProject=result.selectedProject;
    S.support=result.projectDetails.flatMap(detail=>detail.support.map(row=>supportRow({...row,project_id:detail.project.id})));
    S.infrastructure=result.projectDetails.flatMap(detail=>detail.infrastructure.map(row=>infraRow({...row,project_id:detail.project.id})));
    S.docs=result.projectDetails.flatMap(detail=>detail.documents.map(row=>({
      id:id(row.id),number:row.number,amount:rubles(row.total),signedVerified:Boolean(row.signed_verified),
    })));
  }
  if(data('account-support')) S.support=[...data('account-support').map(row=>({...supportRow(row),account:true,author:row.author})),...S.support];
  if (result.overview||result.analytics) S.counts=(result.overview||result.analytics).counts;
}
