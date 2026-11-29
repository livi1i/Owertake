const flowLabels = {
  contract_b2b:'Договор B2B',contract_b2c:'Договор B2C',addendum_b2b:'Дополнительное соглашение B2B',
  addendum_b2c:'Дополнительное соглашение B2C',invoice_b2b:'Счёт на оплату B2B',invoice_b2c:'Счёт на оплату B2C',
  quotation:'Коммерческое предложение',brief:'Бриф заказчика',technical_spec:'Техническое задание',
  act_b2b:'Акт сдачи-приёмки B2B',act_b2c:'Акт сдачи-приёмки B2C',handover_b2b:'Уведомление о сдаче B2B',
  handover_b2c:'Уведомление о сдаче B2C',suspension_b2b:'Уведомление о приостановке B2B',
  suspension_b2c:'Уведомление о приостановке B2C',termination_b2b:'Соглашение о расторжении B2B',
  termination_b2c:'Соглашение о расторжении B2C',
};
const flowContexts={
  lead:`SELECT l.id AS lead_id,l.name,l.contact,l.service,l.description,w.responsible_id,c.client_id FROM leads l
    LEFT JOIN os5_lead_workflow w ON w.lead_id=l.id LEFT JOIN os5_lead_customer c ON c.lead_id=l.id WHERE l.id=?`,
  deal:'SELECT id AS deal_id FROM os5_deals WHERE id=?',
  project:'SELECT id AS project_id,deal_id FROM os5_projects WHERE id=?',
  request:'SELECT p.id AS project_id,p.deal_id FROM os5_support s JOIN os5_projects p ON p.id=s.project_id WHERE s.id=?',
  maintenance:'SELECT p.id AS project_id,p.deal_id FROM os5_maintenance_plans m JOIN os5_projects p ON p.id=m.project_id WHERE m.id=?',
  payment:'SELECT i.deal_id,i.quote_id FROM os5_payments t JOIN os5_invoices i ON i.id=t.invoice_id WHERE t.id=? AND t.verified_at IS NOT NULL',
};
const flowDate=value=>typeof value==='string'?new Intl.DateTimeFormat('ru-RU',{
  timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',
}).format(new Date(value)):'';
const flowMoney=value=>new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value/100)+' ₽';
const flowAmount=value=>flowMoney(value).slice(0,-2);
const flowRowFields=['item_no','item_name','item_unit','item_qty','item_price','item_total'];
const flowReusableFields=['project_brief','service_scope','requirements','deliverables','customer_inputs','external_services',
  'design_requirements','integrations','technical_constraints','security_requirements','design_references'];
const flowBriefFields={
  business_description:'О компании и продукте',project_goal:'Цель проекта',target_audience:'Аудитория',
  desired_features:'Желаемые функции',design_references:'Примеры дизайна',integrations:'Интеграции',
  customer_inputs:'Материалы для проекта',budget_range:'Ориентир по бюджету',desired_deadline:'Желаемый срок',
  open_questions:'Открытые вопросы',
};
const flowBytes=value=>Uint8Array.from(atob(value),char=>char.charCodeAt(0));
const flowContract=kind=>kind==='contract_b2b'||kind==='contract_b2c';
const flowSignable=kind=>/^(contract|addendum|act|termination)_b2[bc]$/.test(kind);
const flowSecret=length=>Array.from(crypto.getRandomValues(new Uint8Array(length)),part=>part.toString(16).padStart(2,'0')).join('');
const flowDigest=async(value,hex)=>hex(await crypto.subtle.digest('SHA-256',typeof value==='string'?new TextEncoder().encode(value):value));
function flowCheckPdf(value,fail) {
  if(typeof value!=='string'||value.length>1398104||value.length%4!==0||!/^JVBERi0[A-Za-z0-9+/]+={0,2}$/.test(value))
    fail('Приложите PDF размером до 1 МБ');
  const data=atob(value);
  if(btoa(data)!==value||data.length>1048576||!data.trimEnd().endsWith('%%EOF'))fail('Некорректный PDF');
  return flowBytes(value);
}

export async function receiveDocumentShare({request,body,db,fail,json,hex}) {
  if(request.method!=='POST')return json({error:'Метод не поддерживается'},405);
  const token=body?.token,code=typeof body?.code==='string'?body.code.trim().toUpperCase():'';
  const unavailable=()=>fail('Ссылка недоступна или код введён неверно',404);
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!(/^[A-F0-9]{12}$/).test(code))unavailable();
  const stamp=new Date().toISOString();
  const tokenHash=await flowDigest(token,hex);
  const codeHash=await flowDigest(token+' '+code,hex);
  const one=(sql,...args)=>db.prepare(sql).bind(...args).first();
  const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
  const valid=`s.token_hash=? AND s.code_hash=? AND s.revoked_at IS NULL AND s.expires_at>?
    AND d.published_version=s.version AND d.retired_at IS NULL`;
  const link=await one(`SELECT s.id,s.version,s.expires_at,d.number,d.title,d.kind,v.pdf_hash,
    EXISTS(SELECT 1 FROM os5_document_signatures x WHERE x.document_id=d.id AND x.version=s.version) AS signed
    FROM os5_document_shares s JOIN os5_documents d ON d.id=s.document_id
    JOIN os5_document_versions v ON v.document_id=d.id AND v.version=s.version WHERE `+valid,tokenHash,codeHash,stamp);
  if(!link)unavailable();
  if(body.action==='open') {
    await run('UPDATE os5_document_shares SET opened_at=COALESCE(opened_at,?) WHERE id=?',stamp,link.id);
    return json({title:link.title,number:link.number,version:link.version,expiresAt:link.expires_at,
      canUpload:flowSignable(link.kind)&&!link.signed,fields:link.kind==='brief'?flowBriefFields:null});
  }
  if(body.action==='download') {
    const saved=await one('SELECT v.pdf FROM os5_document_shares s JOIN os5_documents d ON d.id=s.document_id JOIN os5_document_versions v ON v.document_id=d.id AND v.version=s.version WHERE '+valid,tokenHash,codeHash,stamp);
    if(!saved?.pdf)unavailable();
    return new Response(flowBytes(saved.pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+link.number+'.pdf"',
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  }
  if(body.action==='signed'||body.action==='brief') {
    const kind=body.action;
    if(kind==='signed'&&(!flowSignable(link.kind)||link.signed)||kind==='brief'&&link.kind!=='brief')fail('Действие недоступно для этого документа',409);
    let content,digest;
    if(kind==='signed') {
      digest=await flowDigest(flowCheckPdf(body.pdf,fail),hex);
      if(digest===link.pdf_hash)fail('Приложите подписанный экземпляр');
      content=body.pdf;
    } else {
      const answers={};
      for(const name of Object.keys(flowBriefFields)) {
        const answer=body.answers?.[name]??'';
        if(typeof answer!=='string'||answer.length>2500)fail('Проверьте длину ответа');
        answers[name]=answer.trim();
      }
      if(!answers.project_goal)fail('Укажите цель проекта');
      content=JSON.stringify(answers);digest=await flowDigest(content,hex);
    }
    const received=await run(`INSERT OR IGNORE INTO os5_document_inbox
      SELECT ?,s.id,?,?,?,? FROM os5_document_shares s JOIN os5_documents d ON d.id=s.document_id WHERE `+valid+`
      AND NOT EXISTS(SELECT 1 FROM os5_document_signatures x WHERE x.document_id=d.id AND x.version=s.version AND ?='signed')
      AND (SELECT COUNT(*) FROM os5_document_inbox i WHERE i.share_id=s.id)<5`,
      crypto.randomUUID(),kind,content,digest,stamp,tokenHash,codeHash,stamp,kind);
    if(!(received.meta?.changes??received.changes)&&!await one('SELECT 1 FROM os5_document_inbox WHERE share_id=? AND kind=? AND digest=?',link.id,kind,digest))
      fail('Ссылка больше не принимает материалы',409);
    return json({ok:true},201);
  }
  fail('Действие не поддерживается');
}
const flowInvoice=kind=>kind==='invoice_b2b'||kind==='invoice_b2c';
const flowNeedsParent=(kind,template)=>Boolean(template.parent||flowInvoice(kind)||kind.startsWith('termination_'));
function flowAmountWords(minor) {
  const units=['','один','два','три','четыре','пять','шесть','семь','восемь','девять'];
  const teens=['десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
  const tens=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'];
  const hundreds=['','сто','двести','триста','четыреста','пятьсот','шестьсот','семьсот','восемьсот','девятьсот'];
  const plural=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
  const group=(n,feminine=false)=>{
    const one=n%10;
    const last=feminine&&one===1?'одна':feminine&&one===2?'две':units[one];
    return [hundreds[Math.floor(n/100)],...(n%100>=10&&n%100<=19?[teens[n%100-10]]:[tens[Math.floor(n%100/10)],last])].filter(Boolean).join(' ');
  };
  const rubles=Math.floor(minor/100),kopecks=minor%100;
  const millions=Math.floor(rubles/1_000_000),thousands=Math.floor(rubles/1000)%1000;
  return [
    millions&&group(millions)+' '+plural(millions,['миллион','миллиона','миллионов']),
    thousands&&group(thousands,true)+' '+plural(thousands,['тысяча','тысячи','тысяч']),
    rubles?group(rubles%1000):'ноль',plural(rubles,['рубль','рубля','рублей']),
    String(kopecks).padStart(2,'0'),plural(kopecks,['копейка','копейки','копеек']),
  ].filter(Boolean).join(' ');
}
function flowPaymentPlan(total,scheme,deadline,stage) {
  if (!Number.isSafeInteger(total)||total<1||total>10_000_000_000||!scheme||
      !Number.isInteger(deadline)||deadline<1||deadline>365) return null;
  if (scheme.percentages.length===3&&!stage) return null;
  let remaining=total;
  return scheme.percentages.map((percent,index)=>{
    const minor=index===scheme.percentages.length-1?remaining:Math.floor((total*percent+50)/100);
    remaining-=minor;
    return {percent,minor,event:index===1&&scheme.percentages.length===3?'после приёмки этапа «'+stage+'»':scheme.events[index],
      deadline,advance:index===0&&scheme.events[index].includes('до начала работ')};
  });
}

export async function documentFlow({request,id,action,sub,user,body,runtime,db,fail,json,hex}) {
  const owner=user.role==='admin';
  const manager=user.role==='manager';
  const staff=owner||manager;
  const method=request.method;
  const notFound=()=>fail('Документ не найден',404);
  const requireOwner=()=>{if(!owner)fail('Требуются права владельца',403);};
  const requireStaff=()=>{if(!staff)fail('Требуются права сотрудника',403);};
  const one=(sql,...args)=>db.prepare(sql).bind(...args).first();
  const all=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
  const command=(sql,...args)=>db.prepare(sql).bind(...args);
  const at=()=>new Date().toISOString();
  const hash=async value=>hex(await crypto.subtle.digest('SHA-256',flowBytes(value)));
  const audit=(key,event,detail={})=>command(
    'INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created) VALUES (?,?,?,?,?,?)',
    user.id,'document-flow',key,event,JSON.stringify(detail),at());
  const validText=(input,max)=>{
    if(typeof input!=='string'||input.length>max||/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]|\{\{|\}\}/u.test(input)) fail('Проверьте текст и длину поля');
    return input.replace(/\r\n?/g,'\n').trim();
  };
  const key=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(value)?value:null;
  const catalog=runtime?.catalog;
  const ready=()=>{if(!catalog)fail('Установите приватный комплект шаблонов на сервере',503);};
  const configuration=async()=>{
    const org=JSON.parse((await one('SELECT data FROM os5_org WHERE id=1'))?.data||'{}');
    const expected=catalog?.businessRequisites;
    const match=expected&&[['taxId','PayeeINN'],['account','PersonalAcc'],['bik','BIC'],['correspondent','CorrespAcc']]
      .every(([field,prop])=>org[field]&&org[field]===expected[prop])&&org.name&&org.bank&&org.tax;
    if(!match)return null;
    const data=new TextEncoder().encode(JSON.stringify([org.name,org.bank,org.tax,org.account,org.bik,org.correspondent,org.taxId]));
    return hex(await crypto.subtle.digest('SHA-256',data));
  };
  const qrApproved=async(kind,template)=>{
    if(!template?.qr_assets)return null;
    const config=await configuration();
    if(!config)return null;
    return (await one('SELECT configuration_hash FROM os5_document_qr_reviews WHERE kind=? AND template_hash=? AND configuration_hash=?',
      kind,template.sha256,config))?.configuration_hash||null;
  };
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
  const sameDeal=`(a.id=d.deal_id OR (d.deal_id IS NULL AND a.request_id=d.lead_id
    AND (d.client_id IS NULL OR d.client_id=a.client_id)))`;
  const access=`(?=1 OR (?=1 AND (EXISTS(SELECT 1 FROM os5_deals a WHERE a.id=d.deal_id AND a.owner_id=?)
    OR (d.deal_id IS NULL AND EXISTS(SELECT 1 FROM os5_lead_workflow w WHERE w.lead_id=d.lead_id AND w.responsible_id=?))))
    OR (?=1 AND d.published_version IS NOT NULL AND
      (EXISTS(SELECT 1 FROM os5_projects p JOIN os5_memberships m ON m.project_id=p.id
        WHERE (p.id=d.project_id OR EXISTS(SELECT 1 FROM os5_deals a WHERE a.id=p.deal_id AND ${sameDeal})) AND m.user_id=?)
        OR (d.context_type IN ('lead','deal','payment') AND EXISTS(
          SELECT 1 FROM os5_deal_access g JOIN os5_deals a ON a.id=g.deal_id
          WHERE g.user_id=? AND ${sameDeal}))
        OR (d.context_type='lead' AND d.deal_id IS NULL AND EXISTS(SELECT 1 FROM leads l WHERE l.id=d.lead_id AND l.user_id=?)))))`;
  const accessArgs=[Number(owner),Number(manager),user.id,user.id,Number(!staff),user.id,user.id,user.id];
  const docWithAccess=async docId=>{
    const row=await one('SELECT d.* FROM os5_documents d WHERE d.id=? AND '+access,docId,...accessArgs);
    if(!row)notFound();
    return row;
  };
  async function context(type,contextId,includeArchived=false) {
    if(!Object.hasOwn(flowContexts,type)||!key(contextId))fail('Выберите карточку CRM');
    const info=await one(flowContexts[type],contextId);
    if(!info)notFound();
    const dealId=info.deal_id||(type==='lead'?(await one('SELECT id FROM os5_deals WHERE request_id=?',contextId))?.id:null);
    const deal=dealId?await one('SELECT * FROM os5_deals WHERE id=? AND (?=1 OR archived_at IS NULL)',dealId,Number(includeArchived)):null;
    if(dealId&&!deal)notFound();
    if(!owner&&(deal?deal.owner_id!==user.id:info.responsible_id!==user.id))notFound();
    const clientId=deal?.client_id||info.client_id;
    const client=clientId?await one('SELECT * FROM os5_clients WHERE id=?',clientId):null;
    const project=info.project_id||(deal?(await one('SELECT id FROM os5_projects WHERE deal_id=?',deal.id))?.id:null)||null;
    const leadId=info.lead_id||deal?.request_id;
    const lead=leadId?await one('SELECT id,service,description FROM leads WHERE id=?',leadId):null;
    const brief=deal?await one('SELECT * FROM os5_briefs WHERE deal_id=? AND approved_at IS NOT NULL ORDER BY revision DESC LIMIT 1',deal.id):null;
    const quotes=deal?await all('SELECT id,revision,brief_id,total,lines FROM os5_quotes WHERE deal_id=? ORDER BY revision DESC',deal.id):[];
    return {type,contextId,info,deal,client,project,lead,brief,quotes};
  }
  const allows=(template,type)=>template.context.some(item=>({
    lead:['lead','request'],deal:['deal'],project:['project'],request:['request','support'],
    maintenance:['support','request'],payment:['payment','deal'],
  })[type].includes(item));
  const allowsContext=(template,ctx,kind)=>allows(template,ctx.type)||(ctx.type==='lead'&&flowContract(kind))||
    (['lead','deal','project'].includes(ctx.type)&&((ctx.deal&&allows(template,'deal'))||(ctx.project&&allows(template,'project'))));
  async function defaults(ctx,doc) {
    const {client,deal,info,lead,brief}=ctx;
    const details=JSON.parse(client?.details||'{}');
    const org=JSON.parse((await one('SELECT data FROM os5_org WHERE id=1'))?.data||'{}');
    const name=client?.name||info.name||'';
    const contact=[...new Set([client?.email,client?.phone,info.contact].filter(Boolean))].join(' · ');
    const req=[name,client?.tax_id&&'ИНН '+client.tax_id,details.registration&&'ОГРН / ОГРНИП '+details.registration,
      details.kpp&&'КПП '+details.kpp,details.address,contact].filter(Boolean).join('\n');
    const quote=ctx.quotes.find(row=>row.id===doc?.quote_id);
    const scope=quote?JSON.parse(quote.lines).map(line=>line.name+' × '+line.quantity+(line.scope?' — '+line.scope:'')).join('\n'):'';
    const signedParent=doc?.parent_id?await one(`SELECT v.snapshot FROM os5_documents p JOIN os5_document_versions v
      ON v.document_id=p.id AND v.version=p.published_version WHERE p.id=?`,doc.parent_id):null;
    const parentValues=signedParent?JSON.parse(signedParent.snapshot).values:{};
    const factual={};
    for(const name of ['requirements','deliverables','customer_inputs','external_services']) {
      if(parentValues[name])factual[name]=parentValues[name];
    }
    const preamble=client?.kind==='company'?(details.signatory&&details.authority?
      name+' в лице '+details.signatory+', основание полномочий: '+details.authority:''):name;
    return {...factual,document_number:doc?.number||'',document_date:flowDate(doc?.created||at()),contract_date:flowDate(doc?.created||at()),
      document_version:String((doc?.current_version||0)+1),customer_display:name,customer_contact:contact,
      customer_contact_person:details.signatory||name,customer_signer:details.signatory||name,customer_requisites:req,
      customer_preamble:preamble,payer_details:req,project_name:deal?.title||info.service||'',
      project_brief:brief?.scope||lead?.description||'',product_type:lead?.service||info.service||'',
      service_scope:scope||parentValues.service_scope||brief?.scope||'',vat_terms:org.tax||'',
      contract_number:flowContract(doc?.kind)?doc.number:''};
  }
  function catalogFor(type) {
    if(!catalog)return [];
    return Object.entries(catalog.templates).filter(([,template])=>!type||allows(template,type)).map(([kind,template])=>({
      kind,title:flowLabels[kind]||kind,hash:template.sha256,regime:template.regime,
      fields:template.fields.filter(name=>!flowRowFields.includes(name)).map(name=>({name,title:catalog.descriptions[name]||name})),
      rows:template.repeat_rows.length>0,parent:flowNeedsParent(kind,template),paymentQr:Boolean(template.qr_assets),
    }));
  }
  const file=(data,mime,number,ext,inline=false)=>new Response(flowBytes(data),{headers:{...headers,'Content-Type':mime,
    'Content-Disposition':(inline?'inline':'attachment')+'; filename="'+number+'.'+ext+'"'}});
  if(id==='status'&&method==='GET')return json({enabled:Boolean(catalog),render:typeof runtime?.render==='function',pdf:Boolean(runtime?.pdfAvailable)});
  if(id==='request-classification'&&key(action)) {
    requireStaff();
    await context('request',action);
    if(method==='GET')return json({classification:await one('SELECT category,basis FROM os5_request_billing WHERE ticket_id=?',action)});
    if(method==='PUT') {
      const category=body.category,basis=validText(body.basis??'',1500);
      if(!['warranty','included','paid','clarify'].includes(category)||!basis)fail('Укажите категорию и основание');
      await db.batch([command(`INSERT INTO os5_request_billing VALUES (?,?,?,?,?) ON CONFLICT(ticket_id) DO UPDATE
        SET category=excluded.category,basis=excluded.basis,changed_by=excluded.changed_by,changed_at=excluded.changed_at`,
        action,category,basis,user.id,at()),audit(action,'request-classified',{category})]);
      return json({ok:true});
    }
  }
  if(id==='templates'&&method==='GET') {
    requireStaff();ready();
    const reviewed=await all('SELECT kind,template_hash,reviewed_at FROM os5_document_template_reviews');
    return json({templates:await Promise.all(catalogFor().map(async template=>({...template,
      reviewedAt:reviewed.find(row=>row.kind===template.kind&&row.template_hash===template.hash)?.reviewed_at||null,
      qrApproved:Boolean(await qrApproved(template.kind,catalog.templates[template.kind]))}))),version:catalog.version});
  }
  if(id==='templates'&&action&&sub==='approve'&&method==='POST') {
    requireOwner();ready();
    if(!Object.hasOwn(catalog.templates,action)||catalog.templates[action].sha256!==body.hash||body.reviewed!==true) fail('Подтвердите проверку именно этой версии шаблона');
    await db.batch([command('INSERT OR IGNORE INTO os5_document_template_reviews VALUES (?,?,?,?)',action,body.hash,user.id,at()),
      audit(action,'template-reviewed',{hash:body.hash})]);
    return json({ok:true});
  }
  if(id==='templates'&&action&&sub==='source'&&method==='GET') {
    requireOwner();ready();
    const template=Object.hasOwn(catalog.templates,action)?catalog.templates[action]:null;
    if(!template||!runtime.source)notFound();
    const data=await runtime.source(action);
    if(await hash(data)!==template.sha256)fail('Контрольная сумма шаблона изменилась',409);
    return file(data,'application/vnd.openxmlformats-officedocument.wordprocessingml.document',action,'docx');
  }
  if(id==='templates'&&action&&sub==='verify-qr'&&method==='POST') {
    requireOwner();ready();
    const template=Object.hasOwn(catalog.templates,action)?catalog.templates[action]:null;
    if(!template?.qr_assets||template.sha256!==body.hash||body.reviewed!==true)fail('Подтвердите проверку QR именно этой версии');
    const config=await configuration(),basis=validText(body.basis??'',1500);
    if(!config||!basis)fail('Сверьте банковские реквизиты организации с комплектом и запишите основание проверки',409);
    await db.batch([command('INSERT OR IGNORE INTO os5_document_qr_reviews VALUES (?,?,?,?,?,?)',
      action,body.hash,config,basis,user.id,at()),audit(action,'qr-verified',{hash:body.hash,config})]);
    return json({ok:true});
  }
  if(id==='prepare'&&method==='POST') {
    requireStaff();ready();
    const ctx=await context(body.contextType,body.contextId);
    const parents=ctx.deal?await all(`SELECT d.id,d.number,d.kind,d.quote_id FROM os5_documents d JOIN os5_document_signatures s
      ON s.document_id=d.id AND s.version=d.published_version WHERE d.deal_id=? AND d.kind IN ('contract_b2b','contract_b2c')
      AND d.retired_at IS NULL`,ctx.deal.id):[];
    const templates=catalogFor().filter(item=>allowsContext(catalog.templates[item.kind],ctx,item.kind));
    return json({templates,defaults:await defaults(ctx),parents,dealId:ctx.deal?.id||null,projectId:ctx.project,
      quotes:ctx.quotes.map(({id,revision,total})=>({id,revision,total})),
      schemes:Object.entries(catalog.schemes).map(([id,{label}])=>({id,label}))});
  }
  if(!id&&method==='GET') {
    const url=new URL(request.url),type=url.searchParams.get('contextType'),ref=url.searchParams.get('contextId');
    const archived=url.searchParams.get('archive')==='1';
    if(archived) requireOwner();
    const extra=type&&ref?` AND ((d.context_type=? AND d.context_id=?) OR
       (?='deal' AND (d.deal_id=? OR (d.deal_id IS NULL AND d.lead_id IN (SELECT request_id FROM os5_deals WHERE id=?))))
       OR (?='lead' AND d.lead_id=?) OR (?='project' AND (d.project_id=? OR
       EXISTS(SELECT 1 FROM os5_projects p JOIN os5_deals a ON a.id=p.deal_id WHERE p.id=? AND ${sameDeal}))))`:'';
    const folder=archived?' AND (a.document_id IS NOT NULL OR d.retired_at IS NOT NULL)':
      staff?' AND a.document_id IS NULL AND d.retired_at IS NULL':'';
    return json({items:await all(`SELECT d.id,d.title,d.number,d.kind,d.created,d.deal_id,d.retired_at,
      COALESCE(a.archived_at,d.retired_at) AS archived_at,
      CASE WHEN ?=1 THEN d.current_version ELSE d.published_version END AS version,d.published_version,
      s.reviewed_at AS signed_at FROM os5_documents d LEFT JOIN os5_document_signatures s
      ON s.document_id=d.id AND s.version=d.published_version
      LEFT JOIN os5_document_archive a ON a.document_id=d.id WHERE `+access+extra+folder+' ORDER BY COALESCE(a.archived_at,d.retired_at,d.created) DESC LIMIT 300',
      Number(staff),...accessArgs,...(extra?[type,ref,type,ref,ref,type,ref,type,ref,ref]:[]))});
  }
  if(!id&&method==='POST') {
    requireStaff();ready();
    const ctx=await context(body.contextType,body.contextId),kind=key(body.kind);
    const template=kind&&Object.hasOwn(catalog.templates,kind)?catalog.templates[kind]:null;
    if(!template||!allowsContext(template,ctx,kind))fail('Тип документа недоступен для этой карточки');
    if(ctx.type==='request'&&(flowInvoice(kind)||kind.startsWith('addendum_'))) {
      const classification=await one('SELECT category FROM os5_request_billing WHERE ticket_id=?',ctx.contextId);
      if(classification?.category!=='paid')fail('Платные документы доступны только для классифицированной дополнительной заявки',409);
      if(flowInvoice(kind))fail('Для счёта по дополнительной заявке сначала согласуйте её отдельную смету и дополнительное соглашение',409);
    }
    if(template.regime==='B2B'&&body.purpose!=='business'||template.regime==='B2C'&&body.purpose!=='consumer')
      fail('Подтвердите фактическую цель заказа');
    if(template.qr_assets&&body.payer!==(kind==='invoice_b2b'?'business':'person'))fail('Уточните фактического плательщика');
    let parent=null;
    if(body.parentId) {
      parent=await docWithAccess(key(body.parentId));
      if(!parent.deal_id||parent.deal_id!==ctx.deal?.id||!flowContract(parent.kind)||parent.retired_at||
         (!flowInvoice(kind)&&!parent.kind.endsWith(kind.slice(-3)))||
         !await one('SELECT 1 FROM os5_document_signatures WHERE document_id=? AND version=?',parent.id,parent.published_version))fail('Выберите действующий подписанный договор этой сделки');
    }
    if(flowNeedsParent(kind,template)&&!parent)fail('Выберите действующий подписанный основной договор');
    const quote=ctx.quotes.find(row=>row.id===(flowInvoice(kind)?parent.quote_id:body.quoteId));
    if((body.quoteId||template.repeat_rows.length)&&!quote)fail('Выберите смету этой сделки');
    if(flowInvoice(kind)&&quote?.id!==parent.quote_id)fail('Счёт должен опираться на смету выбранного договора');
    const docId=crypto.randomUUID(),number='OT-'+at().slice(0,4)+'-'+docId,created=at();
    const crossCard=['lead','deal','project'].includes(ctx.type)&&ctx.deal;
    const match='retired_at IS NULL AND kind=?'+(flowContract(kind)?'':' AND published_version IS NULL')+' AND '+
      (crossCard?'deal_id=?':'context_type=? AND context_id=?');
    const args=[kind,...(crossCard?[ctx.deal.id]:[ctx.type,ctx.contextId])];
    const result=await db.batch([command(`INSERT INTO os5_documents(id,number,kind,title,context_type,context_id,lead_id,deal_id,client_id,project_id,quote_id,parent_id,created,author_id)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM os5_documents WHERE `+match+')',docId,number,kind,flowLabels[kind]||kind,ctx.type,ctx.contextId,
      ctx.info.lead_id||ctx.deal?.request_id||null,ctx.deal?.id||null,ctx.client?.id||null,ctx.project,quote?.id||null,parent?.id||null,created,user.id,...args),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,'document-flow',?,'draft-created',?,? WHERE changes()=1`,user.id,docId,JSON.stringify({kind}),created)]);
    if(!(result[0].meta?.changes??result[0].changes)) {
      const existing=await one('SELECT id FROM os5_documents WHERE '+match+' ORDER BY created DESC LIMIT 1',...args);
      if(!existing)fail('Карточка изменилась. Повторите попытку',409);
      await docWithAccess(existing.id);
      return json({id:existing.id,existing:true});
    }
    return json({id:docId},201);
  }
  if(!key(id))notFound();
  const doc=await docWithAccess(id);
  const archivedAt=staff?(await one('SELECT archived_at FROM os5_document_archive WHERE document_id=?',id))?.archived_at||doc.retired_at:null;
  if(archivedAt&&['render','publish','quote','reuse','signed','shares'].includes(action)&&method!=='GET')
    fail('Восстановите документ из архива, чтобы продолжить работу',409);
  if(action==='quote'&&method==='PUT') {
    requireStaff();
    if(!flowContract(doc.kind)||doc.published_version||doc.retired_at||doc.current_version)
      fail('Смету можно выбрать до формирования первой версии договора',409);
    const ctx=await context(doc.context_type,doc.context_id);
    const quote=ctx.quotes.find(row=>row.id===body.quoteId);
    if(!ctx.deal||!quote||!await one('SELECT 1 FROM os5_briefs WHERE id=? AND approved_at IS NOT NULL',quote.brief_id))
      fail('Выберите смету с согласованным брифом из связанной сделки');
    const changed=await db.batch([command(`UPDATE os5_documents SET quote_id=?,deal_id=?,client_id=? WHERE id=?
      AND current_version=0 AND published_version IS NULL AND retired_at IS NULL`,quote.id,ctx.deal.id,ctx.deal.client_id,id),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,?,?,?,?,? WHERE changes()=1`,user.id,'document-flow',id,'quote-linked',JSON.stringify({quoteId:quote.id}),at())]);
    if(!(changed[0].meta?.changes??changed[0].changes))fail('Документ уже изменился',409);
    return json({ok:true});
  }
  if(action==='reuse'&&sub&&method==='GET') {
    requireStaff();
    const source=await docWithAccess(sub);
    const sameCase=doc.client_id===source.client_id&&
      (doc.deal_id&&doc.deal_id===source.deal_id||doc.lead_id&&doc.lead_id===source.lead_id);
    if(!sameCase||!source.published_version||source.retired_at)notFound();
    const version=await one('SELECT snapshot FROM os5_document_versions WHERE document_id=? AND version=?',sub,source.published_version);
    const values=JSON.parse(version.snapshot).values;
    return json({values:Object.fromEntries(flowReusableFields.filter(name=>typeof values[name]==='string'&&values[name])
      .map(name=>[name,values[name]]))});
  }
  if(action==='shares') {
    requireStaff();
    if(method==='GET') {
      const shares=await all('SELECT id,created,expires_at,revoked_at,opened_at FROM os5_document_shares WHERE document_id=? ORDER BY created DESC LIMIT 30',id);
      const inbox=await all(`SELECT i.id,i.kind,i.received_at,s.version,CASE WHEN i.kind='brief' THEN i.content END AS answers
        FROM os5_document_inbox i JOIN os5_document_shares s ON s.id=i.share_id WHERE s.document_id=? ORDER BY i.received_at DESC LIMIT 50`,id);
      return json({shares,inbox});
    }
    if(method==='POST'&&sub) {
      await db.batch([command('UPDATE os5_document_shares SET revoked_at=? WHERE id=? AND document_id=? AND revoked_at IS NULL',at(),sub,id),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,?,?,?,?,? WHERE changes()=1`,user.id,'document-flow',id,'share-revoked',JSON.stringify({shareId:sub}),at())]);
      return json({ok:true});
    }
    if(method==='POST') {
      if(!doc.published_version||doc.retired_at||!await one('SELECT 1 FROM os5_document_versions WHERE document_id=? AND version=? AND pdf IS NOT NULL',id,doc.published_version))
        fail('Ссылка доступна после выпуска PDF',409);
      const duration=body.days;
      if(![1,3,7,14].includes(duration))fail('Выберите срок действия ссылки');
      const token=flowSecret(32),code=flowSecret(6).toUpperCase(),shareId=crypto.randomUUID(),created=at();
      const expiresAt=new Date(Date.now()+duration*86400000).toISOString();
      const inserted=await db.batch([command(`INSERT INTO os5_document_shares(id,document_id,version,token_hash,code_hash,created_by,created,expires_at)
        SELECT ?,id,published_version,?,?,?,?,? FROM os5_documents WHERE id=? AND published_version=? AND retired_at IS NULL
          AND (SELECT COUNT(*) FROM os5_document_shares WHERE document_id=? AND revoked_at IS NULL AND expires_at>?)<10`,
        shareId,await flowDigest(token,hex),await flowDigest(token+' '+code,hex),user.id,created,expiresAt,id,doc.published_version,id,created),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,?,?,?,?,? WHERE changes()=1`,user.id,'document-flow',id,'share-created',JSON.stringify({shareId,expiresAt}),created)]);
      if(!(inserted[0].meta?.changes??inserted[0].changes))fail('Достигнут лимит активных ссылок или документ изменился',409);
      return json({token,code,expiresAt},201);
    }
  }
  if(action==='inbox'&&sub&&method==='GET') {
    requireStaff();
    const row=await one(`SELECT i.content FROM os5_document_inbox i JOIN os5_document_shares s ON s.id=i.share_id
      WHERE i.id=? AND s.document_id=? AND i.kind='signed'`,sub,id);
    if(!row)notFound();
    return file(row.content,'application/octet-stream',doc.number+'-received','pdf');
  }
  if(action==='brief-response'&&doc.kind==='brief'&&doc.published_version) {
    if(method==='GET') {
      const previous=await all(`SELECT submitted_at,answers FROM os5_document_brief_responses
        WHERE document_id=? AND (?=1 OR submitted_by=?) ORDER BY submitted_at DESC LIMIT 25`,id,Number(staff),user.id);
      return json({fields:flowBriefFields,previous:previous.map(item=>({...item,answers:JSON.parse(item.answers)}))});
    }
    if(method==='POST'&&!staff&&!doc.retired_at) {
      const answers=Object.fromEntries(Object.keys(flowBriefFields).map(name=>[name,validText(body.answers?.[name]??'',2500)]));
      if(!answers.project_goal)fail('Укажите цель проекта');
      const responseId=crypto.randomUUID();
      await db.batch([command('INSERT INTO os5_document_brief_responses VALUES (?,?,?,?,?,?)',
        responseId,id,doc.published_version,user.id,at(),JSON.stringify(answers)),audit(id,'brief-response-added',{responseId})]);
      return json({ok:true},201);
    }
  }
  const versionQuery='SELECT * FROM os5_document_versions WHERE document_id=? AND version=?';
  const permittedVersion=value=>{
    const version=Number(value||(!staff?doc.published_version:doc.current_version));
    if(!Number.isSafeInteger(version)||version<1||(!staff&&version!==doc.published_version))notFound();
    return version;
  };
  if(method==='GET'&&['docx','pdf','signed'].includes(action)) {
    const version=permittedVersion(sub);
    if(action==='signed') {
      const signature=await one('SELECT pdf FROM os5_document_signatures WHERE document_id=? AND version=?',id,version);
      if(!signature)notFound();
      return file(signature.pdf,'application/pdf',doc.number+'-signed','pdf');
    }
    const saved=await one(versionQuery,id,version);
    if(!saved?.[action])notFound();
    return file(saved[action],action==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/pdf',
      doc.number+'-v'+version,action,action==='pdf');
  }
  if(!action&&method==='GET') {
    if(!staff) return json({document:{id:doc.id,number:doc.number,kind:doc.kind,title:doc.title,
      published_version:doc.published_version},history:[],signed:Boolean(await one('SELECT 1 FROM os5_document_signatures WHERE document_id=? AND version=?',id,doc.published_version))});
    const ctx=await context(doc.context_type,doc.context_id,true);
    const history=await all('SELECT version,template_hash,docx_hash,pdf_hash,created FROM os5_document_versions WHERE document_id=? ORDER BY version DESC',id);
    const prior=doc.current_version?JSON.parse((await one(versionQuery,id,doc.current_version)).snapshot):null;
    const values={...await defaults(ctx,doc),...prior?.values};
    let paymentOptions=[];
    if(doc.parent_id) {
      const parent=await docWithAccess(doc.parent_id);
      values.contract_number=parent.number;values.contract_date=flowDate(parent.created);
      if(flowInvoice(doc.kind)) {
        const reference=await one(versionQuery,parent.id,parent.published_version);
        paymentOptions=JSON.parse(reference.snapshot).payment.lines;
      }
    }
    const quote=ctx.quotes.find(row=>row.id===doc.quote_id);
    if(quote)values.total_price=flowMoney(quote.total);
    const template=catalogFor().find(candidate=>candidate.kind===doc.kind)||null;
    if(template)template.qrApproved=Boolean(await qrApproved(doc.kind,catalog.templates[doc.kind]));
    const sources=doc.published_version||(!doc.deal_id&&!doc.lead_id)?[]:await all(`
      SELECT d.id,d.number,d.title FROM os5_documents d WHERE d.id<>? AND d.client_id IS ? AND d.published_version IS NOT NULL
        AND d.retired_at IS NULL AND ((? IS NOT NULL AND d.deal_id=?) OR (? IS NOT NULL AND d.lead_id=?))
        AND `+access+' ORDER BY d.created DESC LIMIT 8',id,doc.client_id,doc.deal_id,doc.deal_id,doc.lead_id,doc.lead_id,...accessArgs);
    return json({document:{...doc,archived_at:archivedAt},history,values,template,payment:prior?.payment||null,invoice:prior?.invoice||null,paymentOptions,
      quote:quote?{total:quote.total}:null,sources,contractSetup:flowContract(doc.kind)&&!doc.quote_id&&!doc.published_version&&!doc.retired_at?{
        leadId:ctx.lead?.id||null,dealId:ctx.deal?.id||null,quotes:ctx.quotes.map(({id,revision,total})=>({id,revision,total})),
      }:null,
      signed:Boolean(await one('SELECT 1 FROM os5_document_signatures WHERE document_id=? AND version=?',id,doc.published_version)),
      schemes:Object.entries(catalog?.schemes||{}).map(([id,{label}])=>({id,label}))});
  }
  if(action==='render'&&method==='POST') {
    ready();requireStaff();
    if(doc.published_version||doc.retired_at||body.version!==doc.current_version)fail('Версия изменилась или документ закрыт для правок',409);
    const template=catalog.templates[doc.kind];
    if(!template||template.sha256!==body.hash)fail('Шаблон изменился',409);
    if(!body.values||typeof body.values!=='object'||Array.isArray(body.values))fail('Заполните поля шаблона');
    const ctx=await context(doc.context_type,doc.context_id),quote=ctx.quotes.find(row=>row.id===doc.quote_id);
    if(flowContract(doc.kind)&&!quote)fail('Привяжите согласованную смету из сделки',409);
    const fixed=await defaults(ctx,doc),values={};
    const parent=doc.parent_id?await docWithAccess(doc.parent_id):null;
    if(parent) {
      fixed.contract_number=parent.number;fixed.contract_date=flowDate(parent.created);
    }
    const systemFields=['document_number','document_date','document_version',...(flowContract(doc.kind)||doc.parent_id?['contract_number','contract_date']:[])];
    for(const name of template.fields.filter(name=>!flowRowFields.includes(name))) {
      values[name]=validText(systemFields.includes(name)?fixed[name]||'':body.values[name]??fixed[name]??'',14000);
    }
    let rows=quote?JSON.parse(quote.lines).map((line,index)=>({item_no:String(index+1),item_name:line.name,item_unit:'усл.',
      item_qty:String(line.quantity),item_price:flowMoney(line.unitAmount),item_total:flowMoney(line.quantity*line.unitAmount)})):[];
    if(quote&&Object.hasOwn(values,'total_price'))values.total_price=flowMoney(quote.total);
    let payment=null;
    if(flowContract(doc.kind)) {
      const scheme=key(body.paymentScheme),stage=validText(body.intermediateStage||'',240);
      const plan=flowPaymentPlan(quote?.total,scheme&&Object.hasOwn(catalog.schemes,scheme)?catalog.schemes[scheme]:null,body.paymentDays,stage);
      if(!plan||plan.some(line=>line.minor<1))fail('Укажите схему, срок оплаты и промежуточный этап при необходимости');
      payment={scheme,stage,lines:plan};
      values.payment_terms=plan.map(line=>line.percent+'% · '+flowMoney(line.minor)+' · '+line.event+', в течение '+line.deadline+' рабочих дней').join('\n');
    }
    let invoice=null;
    if(flowInvoice(doc.kind)) {
      if(!parent||parent.retired_at)fail('Для счёта нужен действующий подписанный договор',409);
      const source=await one(versionQuery,parent.id,parent.published_version);
      const plan=JSON.parse(source.snapshot).payment.lines;
      const stage=body.invoiceStage;
      if(!Number.isInteger(stage)||stage < -1||stage>=plan.length)fail('Выберите платёж из согласованного графика');
      const total=stage===-1?quote.total:plan[stage].minor;
      values.order_basis='Договор № '+parent.number+' от '+flowDate(parent.created);
      values.payment_stage=stage===-1?'Оплата всего заказа':'Платёж '+(stage+1)+' · '+plan[stage].event;
      values.invoice_amount=flowAmount(total);
      values.amount_words=flowAmountWords(total);
      if(stage!==-1)rows=[{item_no:'1',item_name:values.payment_stage,item_unit:'платёж',item_qty:'1',
        item_price:flowAmount(total),item_total:flowAmount(total)}];
      invoice={stage,total,qrConfiguration:await qrApproved(doc.kind,template)};
    }
    const missing=Object.keys(values).filter(name=>!values[name]);
    if(missing.length)fail('Заполните поля: '+missing.map(name=>catalog.descriptions[name]||name).join(', '));
    let result;
    try {result=await runtime.render({kind:doc.kind,hash:template.sha256,values,rows,qrEnabled:Boolean(invoice?.qrConfiguration)});}
    catch {fail('Не удалось сформировать файл. Проверьте конфигурацию локального обработчика.',503);}
    if(!result?.docx||result.docx.length>2_600_000||!result.docx.startsWith('UEsDB')||
      (result.pdf&&(result.pdf.length>4_000_000||!result.pdf.startsWith('JVBERi0'))))fail('Обработчик вернул некорректный результат',503);
    const next=doc.current_version+1,docxHash=await hash(result.docx),pdfHash=result.pdf?await hash(result.pdf):null;
    await db.batch([command(`INSERT INTO os5_document_versions(document_id,version,template_hash,snapshot,docx,docx_hash,pdf,pdf_hash,created,author_id)
      SELECT ?,?,?,?,?,?,?,?,?,? FROM os5_documents WHERE id=? AND current_version=? AND published_version IS NULL AND retired_at IS NULL
        AND NOT EXISTS(SELECT 1 FROM os5_document_archive WHERE document_id=os5_documents.id)`,
      id,next,template.sha256,JSON.stringify({values,rows,payment,invoice,quoteId:quote?.id||null}),result.docx,docxHash,result.pdf,pdfHash,at(),user.id,id,doc.current_version),
      command('UPDATE os5_documents SET current_version=? WHERE id=? AND current_version=? AND changes()=1',next,id,doc.current_version),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,?,?,?,?,? WHERE changes()=1`,user.id,'document-flow',id,'rendered',JSON.stringify({version:next,docxHash,pdfHash}),at())]);
    const saved=await one('SELECT docx_hash FROM os5_document_versions WHERE document_id=? AND version=?',id,next);
    if(saved?.docx_hash!==docxHash)fail('Документ изменился во время формирования',409);
    return json({version:next,docxHash,pdfHash},201);
  }
  if(action==='publish'&&method==='POST') {
    requireOwner();ready();
    if(body.reviewed!==true||body.version!==doc.current_version||doc.published_version||doc.retired_at)
      fail('Подтвердите текущую версию. Выпущенный документ защищён от перезаписи.',409);
    const saved=await one(versionQuery,id,doc.current_version);
    if(!saved?.pdf_hash)fail('Для выпуска нужен проверенный PDF',409);
    if(!await one('SELECT 1 FROM os5_document_template_reviews WHERE kind=? AND template_hash=?',doc.kind,saved.template_hash))
      fail('Владелец должен утвердить эту версию шаблона',409);
    const org=JSON.parse((await one('SELECT data FROM os5_org WHERE id=1'))?.data||'{}');
    const snapshot=JSON.parse(saved.snapshot);
    if(snapshot.values.vat_terms&&(!org.tax||snapshot.values.vat_terms!==org.tax))fail('Подтвердите налоговый статус в настройках организации',409);
    if(flowInvoice(doc.kind)) {
      const qr=await qrApproved(doc.kind,catalog.templates[doc.kind]);
      if(!qr||snapshot.invoice?.qrConfiguration!==qr)fail('Подтвердите QR и сформируйте счёт заново',409);
    }
    const invoiceGuard=flowInvoice(doc.kind)?`
      AND NOT EXISTS(SELECT 1 FROM os5_documents i JOIN os5_document_versions v
      ON v.document_id=i.id AND v.version=i.published_version
      WHERE i.parent_id=? AND i.kind IN ('invoice_b2b','invoice_b2c') AND i.retired_at IS NULL
        AND (?=-1 OR json_extract(v.snapshot,'$.invoice.stage') IN (-1,?)))`:'';
    const invoiceArgs=invoiceGuard?[doc.parent_id,snapshot.invoice.stage,snapshot.invoice.stage]:[];
    const commands=[command('UPDATE os5_documents SET published_version=? WHERE id=? AND current_version=? AND published_version IS NULL AND retired_at IS NULL'+
      ' AND NOT EXISTS(SELECT 1 FROM os5_document_archive WHERE document_id=os5_documents.id)'+invoiceGuard,
      doc.current_version,id,doc.current_version,...invoiceArgs),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,?,?,?,?,? WHERE changes()=1`,user.id,'document-flow',id,'published',JSON.stringify({version:doc.current_version}),at())];
    if(flowContract(doc.kind)) {
      if(await one('SELECT 1 FROM os5_invoices WHERE deal_id=? AND revoked_at IS NULL',doc.deal_id))
        fail('К сделке уже привязан действующий договор или ранее оформленный счёт-договор',409);
      const ledgerId=crypto.randomUUID(),plan=snapshot.payment?.lines||[];
      const advance=plan.filter(line=>line.advance).reduce((acc,line)=>acc+line.minor,0);
      const total=plan.reduce((acc,line)=>acc+line.minor,0);
      if(!plan.length||!total)fail('График оплаты не зафиксирован',409);
      commands.push(command(`INSERT INTO os5_invoices(id,deal_id,quote_id,number,total,start_min,terms,created,issued_at,snapshot,pdf,pdf_hash)
        SELECT ?,deal_id,quote_id,number,?,?,?,?,?,?,?,? FROM os5_documents WHERE id=? AND published_version=? AND retired_at IS NULL`,
        ledgerId,total,Math.max(advance,1),snapshot.values.payment_terms,at(),at(),
        JSON.stringify({documentId:id,version:doc.current_version,total,advance}),saved.pdf,saved.pdf_hash,id,doc.current_version),
        command('INSERT INTO os5_document_finance VALUES (?,?,?,?)',id,ledgerId,doc.current_version,advance));
    }
    await db.batch(commands);
    if(!(await one('SELECT published_version FROM os5_documents WHERE id=?',id))?.published_version)
      fail(invoiceGuard?'По этому графику уже выпущен пересекающийся счёт':'Документ изменился во время выпуска',409);
    return json({ok:true});
  }
  if(action==='signed'&&method==='POST') {
    requireOwner();
    if(!doc.published_version||doc.retired_at||body.version!==doc.published_version||body.reviewed!==true)fail('Подтвердите подписи на действующей выпущенной версии',409);
    if(!flowSignable(doc.kind))fail('Подписание не предусмотрено для этого типа документа');
    const received=body.inboxId&&await one(`SELECT i.content FROM os5_document_inbox i JOIN os5_document_shares s ON s.id=i.share_id
      WHERE i.id=? AND i.kind='signed' AND s.document_id=? AND s.version=?`,body.inboxId,id,doc.published_version);
    if(body.inboxId&&!received)notFound();
    const pdf=received?.content??body.pdf,basis=validText(body.basis??'',1800);
    if(!basis)fail('Укажите основание проверки');
    const pdfHash=await flowDigest(flowCheckPdf(pdf,fail),hex);
    if(pdfHash===(await one('SELECT pdf_hash FROM os5_document_versions WHERE document_id=? AND version=?',id,doc.published_version)).pdf_hash)
      fail('Приложите подписанный экземпляр, отличный от выпущенного файла');
    await db.batch([command(`INSERT OR IGNORE INTO os5_document_signatures
      SELECT id,published_version,?,?,?,?,? FROM os5_documents WHERE id=? AND published_version=? AND retired_at IS NULL`,
      pdf,pdfHash,basis,user.id,at(),id,doc.published_version),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,?,?,?,?,? WHERE changes()=1`,user.id,'document-flow',id,'signature-reviewed',JSON.stringify({pdfHash}),at())]);
    if((await one('SELECT pdf_hash FROM os5_document_signatures WHERE document_id=? AND version=?',id,doc.published_version))?.pdf_hash!==pdfHash)
      fail('Подписанный экземпляр уже защищён от перезаписи',409);
    return json({ok:true});
  }
  if(action==='archive'&&method==='POST') {
    requireOwner();
    const basis=validText(body.basis??'',1500);
    if(!basis)fail('Укажите основание архивирования');
    if(archivedAt)return json({ok:true});
    await db.batch([command('INSERT INTO os5_document_archive(document_id,archived_at,archived_by,basis) VALUES (?,?,?,?) ON CONFLICT DO NOTHING',id,at(),user.id,basis),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,'document-flow',?,'archived',?,? WHERE changes()=1`,user.id,id,JSON.stringify({basis}),at())]);
    return json({ok:true});
  }
  if(action==='restore'&&method==='POST') {
    requireOwner();
    if(!archivedAt) return json({ok:true});
    if(doc.retired_at&&doc.published_version)fail('Ранее отозванный документ сохраняется как история. Создайте новую версию в сделке.',409);
    await db.batch([doc.retired_at?command('UPDATE os5_documents SET retired_at=NULL WHERE id=? AND published_version IS NULL',id):
      command('DELETE FROM os5_document_archive WHERE document_id=?',id),audit(id,'restored')]);
    return json({ok:true});
  }
  if(!action&&method==='DELETE') {
    requireOwner();
    if(!archivedAt||doc.published_version)fail('Удалить можно только невыпущенный документ из архива',409);
    const removable=`id=? AND published_version IS NULL AND (retired_at IS NOT NULL OR
      EXISTS(SELECT 1 FROM os5_document_archive WHERE document_id=os5_documents.id)) AND
      NOT EXISTS(SELECT 1 FROM os5_documents child WHERE child.parent_id=os5_documents.id)`;
    const result=await db.batch([command('DELETE FROM os5_document_versions WHERE document_id IN (SELECT id FROM os5_documents WHERE '+removable+')',id),
      command('DELETE FROM os5_documents WHERE '+removable,id),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,'document-flow',?,'deleted',?,? WHERE changes()=1`,user.id,id,JSON.stringify({number:doc.number}),at())]);
    if(!(result[1].meta?.changes??result[1].changes))fail('Документ изменился или связан с другими документами',409);
    return json({ok:true});
  }
  notFound();
}
