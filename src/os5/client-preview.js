export function clientPreview({S,head,icon,btn,esc}) {
  const sections={
    'client-maintenance':['Обслуживание','server','Регулярная поддержка и лимит часов',[
      ['Подключённые услуги','Название плана, месячный лимит и остаток времени.'],['Работы','Что уже учтено за текущий месяц.']]],
    'client-requests':['Разовые работы','inbox','Дополнительные работы по запросу',[
      ['Тема и проект','Опишите, какую правку или функцию нужно добавить.'],['Статус и переписка','Здесь команда согласует объём, цену и сроки.']]],
    'client-documents':['Документы','doc','Договоры, счета, акты и брифы',[
      ['Документ и версия','Здесь можно открыть выпущенный PDF и скачать его.'],['Подписанный экземпляр','После проверки менеджера он будет доступен в карточке.']]],
    'client-infra':['Домен и хостинг','globe','Подключённая инфраструктура',[
      ['Домен','Имя, провайдер и дата продления.'],['Хостинг','Услуга, плательщик и срок действия.']]],
    'client-support':['Поддержка 24/7','support','Бесплатные консультации и сообщения об ошибках',[
      ['Вопрос по проекту','Выберите проект и опишите, с чем нужна помощь.'],['Переписка','Ответы команды сохраняются в обращении.']]],
  };
  const locked=page=>!S.portalHasProjects&&!!sections[page]&&!(page==='client-documents'&&S.flowDocuments.length);
  const link=(label,url)=>`<a class="btn primary" href="${url}">${label}</a>`;
  const preview=page=>{
    const [title,glyph,description,rows]=sections[page];
    return head(title,description)+`<div class="card portal-preview">
      <div class="portal-preview-head"><div class="list-round">${icon(glyph)}</div><div>
      <h2>Как будет выглядеть раздел</h2><p class="muted">Откроется, когда менеджер привяжет проект к вашему аккаунту.</p></div></div>
      <dl class="portal-preview-rows">${rows.map(([key,text])=>`<div><dt>${key}</dt><dd>${text}</dd></div>`).join('')}</dl>
      <div class="form-actions">${btn('Мои обращения','go:client-intake','soft')}${link('Связаться с агентством','/contacts')}</div></div>`;
  };
  const intake=(compact=false)=>{
    const rows=S.portalLeads.map(lead=>`<li><div><b>${esc(lead.service)}</b><small>${esc(lead.created.slice(0,10))} · ${esc(lead.pipelineStatus||lead.status)}</small></div>
      ${btn('Подробнее','clientLead:'+lead.id,'soft sm')}</li>`).join('');
    return (compact?'':head('Мои обращения','Заявки, которые вы отправили в агентство с этого аккаунта.'))+
      `<section class="card"><div class="card-head"><h2 class="card-title">Заявки в агентство</h2>
      ${compact&&!rows?'':btn(rows?'Новое обращение':'Обсудить проект','clientIntakeForm','primary sm')}</div>
      ${rows?'<ul class="lead-material-list">'+rows+'</ul>':'<p class="muted">Обращений пока нет. Расскажите о задаче, чтобы начать работу.</p>'}</section>`;
  };
  const welcome=()=>head('Мой кабинет №'+S.accountNumber,'Обсудите задачу с командой и следите за своими обращениями.')+
    `<section class="card portal-onboarding"><div><h2>${S.flowDocuments.length?'Проверьте документы':S.portalLeads.length?'Ваши обращения':'Начните с задачи'}</h2><p class="muted">${S.flowDocuments.length?'Документы уже доступны. Откройте их, чтобы проверить условия.':S.portalLeads.length?'Откройте обращение ниже, чтобы уточнить задачу или прочитать ответ команды.':'Опишите задачу. Здесь появятся ответы команды и согласованные документы.'}</p>
      <div class="form-actions">${S.flowDocuments.length?btn('Мои документы','go:client-documents','primary'):S.portalLeads.length?'':btn('Обсудить проект','clientIntakeForm','primary')}${btn('Повторно проверить доступ','portalRefresh','soft')}</div></div>
      <ol><li>Отправьте заявку</li><li>Согласуйте задачу и условия</li><li>Получите доступ к проекту</li></ol></section>`+
    intake(true)+`<section class="card"><h2 class="card-title">После подключения проекта</h2>
      <div class="portal-module-grid">${Object.entries(sections).map(([page,[title,glyph]])=>
      `<button class="btn soft" type="button" data-action="go:${page}">${icon(glyph)} <span>${title}</span><small>${locked(page)?'Предпросмотр':'Открыть'}</small></button>`).join('')}</div></section>`;
  return {locked,preview,intake,welcome};
}
