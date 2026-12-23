const compare=new Intl.Collator('ru',{numeric:true,sensitivity:'base'});
const normal=value=>value.toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim();

function searchBefore(node,rows,label,onFilter){
  const bar=document.createElement('div');
  bar.className='crm-filter';
  bar.innerHTML='<input type="search" class="input"><output aria-live="polite"></output>';
  const input=bar.firstChild;
  input.placeholder=label;
  input.setAttribute('aria-label',label);
  const index=rows.map(row=>[row,normal(row.textContent)]);
  function apply(){
    const q=normal(input.value).split(' ');
    let visible=0;
    for(const [row,text] of index){
      row.hidden=!q.every(term=>text.includes(term));
      if(!row.hidden)visible++;
      onFilter?.(row,!!input.value&&!row.hidden);
    }
    node.dispatchEvent(new Event('filtered'));
    bar.lastChild.textContent=visible?'Показано '+visible+' из '+rows.length:'Ничего не найдено';
  }
  node.before(bar);
  input.addEventListener('input',apply);
  apply();
}
function tables(root){
  for(const wrap of root.querySelectorAll('.table-wrap')){
    const table=wrap.querySelector('table'),body=table?.tBodies[0];
    if(!body||!table.tHead||body.rows.length<2)continue;
    const rows=Array.from(body.rows);
    if(rows.some(row=>row.cells.length!==table.tHead.rows[0].cells.length))continue;
    if(!rows[0].hasAttribute('data-account'))searchBefore(wrap,rows,'Поиск по таблице');
    if(rows.length>25&&!rows[0].hasAttribute('data-account')){
      const pager=document.createElement('div');
      pager.className='crm-quick';
      pager.innerHTML='<button type="button" class="btn soft">Назад</button><output aria-live="polite"></output><button type="button" class="btn soft">Далее</button>';
      wrap.after(pager);
      const [prev,label,next]=pager.children;
      let page=0;
      function turn(n){
        const matches=rows.filter(r=>!r.hidden),pages=Math.max(1,Math.ceil(matches.length/25));
        page=Math.max(0,Math.min(n,pages-1));
        matches.forEach((r,i)=>r.style.display=Math.floor(i/25)===page?'':'none');
        prev.disabled=!page;next.disabled=page>=pages-1;
        label.textContent=(page+1)+' / '+pages;
        pager.hidden=pages===1;
      }
      prev.onclick=()=>turn(page-1);next.onclick=()=>turn(page+1);
      wrap.addEventListener('filtered',()=>turn(0));turn(0);
    }
    for(const th of table.tHead.rows[0].cells){
      if(!th.textContent.trim()||/Действия/.test(th.textContent)||th.children.length)continue;
      const button=document.createElement('button');
      button.type='button';button.className='crm-order';button.textContent=th.textContent;
      th.replaceChildren(button);
      button.onclick=()=>{
        const reverse=th.getAttribute('aria-sort')==='ascending';
        for(const head of table.tHead.querySelectorAll('[aria-sort]'))head.removeAttribute('aria-sort');
        th.setAttribute('aria-sort',reverse?'descending':'ascending');
        const value=row=>row.cells[th.cellIndex].textContent.trim().replace(/(\d)\s+(?=\d{3}(?:\D|$))/g,'$1');
        rows.sort((a,b)=>compare.compare(value(a),value(b))*(reverse?-1:1));
        body.append(...rows);wrap.dispatchEvent(new Event('filtered'));
      };
    }
  }
}
export function enhance(root){
  tables(root);
  root.querySelectorAll('select').forEach(searchable);
  noticePreview(root);
  const board=root.querySelector('.pipeline-board');
  if(board){
    const cards=Array.from(board.querySelectorAll('.pipeline-card'));
    if(cards.length){
      searchBefore(board,cards,'Найти карточку');
      board.previousElementSibling.querySelector('input').addEventListener('input',event=>{
        for(const lane of board.querySelectorAll('.pipeline-lane')){
          const n=lane.querySelectorAll('.pipeline-card:not([hidden])').length;
          lane.hidden=Boolean(event.target.value.trim())&&!n;
          const badge=lane.querySelector('.lane-head h2 + *');
          if(badge)badge.textContent=n;
        }
        board.scrollLeft=0;
      });
    }
  }
  const lessons=Array.from(root.querySelectorAll('.guide-lesson'));
  if(lessons.length)searchBefore(lessons[0].parentElement,lessons,'Что хотите сделать?',(row,show)=>{row.open=show||row===lessons[0]&&!row.hidden});
  for(const button of root.querySelectorAll('.tabs button'))button.setAttribute('aria-pressed',button.classList.contains('active'));
  for(const button of root.querySelectorAll('.icononly:not([aria-label])')){
    const label={archive:'В архив',edit:'Редактировать',detail:'Открыть',restore:'Восстановить',delete:'Удалить'}[button.dataset.action?.split(':')[0]];
    if(label){button.setAttribute('aria-label',label);button.title=label}
  }
  for(const date of root.querySelectorAll('input[type=date]:not(:disabled):not([readonly])')){
    const bar=document.createElement('div');bar.className='crm-quick';
    const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
    for(const [days,label] of [[0,'Сегодня'],[1,'Завтра'],[7,'+7 дней'],[30,'+30 дней']]){
      const value=new Date(Date.parse(today)+days*86400000).toISOString().slice(0,10);
      if(date.min&&value<date.min||date.max&&value>date.max)continue;
      const button=document.createElement('button');button.type='button';button.className='btn soft sm';button.textContent=label;
      button.onclick=()=>{date.value=value;for(const type of ['input','change'])date.dispatchEvent(new Event(type,{bubbles:true}))};
      bar.append(button);
    }
    date.after(bar);
  }
}
function searchable(select){
  if(select.multiple||select.disabled||select.dataset.picker)return;
  select.dataset.picker='true';
  const picker=document.createElement('dialog');
  picker.className='crm-picker';
  picker.setAttribute('aria-label',select.labels?.[0]?.firstChild?.textContent?.trim()||'Выбор значения');
  picker.innerHTML='<div class="crm-filter"><input type="search" class="input" placeholder="Найти вариант" aria-label="Поиск вариантов"><button class="btn soft" type="button">Закрыть</button></div><div class="crm-options"></div>';
  const input=picker.querySelector('input'),list=picker.lastChild;
  const draw=()=>{
    list.replaceChildren();
    for(const option of select.options){
      if(option.hidden||option.matches(':disabled')||!normal(option.label).includes(normal(input.value)))continue;
      const item=document.createElement('button');
      item.type='button';item.textContent=option.label;
      item.setAttribute('aria-pressed',String(option.selected));
      item.onclick=()=>{
        picker.close();
        if(select.selectedIndex===option.index)return;
        select.selectedIndex=option.index;
        for(const name of ['input','change'])select.dispatchEvent(new Event(name,{bubbles:true}));
      };
      list.append(item);
    }
    if(!list.children.length)list.textContent='Ничего не найдено';
    list.scrollTop=0;
  };
  function open(event){
    event.preventDefault();
    if(picker.open||select.disabled)return;
    select.focus({preventScroll:true});
    input.value='';draw();document.body.append(picker);picker.showModal();input.focus();
  }
  picker.onclose=()=>{picker.remove();if(select.isConnected)select.focus({preventScroll:true})};
  picker.querySelector('button').onclick=()=>picker.close();
  input.oninput=draw;
  picker.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Enter'&&e.target===input){e.preventDefault();list.firstElementChild?.click()}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      const items=Array.from(list.children),i=items.indexOf(e.target);
      items[i<0?0:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
    }
  };
  select.addEventListener('pointerdown',e=>{if(e.button===0)open(e)});
  select.addEventListener('click',open);
  select.addEventListener('keydown',e=>{if(['Enter',' ','ArrowDown','ArrowUp'].includes(e.key))open(e)});
}
function noticePreview(root){
  const preview=root.querySelector('.notice-preview'),form=preview?.closest('form');
  if(!form)return;
  const update=()=>{
    const controls=form.elements;
    preview.textContent=[controls.namedItem('target').selectedOptions[0]?.textContent,controls.namedItem('title').value||'Тема',controls.namedItem('message').value||'Текст уведомления'].join('\n');
  };
  form.addEventListener('input',update);update();
}
