import {leadStages,projectBoardStages,S,ui,get} from './model.js';

export function mayAssignLead(lead) {
  return !!lead&&(S.user.role==='admin'||lead.ownerId===S.user.id);
}
export const boardStage=(type,row)=>type==='projects'?row.boardStage:row.stage;
export const canDrop=(type,row,stage)=>!!row&&(type!=='projects'||stage!=='done'||row.progress===100);

export function pipelineView(view,type) {
  const {esc,icon,head,btn,tag,table}=view;
  const isLead=type==='requests';
  const isProject=type==='projects';
  const isOwner=S.user.role==='admin';
  const stages=isLead?leadStages:isProject?projectBoardStages:S.dealStages.map(stage=>({...stage,locked:stage.id==='won'}));
  const selected=ui.tab||'Канбан';
  const records=S[type].filter(row=>!isLead||ui.leadFilter==='all'||
    (ui.leadFilter==='mine'?row.ownerId===S.user.id:!row.ownerId));
  const labelFor=row=>isLead?(row.service||row.name):row.title;
  const clientFor=row=>isLead?row.name:row.clientName||get('clients',row.clientId)?.name||'';
  const personFor=row=>row.ownerName||get('staff',row.ownerId)?.name||'Без ответственного';
  const detailType=isLead?'request':isProject?'project':'deal';
  const stageFor=row=>boardStage(type,row);
  const canMove=row=>!stages.some(stage=>stage.id===stageFor(row)&&stage.locked);
  const actions=row=>btn('Открыть','detail:'+detailType+':'+row.id,'soft sm')+
    (canMove(row)?btn('Перенести','chooseStage:'+type+':'+row.id,'sm'):'');
  const filters=isLead&&isOwner?'<label class="pipeline-filter">Ответственный <select name="leadFilter" class="select">'+
    [['all','Все лиды'],['mine','Мои лиды'],['unassigned','Без ответственного']].map(([value,label])=>
      '<option value="'+value+'" '+(value===ui.leadFilter?'selected':'')+'>'+label+'</option>').join('')+'</select></label>':'';
  const tools='<div class="pipeline-toolbar"><div class="tabs" aria-label="Вид воронки">'+
    ['Канбан','Список','Статистика'].map(name=>'<button type="button" data-action="tab" data-value="'+name+'" aria-pressed="'+(selected===name)+'" class="'+(selected===name?'active':'')+'">'+name+'</button>').join('')+
    '</div>'+filters+(!isLead&&!isProject?btn('Настроить этапы','stageEditor:deals','soft sm'):'')+'</div>';
  const body=selected==='Список'?'<div class="card pipeline-list">'+table(
    [isLead?'Лид':isProject?'Проект':'Сделка','Клиент',isProject?'Согласовано':'Ответственный','Этап','Действия'],
    records.map(row=>'<tr><td><b>'+esc(labelFor(row))+'</b></td><td>'+esc(clientFor(row))+'</td><td>'+(isProject?row.progress+'%':esc(personFor(row)))+
      '</td><td>'+tag(stages.find(stage=>stage.id===stageFor(row))?.label||'—')+'</td><td><div class="pipeline-actions">'+actions(row)+'</div></td></tr>'))+'</div>'
    :selected==='Статистика'?'<div class="metric-grid">'+stages.map(stage=>view.metric(esc(stage.label),'Карточек на этапе',records.filter(row=>stageFor(row)===stage.id).length,isLead?'inbox':'deal')).join('')+'</div>'
    :'<div class="kanban pipeline-board" tabindex="0" aria-label="'+(isLead?'Воронка лидов':isProject?'Доска проектов':'Воронка сделок')+'">'+stages.map(stage=>{
      const rows=records.filter(row=>stageFor(row)===stage.id);
      return '<section class="lane pipeline-lane" data-pipeline="'+type+'" data-stage="'+esc(stage.id)+'" data-locked="'+!!stage.locked+
        '"><div class="lane-head"><h2>'+esc(stage.label)+'</h2>'+tag(rows.length,'gray')+'</div>'+
        (rows.map(row=>'<article class="deal-card pipeline-card" draggable="'+canMove(row)+'" data-drag-type="'+type+
          '" data-drag-id="'+row.id+'"><h3>'+esc(labelFor(row))+'</h3><p>'+esc(clientFor(row))+
          '</p><div class="pipeline-person">'+icon(isProject?'check':'person','sm')+'<span>'+(isProject?'Согласовано '+row.progress+'%':esc(personFor(row)))+
          '</span></div><div class="pipeline-actions">'+actions(row)+'</div></article>').join('')||'<p class="pipeline-empty">Нет карточек</p>')+'</section>';
    }).join('')+'</div>';
  return head(isLead?'Лиды':isProject?'Проекты':'Сделки',isLead?'Распределяйте заявки и ведите их до сделки.':
    isProject?'Меняйте рабочий статус и следите за согласованием этапов.':'Ведите согласование, договор и оплату по этапам.',
    isProject?btn('Условия перехода из сделки','flowInfo','soft'):isLead?btn(icon('plus')+' Новый лид','add:request','primary'):btn(icon('plus')+' Новая сделка','add:deal','primary'))+
    tools+body+(!isLead&&!isProject?'<div class="notice">'+icon('shield')+' Переход в проект учитывает подпись и условия оплаты. '+btn('Условия перехода','flowInfo','soft sm')+'</div>':'');
}
