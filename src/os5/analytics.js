import {outlook} from './outlook.js';
import {leadStages,projectBoardStages,rubles} from './model.js';

function conversion(rows,esc) {
  const staff=new Map(rows.map(r=>[r.staff,r.staff ? r.label || 'Бывший сотрудник' : 'Без ответственного']));
  return `<section class="card crm-conversion"><h2>Конверсия лидов</h2>
    <div class="grid equal"><label>Когда поступил лид<select data-lead-period>
      <option value="999">За всё время</option><option value="7">За 7 дней</option>
      <option value="30">За 30 дней</option><option value="90">За 90 дней</option></select></label>
    <label>Ответственный за лид<select data-agent><option value="*">Все сотрудники</option>
    ${[...staff].map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('')}</select></label></div>
    <p role="status">${conversionText(rows)}</p>
    <small>Считаем долю лидов выбранной группы, которые дошли до сделки и проекта к сегодняшнему дню.</small></section>`;
}
export function conversionText(rows,period=999,agent='*') {
  const group=rows.filter(r=>r.span<=Number(period)&&(agent==='*'||r.staff===agent));
  const sum=key=>group.reduce((n,r)=>n+Number(r[key]),0);
  const total=sum('leads');
  if(!total)return 'По этим условиям лидов нет.';
  const rate=n=>n+' ('+(n/total).toLocaleString('ru-RU',{style:'percent',maximumFractionDigits:1})+')';
  return 'Лидов — '+total+' · До сделки — '+rate(sum('converted'))+' · До проекта — '+rate(sum('launched'));
}
export function updateConversion(target,rows) {
  const panel=target.closest('.crm-conversion');
  if(panel)panel.querySelector('[role=status]').textContent=conversionText(rows||[],panel.querySelector('[data-lead-period]').value,panel.querySelector('[data-agent]').value);
}

export function renderAnalytics({metric,esc,money},report,tab) {
  if(!report)return '<p class="muted" role="status">Загружаем показатели CRM…</p>';
  const {counts,days}=report;
  const kpis=[['Лиды',counts.requests,'inbox'],['Открытые сделки',counts.deals,'deal'],['Проекты',counts.projects,'folder'],
    ['Сверенные поступления',money(rubles(counts.received)),'wallet']];
  function distribution(title,rows,formatted=String) {
    const maximum=Math.max(1,...rows.map(row=>Math.abs(row.value)));
    return `<section class="card crm-chart"><h2>${title}</h2>${rows.length?`<ul>${rows.map(({label,value})=>
      `<li><span>${esc(label)}</span><span class="crm-chart-track" aria-hidden="true"><i style="width:${Math.abs(value)/maximum*100}%"></i></span>
      <b>${esc(formatted(value))}</b></li>`).join('')}</ul>`:'<p class="muted">Зафиксированных записей пока нет.</p>'}</section>`;
  }
  function trend(title,key,formatted=String) {
    if(!days?.length)return distribution(title,[]);
    const pos=Math.max(0,...days.map(day=>day[key]));
    const neg=Math.max(0,...days.map(day=>-day[key]));
    const total=pos+neg||1;
    const baseline=pos/total*100;
    const period=days[0].day.slice(5).split('-').reverse().join('.')+' — '+days.at(-1).day.slice(5).split('-').reverse().join('.');
    return `<section class="card crm-chart"><h2>${title}</h2><p class="muted">Последние 30 дней · ${period}</p>
      <div class="crm-chart-daily" aria-hidden="true" style="--baseline:${baseline||90}%">${days.map(day=>{
        const value=day[key];
        return `<span title="${esc(day.day+' · '+formatted(value))}"><i style="height:${Math.abs(value)/total*100}%;top:${value>=0?baseline-value/total*100:baseline}%"></i></span>`;
      }).join('')}</div>
      ${!pos&&!neg?'<p class="muted">В этом периоде записей пока нет.</p>':''}
      <details class="crm-chart-details"><summary>Значения по дням</summary>
      <ul>${days.map(day=>`<li><time datetime="${day.day}">${day.day}</time><b>${esc(formatted(day[key]))}</b></li>`).join('')}</ul></details></section>`;
  }
  const byStage=(options,rows)=>options.map(({id,label})=>({label,value:rows?.find(row=>row.id===id)?.value||0}));
  const cash=value=>money(rubles(value));
  const charts={
    'Прогноз':()=>'',
    'Обзор':()=>trend('Новые лиды по дням','leads')+distribution('Сделки по этапам',report.dealStages||[]),
    'Лиды':()=>trend('Новые лиды по дням','leads')+distribution('Лиды по этапам',byStage(leadStages,report.leadStages))+
      distribution('Источники лидов',byStage([{id:'site',label:'Сайт'},{id:'staff',label:'Добавлены в CRM'},{id:'partner',label:'Партнёры'}],report.origins))+
      distribution('Направления по числу лидов',report.services||[]),
    'Сделки':()=>trend('Новые сделки по дням','deals')+distribution('Сделки по этапам',report.dealStages||[]),
    'Проекты':()=>trend('Новые проекты по дням','projects')+distribution('Проекты по статусам',byStage(projectBoardStages,report.projectStages)),
    'Оплаты':()=>trend('Сверенные поступления за вычетом возвратов','received',cash)+
      distribution('Финансы за весь период',[{label:'Выставлено по счетам',value:counts.billed},{label:'Сверенные поступления',value:counts.received}],cash),
    'Партнёры':()=>distribution('Лиды от партнёров',report.partners||[]),
    'Сайт':()=>'<section class="card crm-chart"><h2>Посещаемость сайта</h2><p class="muted">Источник веб-аналитики не подключён. Заявки с сайта уже учитываются во вкладке «Лиды».</p></section>',
  };
  return (!tab||tab==='Обзор'||tab==='Прогноз'?outlook(days,tab==='Прогноз'):'')+'<div class="metric-grid">'+kpis.map(([label,value,glyph])=>metric(label,'За весь период',value,glyph)).join('')+
    '</div>'+(!tab||['Обзор','Лиды','Сделки'].includes(tab)?conversion(report.conversion||[],esc):'')+'<div class="grid equal crm-charts">'+(charts[tab]||charts['Обзор'])()+'</div>';
}
