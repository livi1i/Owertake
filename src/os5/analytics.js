import {outlook} from './outlook.js';
import {leadStages,projectBoardStages,rubles} from './model.js';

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
    '</div>'+'<div class="grid equal crm-charts">'+(charts[tab]||charts['Обзор'])()+'</div>';
}
