const stages={draft:'Черновик',published:'Выпущен',signed:'Подписи проверены',retired:'В архиве'};
const status=row=>row.retired_at?stages.retired:row.signed_at?stages.signed:row.published_version?stages.published:stages.draft;

export function documentWorkspace({S,ui,os,view,form,choice,check,download,pdfData,notify}) {
  const {btn,esc,field,icon,openModal,selection,textarea,wrapper}=view;
  const api=(path='',method,body)=>os('document-flow'+(path?'/'+path:''),method,body);
  let prepared;
  let detail;
  const links=(row)=>{
    const selected=row.published_version||row.version;
    return selected?download('document-flow/'+row.id+'/docx/'+selected,'Скачать DOCX')+
      (row.published_version?'<a class="btn soft sm" href="/api/os5/document-flow/'+esc(row.id)+'/pdf/'+selected+
        '" target="_blank" rel="noopener">Открыть PDF</a>':''):'';
  };
  function list(rows) {
    return rows.length?rows.map(row=>`<div class="list-item"><div class="list-round">${icon('doc')}</div>
      <div><b>${esc(row.title)}</b><small>${esc(row.number)} · ${status(row)}</small></div>
      ${btn('Открыть','flowDetail:'+row.id,'sm soft')}</div>`).join(''):'<p class="muted">Документов пока нет.</p>';
  }
  function register() {
    if(!S.docflowAvailable)return '';
    return `<section class="card"><div class="card-head"><div><h2 class="card-title">Реестр</h2>
      <p class="card-sub">Основные договоры, дополнительные соглашения и документы по заказам.</p></div>
      ${ui.clientPortal?'':btn('Шаблоны','flowTemplates','soft sm')+(S.deals.length?btn('Новый договор','flowSelectDeal','primary sm'):'')}</div>
      <div class="filter-row"><label class="field">Поиск по номеру или типу<input class="input" name="flow-search" type="search"></label>
      <label class="field">Вид документа<select class="select" name="flow-filter"><option value="">Все</option><option value="contract">Основные договоры</option>
      <option value="addendum">Дополнительные соглашения</option><option value="invoice">Счета на оплату</option>
      <option value="other">Остальные документы</option></select></label></div><div data-flow-register>${list(S.flowDocuments)}</div></section>`;
  }
  function filter() {
    const root=document.querySelector('[data-flow-register]');
    if(!root)return;
    const text=document.querySelector('[name=flow-search]').value.trim().toLowerCase();
    const kind=document.querySelector('[name=flow-filter]').value;
    root.innerHTML=list(S.flowDocuments.filter(row=>{
      const group=row.kind.split('_')[0];
      return (!kind||kind===group||(kind==='other'&&!['contract','addendum','invoice'].includes(group)))&&
        (row.number+' '+row.title).toLowerCase().includes(text);
    }));
  }
  async function updateRegister() {
    if(!document.querySelector('[data-flow-register]'))return;
    S.flowDocuments=(await api()).items;
    filter();
  }
  function action(context,id) {
    return S.docflowAvailable?btn('Документы','flowContext:'+context+':'+id,'soft'):'';
  }
  async function contextList(contextType,contextId) {
    const {items}=await api('?'+new URLSearchParams({contextType,contextId}));
    openModal('Документы по карточке','',list(items)+
      (ui.clientPortal?'':`<div class="form-actions">${btn('Новый документ','flowPrepare:'+contextType+':'+contextId,'primary')}</div>`),'wide');
  }
  async function prepare(contextType,contextId,contractOnly=false) {
    const data=await api('prepare','POST',{contextType,contextId});
    if(contractOnly)data.templates=data.templates.filter(t=>t.kind.startsWith('contract_'));
    prepared={...data,contextType,contextId};
    if(!data.templates.length)return openModal('Новый документ','','<p>Для этой карточки нет подходящих шаблонов.</p>');
    form('flowCreate','Новый документ',selection('Шаблон','kind',data.templates.map(t=>[t.kind,t.title]),data.templates[0].kind,'required')+
      `<div class="full" data-flow-options>${options(data.templates[0].kind)}</div>`,{label:'Создать черновик'});
  }
  function options(kind) {
    const template=prepared?.templates.find(t=>t.kind===kind);
    if(!template)return '';
    const hasPurpose=['B2B','B2C'].includes(template.regime);
    const purpose=hasPurpose?selection('Фактическая цель заказа','purpose',[
      ['','— Подтвердите цель —'],template.regime==='B2B'?['business','Непотребительский заказ']:['consumer','Потребительский заказ'],
    ],'','required'):'';
    const payer=template.paymentQr?selection('Фактический плательщик','payer',[
      ['','— Подтвердите плательщика —'],kind==='invoice_b2b'?['business','Организация или предприниматель']:['person','Физическое лицо'],
    ],'','required'):'';
    const quotes=template.rows||kind.startsWith('contract_')?choice('Согласованная смета','quoteId',
      prepared.quotes.map(q=>({...q,label:'Версия '+q.revision+' · '+(q.total/100).toLocaleString('ru-RU')+' ₽'})),'','label'):'';
    const parent=template.parent?choice('Подписанный основной договор','parentId',prepared.parents,'','number'):'';
    return '<div class="form-grid">'+purpose+payer+quotes+parent+'</div>';
  }
  async function open(id) {
    detail=await api(id);
    const {document:row,template,values,history,signed,schemes,payment,invoice,paymentOptions}=detail;
    const immutable=row.published_version||row.retired_at||ui.clientPortal;
    const version=history.find(v=>v.version===row.current_version);
    const latestLink=links({...row,version:row.current_version});
    const pdf=(version?.pdf_hash&&!row.published_version)?'<a class="btn soft sm" target="_blank" rel="noopener" href="/api/os5/document-flow/'+
      esc(id)+'/pdf/'+row.current_version+'">Предпросмотр PDF</a>':'';
    const historyList=history.length?`<div class="card"><h3>История версий</h3>${history.map(v=>`<div class="list-item">
      <div><b>Версия ${v.version}</b><small>${esc(v.created.slice(0,10))}</small></div>
      ${download('document-flow/'+id+'/docx/'+v.version,'DOCX')}
      ${v.pdf_hash?download('document-flow/'+id+'/pdf/'+v.version,'PDF'):''}</div>`).join('')}</div>`:'';
    const signedLink=signed?download('document-flow/'+id+'/signed/'+row.published_version,'Подписанный экземпляр'):'';
    const signAllowed=row.kind.startsWith('contract_')||row.kind.startsWith('addendum_')||row.kind.startsWith('act_')||row.kind.startsWith('termination_');
    const controls=`<div class="form-actions">${latestLink}${pdf}${signedLink}
      ${!ui.clientPortal&&row.published_version?btn('Ссылки и материалы клиента','flowShares:'+id,'soft'):''}
      ${row.kind==='brief'&&row.published_version?btn(ui.clientPortal?'Заполнить бриф':'Ответы заказчика','flowBriefResponse:'+id,'soft'):''}
      ${S.user.role==='admin'&&!immutable&&version?.pdf_hash?btn('Выпустить','flowPublish:'+id,'primary'):''}
      ${S.user.role==='admin'&&row.published_version&&!signed&&!row.retired_at&&signAllowed?btn('Загрузить подписанный PDF','flowSign:'+id,'primary'):''}
      ${S.user.role==='admin'&&!row.retired_at?btn('В архив','flowArchive:'+id,'soft sm'):''}</div>`;
    const contract=row.kind.startsWith('contract_');
    const isInvoice=row.kind.startsWith('invoice_');
    const paymentFields=contract?selection('Схема оплаты','paymentScheme',schemes.map(s=>[s.id,s.label]),payment?.scheme||'','required')+
      field('Срок оплаты, рабочих дней','paymentDays',String(payment?.lines[0]?.deadline||5),'number','min="1" max="365" required')+
      field('Название промежуточного этапа для схемы 33 / 33 / 34','intermediateStage',payment?.stage||''):'';
    const stageOptions=isInvoice?selection('Платёж по графику','invoiceStage',[
      ['-1','Весь заказ'],...(paymentOptions||[]).map((line,index)=>[String(index),'Платёж '+(index+1)+' · '+line.percent+'%']),
    ],String(invoice?.stage??-1),'required'):'';
    const locked=new Set(['document_number','document_date','document_version',...(contract||row.parent_id?['contract_number','contract_date']:[]),
      ...(contract?['payment_terms']:[]),...(row.quote_id?['total_price']:[]),
      ...(isInvoice?['order_basis','payment_stage','invoice_amount','amount_words']:[])]);
    const fields=!immutable&&template?template.fields.filter(f=>!locked.has(f.name))
      .map(f=>textarea(esc(typeof f.title==='string'?f.title:f.name),'flow_'+f.name,values[f.name]||'')).join(''):'';
    const draft=fields?wrapper('flowRender',paymentFields+stageOptions+fields,id).replace('Сохранить изменения','Сформировать версию'):'';
    openModal(row.title,row.number,`<div class="notice">${esc(status({...row,signed_at:signed}))}${template?.paymentQr&&!template.qrApproved?' · QR скрыт до проверки получателя.':''}</div>`+
      controls+draft+historyList,'wide');
  }
  async function templates() {
    const result=await api('templates');
    openModal('Шаблоны документов','Комплект '+result.version,`<div class="card">${result.templates.map(t=>`<div class="list-item">
      <div><b>${esc(t.title)}</b><small>${t.reviewedAt?'Утверждён':'Ожидает утверждения'} · SHA-256 ${esc(t.hash.slice(0,12))}</small></div>
      ${S.user.role==='admin'&&!t.reviewedAt?btn('Проверить','flowTemplate:'+t.kind+':'+t.hash,'sm soft'):''}
      ${S.user.role==='admin'&&t.paymentQr&&!t.qrApproved?btn('Проверить получателя QR','flowQr:'+t.kind+':'+t.hash,'sm soft'):''}
      </div>`).join('')}</div>`,'wide');
  }
  async function shares(id) {
    const {shares,inbox}=await api(id+'/shares');
    const alive=share=>!share.revoked_at&&Date.parse(share.expires_at)>Date.now();
    const date=value=>new Date(value).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'});
    const shareList=shares.map(share=>`<div class="list-item"><div>
      <b>${share.revoked_at?'Отозвана':alive(share)?'Активна':'Срок истёк'}</b>
      <small>До ${esc(date(share.expires_at))} · ${share.opened_at?'Открыта '+esc(date(share.opened_at)):'Ещё не открывали'}</small></div>
      ${alive(share)?btn('Отозвать','flowRevokeShare:'+id+':'+share.id,'soft sm'):''}</div>`).join('');
    const inboxList=inbox.map(item=>{
      const answers=item.kind==='brief'?Object.values(JSON.parse(item.answers)).filter(Boolean):[];
      return `<div class="list-item"><div><b>${item.kind==='signed'?'Получен PDF':'Получены ответы на бриф'}</b>
        <small>Версия ${item.version} · ${esc(date(item.received_at))}</small>
        ${answers.length?`<details><summary>Просмотреть ответы</summary>${answers.map(answer=>'<p>'+esc(answer)+'</p>').join('')}</details>`:''}</div>
        ${item.kind==='signed'?download('document-flow/'+id+'/inbox/'+item.id,'Скачать PDF'):''}
        ${item.kind==='signed'&&S.user.role==='admin'&&!detail.signed&&!detail.document.retired_at?btn('Проверить подпись','flowReviewShare:'+id+':'+item.id,'soft sm'):''}</div>`;
    }).join('');
    openModal('Ссылки и материалы клиента','Ссылка открывает только выпущенную версию документа. Передайте код отдельно.',
      `<div class="form-actions">${detail.document.retired_at?'':btn('Создать ссылку','flowMakeShare:'+id,'primary')}</div>
      <section class="card"><h3>Ссылки</h3>${shareList||'<p class="muted">Ссылок пока нет.</p>'}</section>
      <section class="card"><h3>Полученные материалы</h3>${inboxList||'<p class="muted">Материалов пока нет.</p>'}</section>`,'wide');
  }
  async function dispatch(verb,type,key) {
    if(verb==='flowContext')return contextList(type,key);
    if(verb==='flowPrepare')return prepare(type,key);
    if(verb==='flowDetail')return open(type);
    if(verb==='flowTemplates')return templates();
    if(verb==='flowShares')return shares(type);
    if(verb==='flowMakeShare')return form(verb,'Защищённая ссылка',selection('Срок действия','days',[
      ['1','1 день'],['3','3 дня'],['7','7 дней'],['14','14 дней'],
    ],'7','required'),{key:type,label:'Создать ссылку'});
    if(verb==='flowRevokeShare')return form(verb,'Отозвать ссылку',
      '<input type="hidden" name="share" value="'+esc(key)+'">'+check('Закрыть доступ по этой ссылке','reviewed'),{key:type,label:'Отозвать'});
    if(verb==='flowReviewShare')return form(verb,'Проверка подписанного экземпляра',
      '<input type="hidden" name="inboxId" value="'+esc(key)+'">'+
      `<div class="full">${download('document-flow/'+type+'/inbox/'+key,'Скачать полученный PDF')}</div>`+
      textarea('Основание проверки','basis')+check('Проверены все необходимые подписи и соответствие выпущенной версии','reviewed'),
      {key:type,label:'Подтвердить подписи'});
    if(verb==='flowCopy') {
      const input=document.getElementById(key);
      try {await navigator.clipboard.writeText(input.value);notify('Скопировано');}
      catch {input.focus();input.select();}
      return;
    }
    if(verb==='flowBriefResponse') {
      const {fields,previous}=await api(type+'/brief-response');
      if(ui.clientPortal)return form(verb,'Бриф заказчика',Object.entries(fields).map(([name,label])=>
        textarea(esc(label),name,previous[0]?.answers[name]||'')).join(''),{key:type,label:'Сохранить ответы'});
      return openModal('Ответы заказчика','',previous.length?previous.map(answer=>
        `<section class="card"><h3>${esc(answer.submitted_at.slice(0,10))}</h3>${Object.entries(answer.answers)
          .filter(([,value])=>value).map(([field,value])=>`<div class="list-item"><div><b>${esc(fields[field])}</b><small>${esc(value)}</small></div></div>`).join('')}</section>`).join('')
        :'<p>Ответов пока нет.</p>','wide');
    }
    if(verb==='flowSelectDeal')return form(verb,'Новый договор',
      choice('Сделка','dealId',S.deals.filter(deal=>deal.stage!=='lost'&&deal.stage!=='won'),'','title'),
      {label:'Выбрать шаблон'});
    if(verb==='flowTemplate')return form(verb,'Утверждение шаблона',
      `<div class="full">${download('document-flow/templates/'+type+'/source','Скачать исходный шаблон')}</div>`+
      field('Контрольная сумма','hash',key,'text','readonly')+check('Проверены текст, реквизиты и оформление','reviewed'),{key:type,label:'Утвердить'});
    if(verb==='flowQr')return form(verb,'Проверка получателя QR',
      `<div class="full">${download('document-flow/templates/'+type+'/source','Открыть исходный шаблон с QR')}</div>`+
      field('Контрольная сумма','hash',key,'text','readonly')+textarea('Основание проверки','basis')+
      check('Я проверил получателя каждого QR этого шаблона в банковском приложении','reviewed'),{key:type,label:'Подтвердить проверку'});
    if(verb==='flowClassify') {
      const {classification}=await api('request-classification/'+type);
      return form(verb,'Классификация заявки',selection('Категория','category',[
        ['clarify','Требуется уточнение'],['warranty','Гарантийная'],['included','В рамках обслуживания'],['paid','Дополнительная платная'],
      ],classification?.category||'clarify','required')+textarea('Основание','basis',classification?.basis||''),{key:type,label:'Сохранить'});
    }
    if(verb==='flowPublish')return form(verb,'Выпустить документ',check('Проверены PDF, условия и реквизиты. Открыть доступ заказчику.','reviewed'),
      {key:type,label:'Выпустить'});
    if(verb==='flowSign')return form(verb,'Подписанный экземпляр',
      '<div class="field"><label for="flow-signed">Подписанный PDF</label><input id="flow-signed" name="pdf" class="input" type="file" accept=".pdf,application/pdf" required></div>'+
      textarea('Основание проверки','basis')+check('Проверены подписи на выпущенной версии','reviewed'),{key:type,label:'Сохранить подтверждение'});
    if(verb==='flowArchive')return form(verb,'Архивировать документ',textarea('Основание архивирования','basis'),
      {key:type,label:'В архив'});
  }
  async function submit(type,key,data) {
    if(type==='flowMakeShare') {
      const result=await api(key+'/shares','POST',{days:Number(data.days)});
      const url=location.origin+'/cabinet/share#'+result.token;
      const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
      openModal('Ссылка создана',local?'Ссылка работает на этом компьютере. Для отправки клиенту нужен опубликованный кабинет.':
        'Скопируйте ссылку и код сейчас. Код отправьте отдельно.',
        `<div class="form-grid">${field('Ссылка','shareUrl',url,'text','readonly')}${field('Код доступа','shareCode',result.code,'text','readonly')}</div>
        <div class="form-actions">${btn('Копировать ссылку','flowCopy:field:f-shareUrl','primary')}
        ${btn('Копировать код','flowCopy:field:f-shareCode','soft')}${btn('К списку ссылок','flowShares:'+key,'soft')}</div>`,'wide');
      return;
    }
    if(type==='flowRevokeShare') {
      if(data.reviewed!=='on')return;
      await api(key+'/shares/'+data.share,'POST',{});
      return shares(key);
    }
    if(type==='flowReviewShare') {
      await api(key+'/signed','POST',{version:detail.document.published_version,basis:data.basis,
        reviewed:data.reviewed==='on',inboxId:data.inboxId});
      notify('Подписи подтверждены');
      await updateRegister();
      return open(key);
    }
    if(type==='flowSelectDeal')return prepare('deal',data.dealId,true);
    if(type==='flowBriefResponse') {
      await api(key+'/brief-response','POST',{answers:data});
      notify('Ответы сохранены');
      return open(key);
    }
    if(type==='flowCreate') {
      const {id}=await api('','POST',{...data,contextType:prepared.contextType,contextId:prepared.contextId});
      await updateRegister();
      return open(id);
    }
    if(type==='flowTemplate') {
      await api('templates/'+key+'/approve','POST',{hash:data.hash,reviewed:data.reviewed==='on'});
      notify('Шаблон утверждён');
      return templates();
    }
    if(type==='flowQr') {
      await api('templates/'+key+'/verify-qr','POST',{hash:data.hash,basis:data.basis,reviewed:data.reviewed==='on'});
      notify('Проверка получателя сохранена');
      return templates();
    }
    if(type==='flowClassify') {
      await api('request-classification/'+key,'PUT',data);
      notify('Категория заявки сохранена');
      return contextList('request',key);
    }
    if(type==='flowRender') {
      const values=Object.fromEntries(Object.entries(data).filter(([key])=>key.startsWith('flow_')).map(([key,value])=>[key.slice(5),value]));
      await api(key+'/render','POST',{version:detail.document.current_version,hash:detail.template.hash,values,
        paymentScheme:data.paymentScheme,paymentDays:Number(data.paymentDays),intermediateStage:data.intermediateStage,
        invoiceStage:Number(data.invoiceStage)});
      notify('Версия сформирована');
    }
    if(type==='flowPublish') {
      await api(key+'/publish','POST',{version:detail.document.current_version,reviewed:data.reviewed==='on'});
      await updateRegister();
      notify('Документ выпущен');
    }
    if(type==='flowSign') {
      await api(key+'/signed','POST',{version:detail.document.published_version,basis:data.basis,
        reviewed:data.reviewed==='on',pdf:await pdfData(data.pdf,1048576)});
      await updateRegister();
      notify('Подписанный экземпляр сохранён');
    }
    if(type==='flowArchive') {
      await api(key+'/archive','POST',data);
      await updateRegister();
      notify('Документ архивирован');
    }
    return open(key);
  }
  function changed(event) {
    if(event.target.name==='flow-filter'||event.target.name==='flow-search')filter();
    if(event.target.name==='kind'&&event.target.form?.dataset.form==='flowCreate')
      event.target.form.querySelector('[data-flow-options]').innerHTML=options(event.target.value);
  }
  return {register,action,dispatch,submit,changed};
}
