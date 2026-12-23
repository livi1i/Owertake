import {leadStages,projectBoardStages,S,ui,get} from './model.js';

export function mayAssignLead(lead) {
  return !!lead&&!lead.siteResponsible&&S.user.role==='admin';
}
export const boardStage=(type,row)=>type==='projects'?row.boardStage:row.stage;
export const canDrop=(type,row,stage)=>!!row&&(type!=='projects'||stage!=='done'||row.progress===100);

export function pipelineView(view,type) {
  const {esc,icon,head,btn,tag,table}=view;
  const isLead=type==='requests';
  const isProject=type==='projects';
  const isOwner=S.user.role==='admin';
  const stages=isLead?leadStages:isProject?projectBoardStages:S.dealStages.map(stage=>({...stage,locked:stage.id==='won'}));
  const selected=ui.tab||(globalThis.matchMedia?.('(max-width: 760px)').matches?'Список':'Канбан');
  const records=S[type].filter(row=>!isLead||ui.leadFilter==='all'||
    (ui.leadFilter==='mine'?row.ownerId===S.user.id&&!row.siteResponsible:ui.leadFilter==='site'?row.siteResponsible:!row.ownerId&&!row.siteResponsible));
  const labelFor=row=>isLead?(row.service||row.name):row.title;
  const clientFor=row=>isLead?row.name:row.clientName||get('clients',row.clientId)?.name||'';
  const personFor=row=>row.ownerName||get('staff',row.ownerId)?.name||'Без ответственного';
  const detailType=isLead?'request':isProject?'project':'deal';
  const stageFor=row=>boardStage(type,row);
  const canMove=row=>!stages.some(stage=>stage.id===stageFor(row)&&stage.locked);
  const actions=row=>btn('Открыть','detail:'+detailType+':'+row.id,'soft sm')+
    (isLead&&row.stage==='new'?btn('Связались','contacted:'+row.id,'primary sm'):'')+
    (isLead&&isOwner&&row.stage==='qualified'?btn('В сделки','requestToDeal:'+row.id,'primary sm'):'')+
    (canMove(row)?btn('Перенести','chooseStage:'+type+':'+row.id,'sm'):'');
  const filters=isLead&&isOwner?'<label class="pipeline-filter">Ответственный <select name="leadFilter" class="select">'+
    [['all','Все лиды'],['mine','Мои лиды'],['site','Сайт'],['unassigned','Без ответственного']].map(([value,label])=>
      '<option value="'+value+'" '+(value===ui.leadFilter?'selected':'')+'>'+label+'</option>').join('')+'</select></label>':'';
  const sales=isProject?'':'<nav class="sales-switch" aria-label="Продажи">'+
    [['requests','Лиды'],['deals','Сделки']].map(([key,label])=>'<button type="button" data-action="go:'+key+'" '+(type===key?'aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav>';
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
          '" data-drag-id="'+row.id+'"><div class="pipeline-card-title"><h3>'+esc(labelFor(row))+'</h3>'+
          (canMove(row)?'<button type="button" class="pipeline-grip" draggable="false" data-pipeline-grip data-action="chooseStage:'+type+':'+row.id+
            '" aria-label="Перенести карточку '+esc(labelFor(row))+'" title="Потяните, чтобы перенести">'+icon('grip','sm')+'</button>':'')+
          '</div><p>'+esc(clientFor(row))+
          '</p><div class="pipeline-person">'+icon(isProject?'check':'person','sm')+'<span>'+(isProject?'Согласовано '+row.progress+'%':esc(personFor(row)))+
          '</span></div><div class="pipeline-actions">'+actions(row)+'</div></article>').join('')||'<p class="pipeline-empty">Нет карточек</p>')+'</section>';
    }).join('')+'</div>';
  const handoff=isLead&&isOwner?'<div class="notice pipeline-handoff" data-lead-handoff>'+icon('deal')+
    '<div><b>Перенести в сделки</b><small>Потяните квалифицированный лид за ручку в углу карточки или нажмите «В сделки».</small></div></div>':'';
  return head(isProject?'Проекты':'Продажи',isLead?'Свяжитесь с человеком. Если задача подходит, перенесите лид в «Квалифицированный лид» и продолжайте в сделке.':
    isProject?'Меняйте рабочий статус и следите за согласованием этапов.':'Ведите согласование, договор и оплату по этапам.',
    isProject?(isOwner?btn(icon('plus')+' Новый проект','add:directProject','primary'):'')+btn('Условия перехода из сделки','flowInfo','soft'):isLead?(isOwner?btn('Импорт Excel','importLeads','soft'):'')+btn(icon('plus')+' Новый лид','add:request','primary'):btn(icon('plus')+' Новая сделка','add:deal','primary'))+
    sales+(isLead&&isOwner?'<div class="lead-quick">'+btn('Регистрации без обращений · '+S.accounts.filter(a=>a.role==='customer'&&!a.inquiries&&!a.memberships).length,'registrations','soft sm')+'</div>':'')+tools+body+handoff+(!isLead&&!isProject?'<div class="notice">'+icon('shield')+' Переход в проект учитывает подпись и условия оплаты. '+btn('Условия перехода','flowInfo','soft sm')+'</div>':'');
}
