const stages={draft:'Черновик',published:'Выпущен',signed:'Подписи проверены',retired:'В архиве'};
const status=row=>row.retired_at||row.archived_at?stages.retired:row.signed_at?stages.signed:row.published_version?stages.published:stages.draft;
const groups=[['contract','Договоры'],['invoice','Счета на оплату'],['act','Акты'],['other','Брифы и другие документы']];
const groupFor=kind=>groups.some(([value])=>value===kind.split('_')[0])?kind.split('_')[0]:'other';

export function documentWorkspace({S,ui,os,view,form,choice,check,download,pdfData,notify}) {
  const {btn,esc,field,icon,openModal,selection,textarea,wrapper}=view;
  const api=(path='',method,body)=>os('document-flow'+(path?'/'+path:''),method,body);
  let prepared;
  let detail;
  const links=(row)=>{
    const selected=row.published_version||row.version;
    return selected?download('document-flow/'+row.id+'/docx/'+selected,'Скачать DOCX')+
      (row.published_version?'<a class="btn soft sm" href="/api/os5/document-flow/'+esc(row.id)+'/pdf/'+selected+
        '" target="_blank" rel="noopener">Открыть PDF</a><a class="btn soft sm" href="/api/os5/document-flow/'+
        esc(row.id)+'/pdf/'+selected+'" download>Скачать PDF</a>':''):'';
  };
  function list(rows) {
    return rows.length?rows.map(row=>`<div class="list-item"><div class="list-round">${icon('doc')}</div>
      <div><b>${esc(row.title)}</b><small>${esc(row.number)} · ${status(row)}</small></div>
      ${btn('Открыть','flowDetail:'+row.id,'sm soft')}</div>`).join(''):'<p class="muted">Документов пока нет.</p>';
  }
  function archiveActions(row) {
    return (row.retired_at&&row.published_version?'':btn('Восстановить','flowRestore:'+row.id,'soft sm'))+
      (!row.published_version?btn('Удалить черновик','flowDelete:'+row.id,'danger sm'):'');
  }
  function archivePanel() {
    return `<section class="card doc-archive" data-document-archive><h2 class="card-title">Документы</h2>
      <p class="muted">Выпущенные документы хранятся вместе с договорами, оплатами и подписями. Удалить можно только черновик.</p>
      ${S.archiveDocuments.length?S.archiveDocuments.map(row=>`<div class="list-item"><div><b>${esc(row.title)}</b>
        <small>${esc(row.number)} · ${esc(row.archived_at?.slice(0,10))}</small></div>
        <div class="form-actions">${btn('Открыть','flowDetail:'+row.id,'soft sm')}${archiveActions(row)}</div></div>`).join(''):
        '<p class="muted">Архив документов пуст.</p>'}</section>`;
  }
  function register() {
    if(!S.docflowAvailable)return ui.clientPortal?'':'<div class="notice">Генерация документов в этой версии CRM недоступна. Подключите комплект шаблонов на сервере.</div>';
    return `<section class="card"><div class="card-head"><div><h2 class="card-title">Реестр</h2>
      <p class="card-sub">Основные договоры, дополнительные соглашения и документы по заказам.</p></div>
      ${ui.clientPortal?'':btn('Создать договор или счёт','flowStart','primary')+btn('Шаблоны','flowTemplates','soft sm')+btn('Архив','go:archive','soft sm')}</div>
      ${!ui.clientPortal&&!S.docflowPdf?'<p class="muted">Формирование Word доступно. Для выпуска нужен PDF-конвертер на сервере.</p>':''}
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
    return S.docflowAvailable?(!ui.clientPortal?btn('Создать документ','flowPrepare:'+context+':'+id,'soft'):'')+
      btn('Документы','flowContext:'+context+':'+id,'soft'):'';
  }
  async function contextList(contextType,contextId) {
    const {items}=await api('?'+new URLSearchParams({contextType,contextId}));
    openModal('Документы по карточке','',list(items)+
      (ui.clientPortal?'':`<div class="form-actions">${btn('Новый документ','flowPrepare:'+contextType+':'+contextId,'primary')}</div>`),'wide');
  }
  async function prepare(contextType,contextId) {
    const data=await api('prepare','POST',{contextType,contextId});
    prepared={...data,contextType,contextId};
    if(!data.templates.length)return openModal('Новый документ','','<p>Для этой карточки нет подходящих шаблонов.</p>');
    const source=data.defaults.project_name||data.defaults.customer_display;
    const categories=groups.map(([group,title])=>{
      const items=data.templates.filter(template=>groupFor(template.kind)===group);
      return items.length?`<section class="doc-picker-group"><h3>${title}</h3><div class="doc-picker-grid">${items.map(template=>
        btn(icon('doc')+'<span>'+esc(template.title)+'</span>','flowPick:'+template.kind,'soft')).join('')}</div></section>`:'';
    }).join('');
    openModal('Создать документ',source,categories,'wide');
  }
  function parentChoices(template) {
    return prepared.parents.filter(parent=>template.paymentQr||parent.kind.endsWith(template.kind.slice(-3)));
  }
  function options(kind) {
    const template=prepared?.templates.find(t=>t.kind===kind);
    if(!template)return '';
    const hasPurpose=['B2B','B2C'].includes(template.regime);
    const business=template.regime==='B2B';
    const purpose=hasPurpose?`<label class="field full"><span><input type="checkbox" name="purpose"
      value="${business?'business':'consumer'}" required> ${business?'Заказ для бизнеса':'Заказ для личных нужд'}</span></label>`:'';
    const payer=template.paymentQr?selection('Фактический плательщик','payer',[
      ['','— Подтвердите плательщика —'],kind==='invoice_b2b'?['business','Организация или предприниматель']:['person','Физическое лицо'],
    ],'','required'):'';
    const needsQuote=!template.paymentQr&&(template.rows||kind.startsWith('contract_'));
    const quotes=needsQuote&&prepared.quotes.length?quoteChoice(prepared.quotes):'';
    const parents=parentChoices(template);
    const parent=template.parent?choice('Подписанный основной договор','parentId',parents,parents.length===1?parents[0].id:'','number'):'';
    return '<div class="form-grid">'+purpose+payer+quotes+parent+'</div>';
  }
  function quoteChoice(quotes) {
    return choice('Согласованная смета','quoteId',quotes.map(q=>({...q,
      label:'Версия '+q.revision+' · '+(q.total/100).toLocaleString('ru-RU')+' ₽'})),quotes[0]?.id||'','label');
  }
  async function open(id) {
    detail=await api(id);
    const {document:row,template,values,history,signed,schemes,payment,invoice,paymentOptions,sources,contractSetup}=detail;
    const archived=row.archived_at||row.retired_at;
    const immutable=row.published_version||archived||ui.clientPortal;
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
      ${!ui.clientPortal&&row.published_version&&!archived?btn('Ссылка для клиента','flowMakeShare:'+id,'primary'):''}
      ${!ui.clientPortal&&row.published_version?btn('Ссылки и материалы клиента','flowShares:'+id,'soft'):''}
      ${row.kind==='brief'&&row.published_version?btn(ui.clientPortal?'Заполнить бриф':'Ответы заказчика','flowBriefResponse:'+id,'soft'):''}
      ${S.user.role==='admin'&&!immutable&&version?.pdf_hash?btn('Выпустить','flowPublish:'+id,'primary'):''}
      ${S.user.role==='admin'&&row.published_version&&!signed&&!archived&&signAllowed?btn('Загрузить подписанный PDF','flowSign:'+id,'primary'):''}
      ${S.user.role==='admin'?(archived?archiveActions(row):btn('В архив','flowArchive:'+id,'soft sm')):''}</div>`;
    const contract=row.kind.startsWith('contract_');
    const isInvoice=row.kind.startsWith('invoice_');
    const paymentFields=contract&&!immutable?selection('Схема оплаты','paymentScheme',[['','Выберите схему'],...(schemes||[]).map(s=>[s.id,s.label])],payment?.scheme||'','required')+
      field('Срок оплаты, рабочих дней','paymentDays',String(payment?.lines[0]?.deadline||5),'number','min="1" max="365" required')+
      `<div class="full" data-intermediate-stage ${payment?.scheme==='split_33_33_34'?'':'hidden'}>${field('Название промежуточного этапа','intermediateStage',payment?.stage||'','text',payment?.scheme==='split_33_33_34'?'required':'')}</div>`:'';
    const stageOptions=isInvoice&&!immutable?selection('Платёж по графику','invoiceStage',[
      ['-1','Весь заказ'],...(paymentOptions||[]).map((line,index)=>[String(index),'Платёж '+(index+1)+' · '+line.percent+'%']),
    ],String(invoice?.stage??-1),'required'):'';
    const locked=new Set(['document_number','document_date','document_version',...(contract||row.parent_id?['contract_number','contract_date']:[]),
      ...(contract?['payment_terms']:[]),...(row.quote_id?['total_price']:[]),
      ...(isInvoice?['order_basis','payment_stage','invoice_amount','amount_words']:[])]);
    const editable=!immutable&&template?template.fields.filter(f=>!locked.has(f.name)):[];
    const filled=editable.filter(f=>values[f.name]),missing=editable.filter(f=>!values[f.name]);
    const control=f=>textarea(esc(typeof f.title==='string'?f.title:f.name),'flow_'+f.name,values[f.name]||'');
    const fields=missing.map(control).join('')+(filled.length?`<details class="full doc-filled">
      <summary>Данные из карточки и предыдущей версии · ${filled.length}</summary><div class="form-grid">${filled.map(control).join('')}</div></details>`:'');
    const reuse=editable.length&&sources?.length?`<div class="full doc-reuse">${selection('Данные из выпущенного документа','reuseSource',
      [['','Выберите документ'],...sources.map(source=>[source.id,source.title+' · '+source.number])])}
      ${btn('Заполнить пустые поля','flowReuse:'+id,'soft')}</div>`:'';
    const setup=contractSetup&&!archived?`<section class="card"><h3>Подготовка договора</h3>
      <p class="muted">${contractSetup.dealId?'Привяжите согласованную смету, чтобы подставить стоимость и сформировать договор.'
        :'Черновик сохранён в лиде. Переведите лид в сделку, согласуйте смету и откройте этот же договор.'}</p>
      ${contractSetup.quotes.length?wrapper('flowAttachQuote',quoteChoice(contractSetup.quotes),id).replace('Сохранить изменения','Привязать смету'):
        `<div class="form-actions">${contractSetup.dealId?(S.deals.some(deal=>deal.id===contractSetup.dealId)?
          btn('Открыть сделку','detail:deal:'+contractSetup.dealId,'soft'):btn('К сделкам','go:deals','soft')):
          contractSetup.leadId?(S.user.role==='admin'&&S.requests.some(lead=>lead.id===contractSetup.leadId)?
            btn('Перевести лид в сделку','requestToDeal:'+contractSetup.leadId,'soft'):btn('К лидам','go:requests','soft')):''}</div>`}</section>`:'';
    const draft=!contractSetup&&editable.length&&S.docflowRender?wrapper('flowRender',paymentFields+stageOptions+reuse+fields,id).replace('Сохранить изменения','Сформировать версию'):'';
    const renderStatus=!immutable&&!S.docflowRender?'Генератор здесь недоступен.':!immutable&&!S.docflowPdf?'Word доступен, для выпуска нужен конвертер PDF.':'';
    openModal(row.title,row.number,`<div class="notice">${esc(status({...row,signed_at:signed}))}${template?.paymentQr&&!template.qrApproved?' · QR скрыт до проверки получателя.':''}</div>`+
      (renderStatus&&!contractSetup?'<p class="muted">'+esc(renderStatus)+'</p>':'')+controls+setup+draft+historyList,'wide');
  }
  async function templates() {
    const result=await api('templates');
    openModal('Шаблоны документов','Комплект '+result.version,`<div class="card">${result.templates.map(t=>`<div class="list-item">
      <div><b>${esc(t.title)}</b><small>${t.reviewedAt?'Утверждён':'Ожидает проверки'}</small></div>
      ${S.user.role==='admin'&&!t.reviewedAt?btn('Проверить шаблон','flowTemplate:'+t.kind+':'+t.hash,'sm soft'):''}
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
    if(verb==='flowReuse') {
      const formEl=document.querySelector('[data-form="flowRender"]');
      const source=formEl?.elements.namedItem('reuseSource')?.value;
      if(!source)throw Error('Выберите выпущенный документ');
      const {values}=await api(type+'/reuse/'+source);
      let changed=0;
      for(const [name,value] of Object.entries(values)) {
        const field=formEl.elements.namedItem('flow_'+name);
        if(field&&!field.value.trim()) {field.value=value;changed++;}
      }
      return notify(changed?'Пустые поля заполнены':'Подходящие поля уже заполнены');
    }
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
    if(verb==='flowStart') {
      const linked=[...S.projects.map(row=>['project:'+row.id,'Проект · '+row.title]),
        ...S.deals.filter(row=>row.stage!=='lost'&&!row.projectId).map(row=>['deal:'+row.id,'Сделка · '+row.title]),
        ...S.requests.filter(row=>!row.dealId).map(row=>['lead:'+row.id,'Лид · '+(row.service||row.name)])];
      if(!linked.length)return openModal('Создать документ','','<p>Сначала создайте лид или сделку.</p>'+btn('К лидам','go:requests','primary'));
      return form(verb,'Создать документ',selection('Из какой карточки взять данные','source',[['','Выберите карточку'],...linked],'','required'),
        {label:'Показать шаблоны'});
    }
    if(verb==='flowPick') {
      const template=prepared?.templates.find(item=>item.kind===type);
      if(!template)return;
      const contract=type.startsWith('contract_');
      const needsQuote=!template.paymentQr&&template.rows;
      const missing=template.parent&&!parentChoices(template).length?'Нужен подписанный основной договор.':
        needsQuote&&!prepared.quotes.length?'Сначала согласуйте бриф и создайте смету в сделке.':'';
      if(missing)return openModal(template.title,'','<p>'+missing+'</p>'+
        `<div class="form-actions">${btn('К шаблонам','flowPrepare:'+prepared.contextType+':'+prepared.contextId,'soft')}
        ${prepared.dealId&&S.deals.some(deal=>deal.id===prepared.dealId)?btn('Открыть сделку','detail:deal:'+prepared.dealId,'primary'):''}</div>`);
      return form('flowCreate',template.title,'<input type="hidden" name="kind" value="'+esc(type)+'">'+options(type),
        {label:'Создать черновик',desc:contract&&!prepared.quotes.length?
          'Черновик можно создать сейчас. Смету привяжете перед формированием договора.':
          'Реквизиты и согласованные данные будут подставлены из карточки.'});
    }
    if(verb==='flowTemplate')return form(verb,'Утверждение шаблона',
      `<input type="hidden" name="hash" value="${esc(key)}"><div class="full">${download('document-flow/templates/'+type+'/source','Открыть шаблон Word')}</div>`+
      check('Текст, реквизиты и оформление проверены','reviewed'),{key:type,label:'Утвердить шаблон',
        desc:'Откройте исходный Word-файл и проверьте шаблон перед его использованием.'});
    if(verb==='flowQr')return form(verb,'Проверка получателя QR',
      `<div class="full">${download('document-flow/templates/'+type+'/source','Открыть исходный шаблон с QR')}</div>`+
      '<input type="hidden" name="hash" value="'+esc(key)+'">'+textarea('Основание проверки','basis')+
      check('Я проверил получателя каждого QR этого шаблона в банковском приложении','reviewed'),{key:type,label:'Подтвердить проверку'});
    if(verb==='flowClassify') {
      const {classification}=await api('request-classification/'+type);
      return form(verb,'Классификация заявки',selection('Категория','category',[
        ['clarify','Требуется уточнение'],['warranty','Гарантийная'],['included','В рамках обслуживания'],['paid','Дополнительная платная'],
      ],classification?.category||'clarify','required')+textarea('Основание','basis',classification?.basis||''),{key:type,label:'Сохранить'});
    }
    if(verb==='flowPublish')return form(verb,'Выпустить документ',check('Проверены PDF, условия и реквизиты. Открыть доступ заказчику.','reviewed')+
      '<label class="field full"><span><input type="checkbox" name="shareNow" checked> Подготовить ссылку для клиента на 7 дней</span></label>',
      {key:type,label:'Выпустить'});
    if(verb==='flowSign')return form(verb,'Подписанный экземпляр',
      '<div class="field"><label for="flow-signed">Подписанный PDF</label><input id="flow-signed" name="pdf" class="input" type="file" accept=".pdf,application/pdf" required></div>'+
      textarea('Основание проверки','basis')+check('Проверены подписи на выпущенной версии','reviewed'),{key:type,label:'Сохранить подтверждение'});
    if(verb==='flowArchive')return form(verb,'Архивировать документ',textarea('Основание архивирования','basis'),
      {key:type,label:'В архив',desc:'Документ исчезнет из рабочего реестра. Выпущенный экземпляр останется у клиента.'});
    if(verb==='flowRestore') {
      await api(type+'/restore','POST',{});
      await view.navigate('archive');
      return notify('Документ восстановлен в рабочем реестре');
    }
    if(verb==='flowDelete')return form(verb,'Удалить черновик из архива',
      check('Подтверждаю удаление черновика и его версий','reviewed'),{key:type,label:'Удалить навсегда'});
  }
  async function submit(type,key,data) {
    if(type==='flowMakeShare') {
      return makeShare(key,Number(data.days));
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
    if(type==='flowStart')return prepare(...data.source.split(':'));
    if(type==='flowBriefResponse') {
      await api(key+'/brief-response','POST',{answers:data});
      notify('Ответы сохранены');
      return open(key);
    }
    if(type==='flowCreate') {
      const {id,existing}=await api('','POST',{...data,contextType:prepared.contextType,contextId:prepared.contextId});
      if(existing)notify('Открыт уже созданный документ');
      await updateRegister();
      return open(id);
    }
    if(type==='flowAttachQuote') {
      await api(key+'/quote','PUT',{quoteId:data.quoteId});
      notify('Смета привязана');
      return open(key);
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
      if(data.shareNow==='on') {
        detail=await api(key);
        try {return await makeShare(key,7);}
        catch(error) {await open(key);throw error;}
      }
    }
    if(type==='flowSign') {
      await api(key+'/signed','POST',{version:detail.document.published_version,basis:data.basis,
        reviewed:data.reviewed==='on',pdf:await pdfData(data.pdf,1048576)});
      await updateRegister();
      notify('Подписанный экземпляр сохранён');
    }
    if(type==='flowArchive') {
      await api(key+'/archive','POST',data);
      await view.navigate('archive');
      return notify('Документ перенесён в архив');
    }
    if(type==='flowDelete') {
      if(data.reviewed!=='on')return;
      await api(key,'DELETE',{});
      await view.navigate('archive');
      return notify('Черновик удалён');
    }
    return open(key);
  }
  async function makeShare(key,days) {
    const result=await api(key+'/shares','POST',{days});
    const url=location.origin+'/cabinet/share#'+result.token;
    const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    openModal('Ссылка создана',local?'Ссылка работает на этом компьютере. Для отправки клиенту нужен опубликованный кабинет.':
      'Скопируйте ссылку и код сейчас. Код отправьте отдельно.',
      `<div class="form-grid">${field('Ссылка','shareUrl',url,'text','readonly')}${field('Код доступа','shareCode',result.code,'text','readonly')}</div>
      <div class="form-actions">${btn('Копировать ссылку','flowCopy:field:f-shareUrl','primary')}
      ${btn('Копировать код','flowCopy:field:f-shareCode','soft')}${btn('К списку ссылок','flowShares:'+key,'soft')}</div>`,'wide');
  }
  function changed(event) {
    if(event.target.name==='flow-filter'||event.target.name==='flow-search')filter();
    if(event.target.name==='paymentScheme'&&event.target.form?.dataset.form==='flowRender') {
      const block=event.target.form.querySelector('[data-intermediate-stage]');
      block.hidden=event.target.value!=='split_33_33_34';
      block.querySelector('input').required=!block.hidden;
    }
  }
  return {register,archivePanel,action,dispatch,submit,changed};
}
