import {unzipSync,strFromU8} from 'fflate';

export function spreadsheet(bytes){
  if(bytes.length>5000000)throw Error('Выберите XLSX до 5 МБ');
  let total=0;
  const files=unzipSync(bytes,{filter:f=>{
    if(!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(f.name))return false;
    if((total+=f.originalSize)>12000000)throw Error('Слишком большая таблица');
    return true;
  }});
  function xml(path,tag){
    if(!files[path])return [];
    const doc=new DOMParser().parseFromString(strFromU8(files[path]),'application/xml');
    if(doc.querySelector('parsererror'))throw Error('Не удалось прочитать лист');
    return [...doc.getElementsByTagName(tag)];
  }
  const strings=xml('xl/sharedStrings.xml','si').map(n=>n.textContent);
  const rows=xml('xl/worksheets/sheet1.xml','row').map(r=>{
    const cells=[];
    for(const c of r.getElementsByTagName('c')){
      const key=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
      if(!key)continue;
      const i=[...key].reduce((n,k)=>26*n+k.charCodeAt(0)-64,0)-1;
      if(i>99)continue;
      const v=c.querySelector('v')?.textContent||'';
      cells[i]=(c.querySelector('f')?'':c.getAttribute('t')==='s'?strings[Number(v)]:c.querySelector('is')?.textContent||v)?.trim();
    }
    return cells;
  }).filter(r=>r.some(Boolean));
  if(rows.length<2||rows.length>501)throw Error('На первом листе нужны заголовки и от 1 до 500 записей');
  return rows;
}
const phone=v=>v.replace(/\D/g,'').replace(/^[78](?=\d{10}$)/,'');
export function importLeads(view,os,refresh){
  const {esc,openModal}=view;
  openModal('Импорт лидов','Первый лист XLSX, до 500 записей. Проверьте соответствие колонок перед импортом.',
    '<input class="input" type="file" accept=".xlsx" aria-label="Таблица Excel" id="lead-sheet"><div id="mapping"></div><p role="status" id="report"></p>','wide');
  const file=document.querySelector('#lead-sheet'),box=document.querySelector('#mapping'),report=document.querySelector('#report');
  const fields=[['Имя',/имя|фио|контактное лицо/i],['Телефон',/тел|номер|phone/i],['Организация',/организац|название|компани|наименование/i],['Сфера деятельности',/сфер|отрасл|категор|рубрика|деятельност/i]];
  file.onchange=async()=>{
    box.replaceChildren();report.textContent='';
    if(!file.files.length)return;
    file.disabled=true;
    try{
      if(file.files[0].size>5000000)throw Error('Выберите XLSX до 5 МБ');
      const [head,...rows]=spreadsheet(new Uint8Array(await file.files[0].arrayBuffer()));
      const options=head.map((h,i)=>h?'<option value="'+i+'">'+esc(h)+'</option>':'').join('');
      box.innerHTML=fields.map(([label])=>'<label class="field">'+label+'<select class="input"><option value="-1">Пропустить</option>'+options+'</select></label>').join('')+
        '<div class="table-wrap" style="max-height:35vh;overflow:auto"></div><label><input type="checkbox"> Подтверждаю согласие на обработку данных по каждой выбранной записи</label><button type="button" class="btn primary" disabled>Импортировать</button>';
      const controls=[...box.querySelectorAll('select')],accept=box.querySelector('input'),submit=box.querySelector('button');
      const known=new Set((await os('requests')).items.map(r=>phone(r.contact)));
      let ready=[];
      function preview(){
        const seen=new Set(known);ready=[];accept.checked=false;submit.disabled=true;
        const body=rows.map(row=>{
          const [name,contact,org,sector]=controls.map(c=>row[c.value]||'');
          const key=phone(contact);
          const reason=!(name||org)||!/^\d{10}$/.test(key)||/[a-zа-я]/i.test(contact)?'Проверьте имя и телефон':(name||org).length>80||contact.length>200||org.length+sector.length>4900?'Длинное значение':seen.has(key)?'Дубль':'';
          if(!reason){
            seen.add(key);
            ready.push({name:name||org,contact,description:[org&&'Организация: '+org,sector&&'Сфера: '+sector].filter(Boolean).join('\n'),service:'Направление не указано',consent:true});
          }
          return '<tr>'+[name,contact,org,sector,reason||'Готово'].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
        });
        box.querySelector('.table-wrap').innerHTML='<table><thead><tr><th>Имя</th><th>Телефон</th><th>Организация</th><th>Сфера</th><th>Проверка</th></tr></thead><tbody>'+body.join('')+'</tbody></table>';
        report.textContent='Готово к импорту: '+ready.length+' из '+rows.length;
      }
      controls.forEach((c,i)=>{c.value=String(head.findIndex(h=>fields[i][1].test(h||'')));c.onchange=preview});
      preview();accept.onchange=()=>submit.disabled=!accept.checked||!ready.length;
      submit.onclick=async()=>{
        for(const el of [file,...controls,accept,submit])el.disabled=true;
        let count=0;
        try{
          for(const data of ready){
            if(!box.isConnected)break;
            await os('requests','POST',data);count++;report.textContent='Добавлено: '+count+' из '+ready.length;
          }
          report.textContent='Добавлено: '+count+'. Пропущено: '+(rows.length-count);
        }catch(e){report.textContent='Добавлено: '+count+'. Импорт остановлен. '+e.message}
        await refresh();
      };
    }catch(e){report.textContent=e.message}
    finally{file.disabled=false}
  };
}
