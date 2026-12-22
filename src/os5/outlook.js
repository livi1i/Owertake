export function sums(rows){
  const totals={received:0,leads:0,deals:0,projects:0,registrations:0,sales:0,refunds:0};
  for(const row of rows)for(const key of Object.keys(totals))totals[key]+=Number(row[key]||0);
  return totals;
}
export function projection(base,growth,fixed,variable){
  const receipts=Math.round(base*(1+growth/100));
  return {receipts,result:receipts-fixed-Math.round(Math.max(0,receipts)*variable/100)};
}
const fmt=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
const cash=n=>fmt(n/100)+' ₽';
export function chart(days,metric='received'){
  if(!days.length)return '';
  const total=sums(days)[metric],format=['received','refunds'].includes(metric)?cash:fmt;
  const recent=sums(days.slice(-7))[metric],previous=sums(days.slice(-14,-7))[metric];
  const change=recent-previous;
  const value=d=>Number(d[metric]||0);
  const hi=Math.max(0,...days.map(value)),lo=Math.min(0,...days.map(value));
  const x=i=>10+620*i/Math.max(1,days.length-1);
  const y=v=>hi===lo?145:12+133*(hi-v)/(hi-lo);
  const points=days.map((d,i)=>x(i)+','+y(value(d))).join(' ');
  const label=d=>d.day.slice(5).split('-').reverse().join('.');
  const comparison=previous>0?' ('+(change>0?'+':'')+fmt(change/previous*100)+'%)':'';
  return `<div class="office-totals"><div><small>За ${days.length} дн.</small><strong>${format(total)}</strong></div>
    <div><small>За 7 дней</small><strong>${format(recent)}</strong></div>
    <div><small>К предыдущим 7 дням</small><strong>${change>0?'+':''}${format(change)}${comparison}</strong></div></div>
    <div class="office-plot"><span>${format(hi)}</span>
    <svg viewBox="0 0 640 170" role="img" aria-label="По дням с ${label(days[0])} по ${label(days.at(-1))}">
      <defs><linearGradient id="cashFill" x2="0" y2="1"><stop stop-color="#00ccb2" stop-opacity=".35"/><stop offset="1" stop-color="#16abfe" stop-opacity=".02"/></linearGradient></defs>
      ${[12,48,84,120,156].map(h=>'<path d="M10 '+h+'H630" stroke="#096ca8" opacity=".13"/>').join('')}
      <polygon points="10,${y(0)} ${points} 630,${y(0)}" fill="url(#cashFill)"/>
      <polyline points="${points}" stroke="#067bac" stroke-width="3" stroke-linejoin="round" fill="none"/>
      ${days.map((d,i)=>'<circle cx="'+x(i)+'" cy="'+y(value(d))+'" r="4" fill="#00ab9c" stroke="white"><title>'+label(d)+' · '+format(value(d))+'</title></circle>').join('')}
      ${days.map((d,i)=>'<rect class="day-hit" x="'+(x(i)-310/Math.max(1,days.length-1))+'" y="0" width="'+620/Math.max(1,days.length-1)+'" height="160" fill="transparent" data-point="'+label(d)+' · '+format(value(d))+'"/>').join('')}
    </svg><span>${format(lo)}</span><div class="row between"><small>${label(days[0])}</small><small>${label(days.at(-1))}</small></div></div>
    <output data-cursor>${!hi&&!lo?"Нет операций за выбранный период":label(days.at(-1))+" · "+format(value(days.at(-1)))}</output>
    <details><summary>Данные по дням</summary>${days.map(d=>'<div class="row between"><span>'+label(d)+'</span><b>'+format(value(d))+'</b></div>').join('')}</details>`;
}
function breakdown(receipts,result){
  const costs=receipts-result;
  const largest=Math.max(Math.abs(result),Math.abs(receipts),costs,1);
  return [['Поступления',receipts],['Расходы',costs],['Остаток',result]].map(([label,value])=>
    '<div>'+label+'<strong>'+cash(value)+'</strong><div class="crm-gauge"><i style="width:'+Math.abs(value)/largest*100+'%;'+(value<0?'background:#ffa997':'')+'"></i></div></div>'
  ).join('');
}
export function outlook(days,forecast){
  if(!days?.length)return '';
  const base=sums(days).received;
  const metric=['received','leads','deals','projects','registrations','sales','refunds'].find(key=>days.some(day=>Number(day[key])))||'received';
  const scenario=forecast?`<section class="card"><h2>Сценарий на следующие 30 дней</h2>
  <p>За основу взяты сверенные поступления за 30 дней за вычетом возвратов. Можно ввести свою сумму и учесть ожидаемый рост. Данные CRM не изменятся.</p>
  <div class="office-grid">
  <label>База поступлений, ₽<input type="number" class="input" name="plan" step="0.01" value="${base/100}" required></label>
  <label>Изменение поступлений <output>0%</output><input type="range" min="-100" max="200" step="5" value="0" style="--fill:33.333%" name="growth"></label>
  <label>Переменные расходы <output>0%</output><input type="range" min="0" max="100" value="0" name="variable"></label>
  <label>Постоянные расходы, ₽<input class="input" type="number" min="0" max="1000000000" step="0.01" name="fixed" value="0"></label></div>
  <div class="office-totals" aria-live="polite" data-result>${breakdown(base,base)}</div>
  <small>Расчёт денежного остатка, а не бухгалтерской прибыли. Налоги и выплаты учитываются только в указанных расходах.</small></section>`:'';
  return `<div class="office-outlook" data-base="${base}">${scenario}<section class="card"><div class="card-head"><h2>Динамика по дням</h2>
  <select class="select" aria-label="Период графика" data-period><option value="30">30 дней</option><option value="14">14 дней</option></select><select class="select" aria-label="Показатель графика" data-series><option value="received" ${metric==="received"?"selected":""}>Поступления за вычетом возвратов</option><option value="leads" ${metric==="leads"?"selected":""}>Новые лиды</option><option value="deals" ${metric==="deals"?"selected":""}>Новые сделки</option><option value="projects" ${metric==="projects"?"selected":""}>Запуски проектов</option><option value="registrations" ${metric==="registrations"?"selected":""}>Регистрации клиентов</option><option value="sales" ${metric==="sales"?"selected":""}>Сверенные оплаты, шт.</option><option value="refunds" ${metric==="refunds"?"selected":""}>Возвраты, ₽</option></select></div>
  <div data-plot>${chart(days,metric)}</div></section></div>`;
}
export function recalculate(el,days){
  const panel=el.closest('.office-outlook');
  if(!panel)return;
  if(el.matches('[data-series],[data-period]')){
    panel.querySelector('[data-plot]').innerHTML=chart(days.slice(-Number(panel.querySelector('[data-period]').value)),panel.querySelector('[data-series]').value);return
  }
  const [plan,growth,variable,fixed]=panel.querySelectorAll('input');
  if(!fixed)return;
  for(const slider of [growth,variable]){
    slider.previousElementSibling.value=slider.value+'%';
    slider.style.setProperty('--fill',(slider.value-slider.min)/(slider.max-slider.min)*100+'%');
    slider.setAttribute('aria-valuetext',slider.value+'%');
  }
  const out=panel.querySelector('[data-result]');
  if(!plan.value||!plan.validity.valid){out.textContent='Укажите базу расчёта в рублях';return}
  if(!fixed.value||!fixed.validity.valid){out.textContent='Укажите расходы от 0 до 1 млрд ₽';return}
  const {receipts,result}=projection(Math.round(+plan.value*100),+growth.value,Math.round(+fixed.value*100),+variable.value);
  out.innerHTML=breakdown(receipts,result);
}
