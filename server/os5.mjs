import {documentFlow} from './document-flow.mjs';
const os5Id = () => crypto.randomUUID();
const os5Stamp = () => new Date().toISOString();
export const os5Request = /^\/api\/os5(?:\/|$)/;

export async function os5(request, path, user, body, db, prices, {fail,text,hex,json,priceSource,mailRuntime,documentRuntime}) {
  const os5NotFound = () => fail("Запись не найдена",404);
  if (!user) fail('Войдите в аккаунт',401);
  const owner = user.role === 'admin';
  const manager = user.role === 'manager';
  const method = request.method;
  const [, , , section, id, action, sub] = path.split('/');
  if (section==='document-flow') return documentFlow({request,id,action,sub,user,body,runtime:documentRuntime,db,fail,json,hex});
  const one = (sql,...args) => db.prepare(sql).bind(...args).first();
  const all = async (sql,...args) => (await db.prepare(sql).bind(...args).all()).results;
  const command = (sql,...args) => db.prepare(sql).bind(...args);
  const mutate = (...commands) => db.batch(commands);
  const commandAudit = (entity, key, event, detail = {}) => command(
    'INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created) VALUES (?,?,?,?,?,?)',
    user.id, entity, key, event, JSON.stringify(detail), os5Stamp(),
  );
  const staff = () => { if (!owner) fail('Требуются права владельца',403); };
  if(manager&&section==='tasks'){
    if(method==='GET'&&!id)return json({items:await all("SELECT t.*,a.priority,a.assignee,u.name AS employee FROM os5_tasks t LEFT JOIN os5_task_details a ON t.id=a.task_id LEFT JOIN users u ON u.id=a.assignee WHERE a.assignee=? ORDER BY t.done_at IS NOT NULL,CASE a.priority WHEN 'high' THEN 0 WHEN 'low' THEN 2 ELSE 1 END,t.due_on IS NULL,t.due_on,t.created DESC",user.id)});
    if(method==='POST'&&id&&action==='done'){
      const done=body.done!==false;
      const result=await mutate(command('UPDATE os5_tasks SET done_at=? WHERE id=? AND EXISTS(SELECT 1 FROM os5_task_details WHERE task_id=? AND assignee=?)',done?os5Stamp():null,id,id,user.id),
        command("INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created) SELECT ?,'task',?,?, '{}',? WHERE changes()=1",user.id,id,done?'done':'reopened',os5Stamp()));
      if(!(result[0].meta?.changes??result[0].changes))os5NotFound();
      return json({ok:true});
    }
    staff();
  }
  async function taskDetails(key){
    if(body.assignee===undefined&&body.priority===undefined)return [];
    const assignee=body.assignee||null;
    if(assignee&&!await one("SELECT id FROM users WHERE id=? AND role IN ('admin','manager')",assignee))fail('Нужен сотрудник агентства');
    return [command('INSERT INTO os5_task_details VALUES(?,?,?) ON CONFLICT(task_id) DO UPDATE SET assignee=excluded.assignee,priority=excluded.priority',key,assignee,options(body.priority||'normal',['normal','high','low']))];
  }
  if(section==='prices'&&method==='PUT'&&id&&!action){
    staff();
    if(!Object.hasOwn(prices,id))os5NotFound();
    if(!Number.isSafeInteger(body.amount)||body.amount<1||body.amount>9999999999)fail('Проверьте цену');
    if(!priceSource||prices[id].minor!==body.previous)fail('Обновите каталог перед изменением цены',409);
    const content=JSON.parse(priceSource);
    content.prices={...content.prices,[id]:(body.amount/100).toFixed(2)};
    if(body.offer!==undefined){
      const item=body.offer;
      if((prices[id].revision||0)!==body.revision)fail('Обновите каталог перед изменением услуги',409);
      if(!item||typeof item.name!=='string'||!item.name.trim()||item.name.length>200||
        typeof item.scope!=='string'||!item.scope.trim()||item.scope.length>4000||
        !Object.values(prices).some(p=>p.groupId===item.groupId)||typeof item.active!=='boolean'||
        !['once','month','year','hour','km'].includes(item.period))fail('Проверьте параметры услуги');
      content.prices['meta:'+id]=JSON.stringify({name:item.name.trim(),scope:item.scope.trim(),period:item.period,
        groupId:item.groupId,active:item.active,revision:body.revision+1});
    }
    const result=await mutate(command("UPDATE content SET data=? WHERE id='public' AND data=?",JSON.stringify(content),priceSource),
      command("INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created) SELECT ?,'price',?,'updated',?,? WHERE changes()=1",user.id,id,JSON.stringify({from:body.previous,to:body.amount}),os5Stamp()));
    if(!(result[0].meta?.changes??result[0].changes))fail('Данные изменились. Обновите каталог',409);
    return json({ok:true});
  }
  const leadOwnerNames=new Set(['илья','иван','ваня']);
  const canOwnLead=person=>person?.role==='admin'&&leadOwnerNames.has(person.name.trim().toLowerCase().split(/\s+/)[0]);
  const siteLead=alias=>`EXISTS(SELECT 1 FROM content c WHERE c.id='consent:'||${alias}.id
    AND CASE WHEN json_valid(c.data) THEN json_extract(c.data,'$.purpose')='inquiry'
    AND COALESCE(json_extract(c.data,'$.source'),'website')='website' ELSE 0 END)`;
  const required = (value,label,max=200) => {
    const safe=text(value,max+1);
    if (!safe || safe.length>max) fail('Проверьте поле «'+label+'»');
    return safe;
  };
  const get = async (table,key) => {
    const value=await one('SELECT * FROM '+table+' WHERE id=?',key);
    if (!value) os5NotFound();
    return value;
  };
  const date = (value) => {
    if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) ||
      new Date(value).toISOString().slice(0,10)!==value) fail('Укажите действительную дату');
    return value;
  };
  const options = (value, values) => {
    if (!values.includes(value)) fail('Проверьте выбранное значение');
    return value;
  };
  const amount = (value,max=10000000000) => {
    if (!Number.isSafeInteger(value) || value<1 || value>max) fail('Сумму укажите целым числом в копейках');
    return value;
  };
  const verifiedPdf = async (value) => {
    if (typeof value!=='string' || value.length>699052 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) fail('Укажите PDF не больше 512 КБ');
    let data;
    try { data=atob(value); } catch { fail('Некорректный PDF'); }
    if (btoa(data)!==value || data.length>524288 || !data.startsWith('%PDF-') || !data.trimEnd().endsWith('%%EOF')) fail('Некорректный PDF');
    const bytes=Uint8Array.from(data,c=>c.charCodeAt(0));
    return {value, digest:hex(await crypto.subtle.digest('SHA-256',bytes))};
  };
  const getProject = async (projectId) => {
    const project=await one(`SELECT p.id,p.title,p.client_id,p.created,c.name AS client_name FROM os5_projects p
       JOIN os5_clients c ON c.id=p.client_id WHERE p.id=? AND (?=1 OR (?=1 AND p.owner_id=?) OR EXISTS
       (SELECT 1 FROM os5_memberships m WHERE m.project_id=p.id AND m.user_id=?))`,projectId,Number(owner),Number(manager),user.id,user.id);
    if (!project) os5NotFound();
    return project;
  };
  const canReadInvoice = async (invoiceId) => {
    if (owner) return;
    if (!await one(`SELECT 1 FROM os5_projects p JOIN os5_memberships m ON m.project_id=p.id
      JOIN os5_invoices i ON i.id=p.invoice_id WHERE i.id=? AND m.user_id=? AND i.issued_at IS NOT NULL AND i.revoked_at IS NULL`,invoiceId,user.id)) os5NotFound();
  };
  if(section==='framework'){
    staff();
    if(method==='GET')return json({enabled:Boolean(documentRuntime?.framework)});
    if(!documentRuntime?.framework||method!=='POST')fail('Шаблоны 10.27 не подключены',503);
    const lead=await get('leads',id);
    const kind=options(body.kind,['B2B','B2C']);
    const values={kind,contract_date:new Date(date(body.date)).toLocaleDateString('ru-RU',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric'})};
    for(const key of ['contract_number','customer_preamble','customer_requisites','customer_signer'])values[key]=required(body[key],key,3000);
    const docx=await documentRuntime.framework(values);
    await mutate(commandAudit('request',lead.id,'framework-draft',{kind,number:values.contract_number}));
    return json({docx});
  }
  if(section==='outgoing'&&method==='GET'&&!id){
    staff();
    return json({items:await all('SELECT mailbox,recipient,subject,state,created FROM os5_outgoing ORDER BY created DESC LIMIT 100')});
  }
  if(section==='mailbox'){
    staff();
    if(!mailRuntime)fail('Почтовый модуль на этом сервере не подключён',503);
    if(method!=='POST'||action!=='send')return json(await mailRuntime({method,id,action,body,fail}));
    const key=body.requestId;
    if(!/^[a-f0-9-]{36}$/.test(key)||!['site','info','agency'].includes(id))fail('Откройте новую форму письма');
    const to=required(body.to,'Получатель'),subject=required(body.subject,'Тема',170),message=required(body.message,'Сообщение',4000);
    const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([user.id,id,to,subject,message]))));
    const [claim]=await mutate(command("INSERT OR IGNORE INTO os5_outgoing VALUES(?,?,?,?,?,?,'pending',?)",key,user.id,id,to,subject,digest,os5Stamp()));
    if(!(claim.meta?.changes??claim.changes)){
      const row=await one('SELECT * FROM os5_outgoing WHERE id=?',key);
      if(row?.fingerprint===digest&&row.state==='accepted')return json({accepted:true});
      fail('Запрос уже зарегистрирован. Проверьте историю отправки',409);
    }
    try{
      const result=await mailRuntime({method,id,action,body:{to,subject,message},fail});
      await mutate(command('UPDATE os5_outgoing SET state=? WHERE id=?',result.accepted?'accepted':'unknown',key));
      return json(result);
    }catch(error){
      await mutate(command('UPDATE os5_outgoing SET state=? WHERE id=?',[400,503].includes(error.status)?'failed':'unknown',key));
      throw error;
    }
  }
  if(section==='notices'){
    if(method==='GET'&&!id){
      if(owner)return json({items:await all('SELECT n.*,u.name recipient_name FROM os5_notices n LEFT JOIN users u ON u.id=n.recipient ORDER BY n.created DESC LIMIT 100')});
      if(user.role!=='client')fail('Нет доступа',403);
      return json({items:await all(`SELECT n.id,n.title,n.message,n.created,r.seen FROM os5_notices n
        LEFT JOIN os5_notice_reads r ON r.notice_id=n.id AND r.user_id=?
        WHERE n.recipient IS NULL OR n.recipient=? ORDER BY r.seen IS NULL DESC,n.created DESC LIMIT 100`,user.id,user.id)});
    }
    if(method==='POST'&&id&&action==='read'&&user.role==='client'){
      await mutate(command('INSERT OR IGNORE INTO os5_notice_reads SELECT id,?,? FROM os5_notices WHERE id=? AND (recipient IS NULL OR recipient=?)',user.id,os5Stamp(),id,user.id));
      return json({ok:true});
    }
    staff();
    if(method==='POST'&&!id){
      const target=required(body.target,'Получатель'),key=os5Id();
      if(target!=='all'&&!(await one("SELECT id FROM users WHERE role='client' AND id=?",target)))fail('Выберите клиента');
      if(target==='all'&&body.confirm!==true)fail('Подтвердите общую рассылку');
      await mutate(command('INSERT INTO os5_notices VALUES (?,?,?,?,?,?)',key,user.id,target==='all'?null:target,required(body.title,'Тема',120),required(body.message,'Текст',2000),os5Stamp()),commandAudit('notice',key,'published',{target}));
      return json({id:key},201);
    }
    os5NotFound();
  }
  if(section==='account-view'&&id&&method==='GET'){
    staff();
    if(!(await one("SELECT id FROM users WHERE role='client' AND id=?",id)))os5NotFound();
    const projects=await all('SELECT p.title,p.id,(SELECT status FROM os5_project_board WHERE project_id=p.id) board_status FROM os5_memberships m JOIN os5_projects p ON p.id=m.project_id WHERE m.user_id=?',id);
    const leads=await all('SELECT id,service,created FROM leads WHERE user_id=? ORDER BY created DESC',id);
    await mutate(commandAudit('account',id,'support-view'));
    return json({projects,leads});
  }
  if (section==='maintenance') {
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const period=today.slice(0,7)+'-01';
    if (!id&&method==='GET') return json({items:await all(`
      SELECT m.*,p.title AS project_title,c.name AS client_name,terms.starts,terms.ends,terms.cycle,terms.cost,employee.name AS responsible,
        (SELECT COALESCE(SUM(w.minutes),0) FROM os5_maintenance_work w WHERE w.plan_id=m.id AND w.worked_on>=? AND w.worked_on<=?) AS used_minutes
      FROM os5_maintenance_plans m JOIN os5_projects p ON p.id=m.project_id LEFT JOIN os5_maintenance_terms terms ON terms.plan_id=m.id LEFT JOIN users employee ON employee.id=p.owner_id
      JOIN os5_clients c ON c.id=p.client_id WHERE ?=1 OR (?=1 AND p.owner_id=?) OR
        (?=0 AND EXISTS(SELECT 1 FROM os5_memberships a WHERE a.project_id=p.id AND a.user_id=?))
      ORDER BY m.active DESC,m.created DESC`,period,today,Number(owner),Number(manager),user.id,Number(manager),user.id)});
    if (!owner&&!manager) fail('Требуются права сотрудника',403);
    const minutes = (value,max) => {
      if (!Number.isInteger(value)||value<1||value>max) fail('Укажите допустимое целое число минут');
      return value;
    };
    if (!id&&method==='POST') {
      staff();
      const project=await getProject(body.projectId);
      const starts=body.starts?date(body.starts):'0001-01-01',ends=body.ends?date(body.ends):null;
      if(ends&&ends<starts)fail('Проверьте период обслуживания');
      const key=os5Id();
      await mutate(command('INSERT INTO os5_maintenance_plans(id,project_id,title,monthly_minutes,created) VALUES (?,?,?,?,?)',
        key,project.id,required(body.title,'Название услуги'),minutes(body.monthlyMinutes,44640),os5Stamp()),
        command('INSERT INTO os5_maintenance_terms VALUES(?,?,?,?,?)',key,starts,ends,options(body.cycle??'month',['month','quarter','year']),body.cost==null?null:amount(body.cost)),
        commandAudit('maintenance',key,'created',{projectId:project.id}));
      return json({id:key},201);
    }
    if (id) {
      const plan=await get('os5_maintenance_plans',id);
      if (manager&&!await one('SELECT id FROM os5_projects WHERE id=? AND owner_id=?',plan.project_id,user.id)) os5NotFound();
      if (!action&&method==='GET') return json({work:await all(`SELECT w.*,u.name AS actor_name
        FROM os5_maintenance_work w LEFT JOIN users u ON u.id=w.actor_id WHERE w.plan_id=?
        ORDER BY w.worked_on DESC,w.created DESC`,id)});
      if (!action&&method==='PUT') {
        staff();
        if (typeof body.active!=='boolean') fail('Укажите состояние обслуживания');
        await mutate(command('UPDATE os5_maintenance_plans SET active=? WHERE id=?',Number(body.active),id),
          commandAudit('maintenance',id,body.active?'resumed':'paused'));
        return json({ok:true});
      }
      if (action==='work'&&method==='POST') {
        const workedOn=date(body.workedOn);
        if(await one('SELECT 1 FROM os5_maintenance_terms WHERE plan_id=? AND (starts>? OR ends<?)',id,workedOn,workedOn))fail('Дата вне срока обслуживания',409);
        if (workedOn>today) fail('Дата работ не может быть в будущем');
        const key=os5Id();
        await mutate(command(`INSERT INTO os5_maintenance_work(id,plan_id,actor_id,worked_on,minutes,note,created)
          SELECT ?,id,?,?,?,?,? FROM os5_maintenance_plans WHERE id=? AND active=1
          AND (?=1 OR EXISTS(SELECT 1 FROM os5_projects p WHERE p.id=project_id AND p.owner_id=?))`,
          key,user.id,workedOn,minutes(body.minutes,1440),required(body.note,'Выполненные работы',2000),os5Stamp(),id,Number(owner),user.id));
        if (!await one('SELECT id FROM os5_maintenance_work WHERE id=?',key)) fail('Обслуживание приостановлено или доступ изменился',409);
        return json({id:key},201);
      }
    }
    os5NotFound();
  }
  if(section==='avatar'&&method==='PUT'&&!id){
    const v=body.image;
    if(v!==null){
      if(typeof v!=='string'||v.length>230000||!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(v))fail('Некорректный PNG');
      let raw;
      try{raw=atob(v);}catch{fail('Некорректный PNG');}
      const header=new DataView(Uint8Array.from(raw.slice(0,24),c=>c.charCodeAt(0)).buffer);
      if(raw.length<65||raw.slice(12,16)!=='IHDR'||header.getUint32(16)!==192||header.getUint32(20)!==192||raw.slice(-8,-4)!=='IEND')fail('Нужен PNG 192 × 192');
    }
    await mutate(command("INSERT INTO content(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",'os5:avatar:'+user.id,JSON.stringify(v)));
    return json({ok:true});
  }
  if (['profile','alert-settings'].includes(section) && !id) {
    const key='os5:'+section+':'+user.id;
    const previous=JSON.parse((await one('SELECT data FROM content WHERE id=?',key))?.data||'{}');
    if (method==='GET') return json({settings:previous,avatar:section==='profile'?JSON.parse((await one('SELECT data FROM content WHERE id=?','os5:avatar:'+user.id))?.data||'null'):null,accountNumber:(await one('SELECT seq+9999 AS n FROM os5_account_numbers WHERE user_id=?',user.id))?.n});
    if (method==='PUT') {
      let settings;
      const commands=[];
      if (section==='profile') {
        const name=required(body.name,'Имя',80);
        settings={phone:text(body.phone,60),tz:options(body.tz,['Europe/Moscow','Europe/Kaliningrad','Europe/Stockholm'])};
        commands.push(command('UPDATE users SET name=? WHERE id=?',name,user.id));
      } else {
        const setting=options(body.key,['inapp_leads','inapp_tasks','inapp_payments','inapp_renewals','email_leads','email_project','email_renewals','email_services','email_news']);
        if (typeof body.enabled!=='boolean') fail('Укажите состояние уведомления');
        settings={...previous,[setting]:body.enabled};
        await mutate(command("INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=json_set(content.data,?,json(?))",
          key,JSON.stringify(settings),'$.'+setting,JSON.stringify(body.enabled)));
        return json({settings});
      }
      commands.push(command('INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',key,JSON.stringify(settings)));
      await mutate(...commands);
      return json({settings});
    }
  }
  if (section==='preferences' && !id) {
    if (method==='GET') return json({preferences:await one('SELECT theme,accent,layout,density FROM os5_preferences WHERE user_id=?',user.id)});
    if (method==='PUT') {
      const {theme,accent,layout,density}=body;
      options(theme,['light','dark']);options(accent,['blue','mint','violet','graphite']);
      options(layout,['left','top','right','bottom']);options(density,['comfortable','compact']);
      await mutate(command(`INSERT INTO os5_preferences VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE
        SET theme=excluded.theme,accent=excluded.accent,layout=excluded.layout,density=excluded.density`,user.id,theme,accent,layout,density));
      return json({preferences:{theme,accent,layout,density}});
    }
  }
  if(section==='projects'&&!id&&method==='POST'){
    staff();
    if(typeof body.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(body.requestId))fail('Обновите форму');
    const key='direct-'+body.requestId, title=required(body.title,'Название'),client=required(body.clientId,'Клиент'),
      employee=required(body.ownerId,'Ответственный'),due=body.due?date(body.due):null;
    if(!await one("SELECT 1 FROM users WHERE id=? AND role IN ('admin','manager')",employee)||
       !await one("SELECT 1 FROM os5_clients WHERE id=? AND archived_at IS NULL",client))fail('Проверьте клиента и ответственного');
    await mutate(command('INSERT INTO os5_projects VALUES(?,NULL,?,NULL,?,?,?,?) ON CONFLICT(id) DO NOTHING',key,client,employee,user.id,title,os5Stamp()),
      command('UPDATE os5_tasks SET due_on=? WHERE id=? AND changes()=1',due,key+'-kickoff'),
      command("INSERT INTO os5_task_details SELECT ?,?,'normal' WHERE changes()=1",key+'-kickoff',employee));
    if(!await one('SELECT 1 FROM os5_projects WHERE id=? AND created_by=? AND client_id=? AND owner_id=? AND title=?',key,user.id,client,employee,title))fail('Запрос уже обработан',409);
    return json({id:key},201);
  }
  if (section==='projects' && !id && method==='GET') return json({projects:await all(`SELECT p.id,p.title,p.created,p.deal_id,p.owner_id,p.client_id,c.name client_name,
    board.status AS board_status,COALESCE(board.version,0) AS board_version,
    (SELECT COUNT(*) FROM os5_milestones m WHERE m.project_id=p.id AND m.approved_at IS NOT NULL) AS completed_count
    FROM os5_projects p JOIN os5_clients c ON c.id=p.client_id LEFT JOIN os5_project_board board ON board.project_id=p.id
    WHERE ?=1 OR (?=1 AND p.owner_id=?) OR EXISTS
    (SELECT 1 FROM os5_memberships m WHERE m.project_id=p.id AND m.user_id=?) ORDER BY p.created DESC`,Number(owner),Number(manager),user.id,user.id)});
  if (section==='projects' && id) {
    const project=await getProject(id);
    if(method==='POST'&&action==='stage') {
      if(!owner&&!manager)fail('Требуются права сотрудника',403);
      const status=options(body.stageId,['active','waiting','paused','done']);
      const current=await one('SELECT status,version FROM os5_project_board WHERE project_id=?',id);
      const version=current?.version??0;
      if(body.version!==version)fail('Статус проекта изменился. Обновите доску',409);
      if(status==='done'&&(await one('SELECT COUNT(*) AS n FROM os5_milestones WHERE project_id=? AND approved_at IS NOT NULL',id)).n!==6)
        fail('Для завершения проекта нужны согласования всех этапов',409);
      const changed=await mutate(command(`INSERT INTO os5_project_board(project_id,status,version)
        SELECT id,?,1 FROM os5_projects WHERE id=? AND (?=1 OR owner_id=?)
        ON CONFLICT(project_id) DO UPDATE SET status=excluded.status,version=os5_project_board.version+1
        WHERE os5_project_board.version=?`,status,id,Number(owner),user.id,version),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'project',?,'board-stage',?,? WHERE changes()=1`,user.id,id,JSON.stringify({from:current?.status||null,to:status}),os5Stamp()));
      if(!(changed[0].meta?.changes??changed[0].changes))fail('Статус проекта изменился. Обновите доску',409);
      return json({ok:true});
    }
    if (method==='GET' && !action) return json({project,
      milestones:await all('SELECT position,title,ready_at,approved_at FROM os5_milestones WHERE project_id=? ORDER BY position',id),
      infrastructure:await all('SELECT id,kind,title,provider,renewed_until,payer,(SELECT location FROM os5_host_location WHERE item_id=os5_infrastructure.id) location FROM os5_infrastructure WHERE project_id=? ORDER BY renewed_until',id),
      support:await all('SELECT id,kind,subject,body,created,resolved_at FROM os5_support WHERE project_id=? ORDER BY created DESC',id),
      documents:manager?[]:await all(`SELECT i.id,i.number,i.issued_at,i.total,
        EXISTS(SELECT 1 FROM os5_signatures s WHERE s.invoice_id=i.id AND s.source_hash=i.pdf_hash AND s.reviewed_at IS NOT NULL) AS signed_verified
        FROM os5_invoices i JOIN os5_projects p ON p.invoice_id=i.id
        LEFT JOIN os5_document_finance f ON f.invoice_id=i.id
        WHERE p.id=? AND i.issued_at IS NOT NULL AND i.revoked_at IS NULL AND f.document_id IS NULL`,id),
    });
    if (method==='POST' && action==='support') {
      const key=os5Id(), kind=options(body.kind,['question','defect','change']);
      const subject=required(body.subject,'Тема'), message=required(body.body,'Описание',6000);
      await mutate(command('INSERT INTO os5_support(id,project_id,author_id,kind,subject,body,created) VALUES (?,?,?,?,?,?,?)',key,id,user.id,kind,subject,message,os5Stamp()),commandAudit('project',id,'support-created',{ticketId:key,kind}));
      return json({id:key},201);
    }
    if (method==='PUT' && action==='milestones' && /^[1-6]$/.test(sub||'')) {
      staff();
      await mutate(command('UPDATE os5_milestones SET ready_at=? WHERE project_id=? AND position=? AND ready_at IS NULL',os5Stamp(),id,Number(sub)),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'project',?,'milestone-ready',?,? WHERE changes()=1`,user.id,id,JSON.stringify({position:Number(sub)}),os5Stamp()));
      return json({ok:true});
    }
    if (method==='POST' && action==='milestones' && /^[1-6]$/.test(sub||'')) {
      if (owner || manager) fail("Согласование доступно представителю заказчика",403);
      await mutate(command(`UPDATE os5_milestones SET approved_at=? WHERE project_id=? AND position=? AND ready_at IS NOT NULL AND approved_at IS NULL
        AND NOT EXISTS(SELECT 1 FROM os5_milestones WHERE project_id=? AND position<? AND approved_at IS NULL)`,os5Stamp(),id,Number(sub),id,Number(sub)),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'project',?,'milestone-acknowledgement',?,? WHERE changes()=1`,user.id,id,JSON.stringify({position:Number(sub)}),os5Stamp()));
      const row=await one('SELECT approved_at FROM os5_milestones WHERE project_id=? AND position=?',id,Number(sub));
      if (!row?.approved_at) fail('Этап ещё не передан на согласование или не завершены предыдущие этапы',409);
      return json({ok:true});
    }
    if (method==='POST' && action==='memberships') {
      staff();
      const target=required(body.userId,'ID пользователя');
      if (!await one("SELECT 1 FROM users WHERE id=? AND role='client'",target)) os5NotFound();
      const basis=required(body.basis,'Основание подтверждения',1200);
      await mutate(command('INSERT INTO os5_memberships VALUES (?,?,?,?,?) ON CONFLICT(project_id,user_id) DO NOTHING',id,target,user.id,basis,os5Stamp()),
        commandAudit('project',id,'membership-granted',{userId:target,basis}));
      return json({ok:true});
    }
    if (method==='DELETE' && action==='memberships' && sub) {
      staff();
      await mutate(command('DELETE FROM os5_memberships WHERE project_id=? AND user_id=?',id,sub),commandAudit('project',id,'membership-revoked',{userId:sub}));
      return json({ok:true});
    }
    if (method==='POST' && action==='infrastructure') {
      staff();
      const key=os5Id(),kind=options(body.kind,['domain','hosting']),payer=options(body.payer,['client','agency']);
      const title=required(body.title,'Название'), provider=required(body.provider,'Поставщик');
      await mutate(command('INSERT INTO os5_infrastructure VALUES (?,?,?,?,?,?,?,?)',key,id,kind,title,provider,date(body.renewedUntil),payer,os5Stamp()),
        ...(body.location?[command('INSERT INTO os5_host_location VALUES (?,?)',key,options(body.location,['agency','client','external']))]:[]),commandAudit('project',id,'infrastructure-added',{id:key}));
      return json({id:key},201);
    }
  }
  if(section==='orders'&&id&&!sub){
    staff();
    const deal=await get('os5_deals',id);
    if(method==='GET'&&!action)return json({
      frameworks:await all('SELECT id,number,kind,signed_on FROM os5_frameworks WHERE client_id=? ORDER BY created DESC',deal.client_id),
      order:await one('SELECT framework_id,number FROM os5_framework_orders WHERE deal_id=?',id),
      invoice:await one('SELECT i.id,a.number act FROM os5_invoices i LEFT JOIN os5_order_acts a ON a.invoice_id=i.id WHERE i.deal_id=? AND i.issued_at IS NOT NULL AND i.revoked_at IS NULL',id)});
    if(method==='GET'&&['contract','act'].includes(action)){
      const file=await one(action==='contract'?
        'SELECT f.pdf FROM os5_frameworks f JOIN os5_framework_orders o ON o.framework_id=f.id WHERE o.deal_id=?':
        'SELECT a.pdf FROM os5_order_acts a JOIN os5_invoices i ON i.id=a.invoice_id WHERE i.deal_id=? AND i.revoked_at IS NULL',id);
      if(!file)os5NotFound();
      return new Response(Uint8Array.from(atob(file.pdf),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+action+'.pdf"','Cache-Control':'private, no-store'}});
    }
    if(method!=='POST'||deal.archived_at||body.reviewed!==true)fail('Проверьте документы и статус сделки',409);
    const number=required(body.number,'Номер',80),stamp=os5Stamp();
    const changes=[];
    if(action==='link'){
      const key=body.frameworkId||os5Id();
      if(!body.frameworkId){
        const pdf=await verifiedPdf(body.pdf);
        changes.push(command('INSERT INTO os5_frameworks VALUES(?,?,?,?,?,?,?,?,?)',key,deal.client_id,required(body.contractNumber,'Номер договора',80),
          options(body.kind,['B2B','B2C']),date(body.date),pdf.value,pdf.digest,user.id,stamp));
      }
      changes.push(command('INSERT INTO os5_framework_orders VALUES(?,?,?,?,?)',id,key,number,user.id,stamp));
    }else if(action==='act'){
      const invoice=await one('SELECT id FROM os5_invoices WHERE deal_id=? AND id=? AND issued_at IS NOT NULL AND revoked_at IS NULL',id,body.invoiceId);
      if(!invoice)fail('Проверьте счёт',409);
      const pdf=await verifiedPdf(body.pdf);
      changes.push(command('INSERT INTO os5_order_acts VALUES(?,?,?,?,?,?)',invoice.id,number,pdf.value,pdf.digest,user.id,stamp));
    }else os5NotFound();
    await mutate(...changes,commandAudit('deal',id,'order-'+action,{number}));
    return json({ok:true});
  }
  if(section==='renewals'&&!sub){
    if(method==='GET'&&!id)return json({items:await all(`SELECT r.id,r.item_id,r.amount,r.end_on,r.verified_at FROM os5_renewal_bills r
      JOIN os5_infrastructure i ON i.id=r.item_id WHERE ?=1 OR EXISTS(SELECT 1 FROM os5_memberships m WHERE m.project_id=i.project_id AND m.user_id=?)
      ORDER BY r.created DESC`,Number(owner),user.id)});
    if(method==='GET'&&id&&action==='pdf'){
      const r=await one(`SELECT r.pdf FROM os5_renewal_bills r JOIN os5_infrastructure i ON i.id=r.item_id
        WHERE r.id=? AND (?=1 OR EXISTS(SELECT 1 FROM os5_memberships m WHERE m.project_id=i.project_id AND m.user_id=?))`,id,Number(owner),user.id);
      if(!r)os5NotFound();
      return new Response(Uint8Array.from(atob(r.pdf),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="renewal.pdf"','Cache-Control':'private, no-store'}});
    }
    staff();
    if(method==='POST'&&!id){
      const item=await get('os5_infrastructure',body.itemId),end=date(body.end),start=date(body.start);
      const cost=amount(body.amount),pdf=await verifiedPdf(body.pdf);
      if(end<=start)fail('Новая дата должна быть позже оплаченного срока');
      await mutate(command(`INSERT OR IGNORE INTO os5_renewal_bills(id,item_id,start_on,end_on,amount,pdf,digest,author,created)
        SELECT ?,id,?,?,?,?,?,?,? FROM os5_infrastructure WHERE id=? AND renewed_until=?`,os5Id(),start,end,cost,pdf.value,pdf.digest,user.id,os5Stamp(),item.id,start));
      const row=await one('SELECT id FROM os5_renewal_bills WHERE item_id=? AND start_on=? AND end_on=? AND amount=? AND digest=?',item.id,start,end,cost,pdf.digest);
      if(!row)fail('Проверьте срок и ранее выставленные счета',409);
      return json(row,201);
    }
    if(method==='POST'&&id&&action==='verify'&&body.received===true){
      const row=await get('os5_renewal_bills',id);
      if(row.amount!==body.amount)fail('Проверьте сумму поступления',409);
      await mutate(command('UPDATE os5_renewal_bills SET verified_at=?,verified_by=? WHERE id=? AND verified_at IS NULL',os5Stamp(),user.id,id));
      return json({ok:true});
    }
    os5NotFound();
  }
  if(section==='account-support'&&!sub){
    if(!owner&&user.role!=='client')fail('Нет доступа',403);
    if(!id&&method==='GET')return json({items:await all(`SELECT s.*,u.name AS author FROM os5_account_support s
      JOIN users u ON u.id=s.author_id WHERE ?=1 OR s.author_id=? ORDER BY s.created DESC`,Number(owner),user.id)});
    if(!id&&method==='POST'&&!owner){
      const key=os5Id();
      await mutate(command('INSERT INTO os5_account_support(id,author_id,kind,subject,body,created) VALUES(?,?,?,?,?,?)',
        key,user.id,options(body.kind,['question','defect','change']),required(body.subject,'Тема'),required(body.body,'Описание',6000),os5Stamp()),
        commandAudit(section,key,'created'));
      return json({id:key},201);
    }
    if(!id||!await one('SELECT 1 FROM os5_account_support WHERE id=? AND (?=1 OR author_id=?)',id,Number(owner),user.id))os5NotFound();
    if(action==='messages'&&method==='GET')return json({messages:await all(`SELECT m.id,u.name AS author,m.body,m.created
      FROM os5_account_messages m JOIN users u ON u.id=m.sender_id WHERE ticket_id=? ORDER BY m.created,m.id`,id)});
    if(action==='messages'&&method==='POST'){
      const key=os5Id();
      await mutate(command('INSERT INTO os5_account_messages VALUES(?,?,?,?,?)',key,id,user.id,required(body.body,'Ответ',6000),os5Stamp()),
        command('UPDATE os5_account_support SET resolved_at=NULL WHERE id=?',id),commandAudit(section,id,'message-added'));
      return json({id:key},201);
    }
    if(action==='resolve'&&method==='POST'&&owner&&typeof body.resolved==='boolean'){
      await mutate(command('UPDATE os5_account_support SET resolved_at=? WHERE id=?',body.resolved?os5Stamp():null,id),
        commandAudit(section,id,body.resolved?'resolved':'reopened'));
      return json({ok:true});
    }
    fail('Нет доступа',403);
  }
  if (section==='support' && id && action==='messages') {
    const ticket=await get('os5_support',id);
    await getProject(ticket.project_id);
    if (method==='GET') return json({messages:await all(`SELECT m.id,u.name author,m.body,m.created
      FROM os5_support_messages m JOIN users u ON u.id=m.sender_id WHERE m.ticket_id=? ORDER BY m.created,m.id`,id)});
    if (method==='POST') {
      const key=os5Id(),message=required(body.body,'Сообщение',6000);
      await mutate(command('INSERT INTO os5_support_messages VALUES(?,?,?,?,?)',key,id,user.id,message,os5Stamp()),
        commandAudit('support',id,'message-added',{id:key}));
      return json({id:key},201);
    }
  }
  if ((owner||manager) && method==='POST' && section==='support' && id && action==='resolve') {
    const ticket=await get('os5_support',id);
    await getProject(ticket.project_id);
    if (typeof body.resolved!=='boolean') fail('Укажите статус обращения');
    await mutate(command('UPDATE os5_support SET resolved_at=? WHERE id=? AND EXISTS (SELECT 1 FROM os5_projects WHERE id=os5_support.project_id AND (?=1 OR owner_id=?))',
      body.resolved?os5Stamp():null,id,Number(owner),user.id),command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,created)
        SELECT ?,'support',?,?,? WHERE changes()=1`,user.id,id,body.resolved?'resolved':'reopened',os5Stamp()));
    return json({ok:true});
  }
  if (section==='invoices' && id && action==='pdf' && method==='GET') {
    await canReadInvoice(id);
    const row=await one('SELECT number,pdf FROM os5_invoices WHERE id=? AND issued_at IS NOT NULL AND revoked_at IS NULL',id);
    if (!row) os5NotFound();
    return new Response(Uint8Array.from(atob(row.pdf),c=>c.charCodeAt(0)),{headers:{
      'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+row.number+'.pdf"',
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    }});
  }
  if ((owner||manager) && method==='GET' && !id && section==='staff') {
    const items=await all("SELECT id,name,role FROM users WHERE role IN ('admin','manager') ORDER BY name,id");
    return json({items:items.map(person=>({...person,can_own_lead:canOwnLead(person)}))});
  }
  if ((owner||manager) && method==='GET' && !id && section==='requests') {
    return json({items:await all(`SELECT l.id,l.user_id,l.name,l.contact,l.service,l.description,l.status,l.created,
      d.id AS deal_id,COALESCE(d.client_id,lc.client_id) AS client_id,p.name AS partner_name,w.stage,w.responsible_id,u.name AS responsible_name,COALESCE(w.version,0) AS version,
      consent.id IS NOT NULL AS consent_recorded, CASE WHEN json_valid(consent.data) THEN json_extract(consent.data,'$.source') END AS consent_source,
      ${siteLead('l')} AS site_responsible
      FROM leads l LEFT JOIN os5_lead_workflow w ON w.lead_id=l.id LEFT JOIN users u ON u.id=w.responsible_id
      LEFT JOIN os5_deals d ON d.request_id=l.id LEFT JOIN os5_lead_customer lc ON lc.lead_id=l.id LEFT JOIN os5_referrals r ON r.request_id=l.id
      LEFT JOIN os5_partners p ON p.id=r.partner_id LEFT JOIN content consent ON consent.id='consent:'||l.id
      WHERE ?=1 OR w.responsible_id=? ORDER BY l.created DESC`,Number(owner),user.id)});
  }
  if ((owner||manager)&&section==='requests'&&id&&action==='materials') {
    await get('leads',id);
    if(!owner&&!await one('SELECT 1 FROM os5_lead_workflow WHERE lead_id=? AND responsible_id=?',id,user.id))os5NotFound();
    const allowed='(?=1 OR EXISTS(SELECT 1 FROM os5_lead_workflow WHERE lead_id=? AND responsible_id=?))';
    if(method==='GET')return json({
      links:await all('SELECT id,title,url,created FROM os5_lead_links WHERE lead_id=? AND archived_at IS NULL ORDER BY created DESC',id),
      archivedLinks:await all('SELECT id,title,created FROM os5_lead_links WHERE lead_id=? AND archived_at IS NOT NULL ORDER BY created DESC LIMIT 60',id),
      events:await all(`SELECT a.action,a.created,u.name AS author FROM os5_audit a LEFT JOIN users u ON u.id=a.actor_id
        WHERE a.entity='request' AND a.entity_id=? ORDER BY a.seq DESC LIMIT 30`,id),
    });
    if(method==='POST'&&!sub) {
      const title=required(body.title,'Название ссылки',140);
      const raw=required(body.url,'Ссылка',1800);
      let url;
      try {url=new URL(raw);}catch{fail('Укажите полную ссылку HTTPS');}
      if(url.protocol!=='https:'||!url.hostname||url.username||url.password)fail('Используйте ссылку HTTPS без пароля');
      const key=os5Id();
      const result=await mutate(command(`INSERT INTO os5_lead_links(id,lead_id,title,url,created_by,created)
        SELECT ?,?,?,?,?,? WHERE `+allowed+` AND (SELECT COUNT(*) FROM os5_lead_links WHERE lead_id=? AND archived_at IS NULL)<60`,
        key,id,title,url.href,user.id,os5Stamp(),Number(owner),id,user.id,id),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'request',?,?,?,? WHERE changes()=1`,user.id,id,'link-added',JSON.stringify({id:key}),os5Stamp()));
      if(!(result[0].meta?.changes??result[0].changes))fail('Лид недоступен или достигнут лимит ссылок',409);
      return json({id:key},201);
    }
    if(method==='PUT'&&sub) {
      const archived=body.archived!==false;
      const updated=await mutate(command(`UPDATE os5_lead_links SET archived_at=? WHERE id=? AND lead_id=?
        AND (archived_at IS NULL)=? AND `+allowed+
        (archived?'':' AND (SELECT COUNT(*) FROM os5_lead_links WHERE lead_id=? AND archived_at IS NULL)<60'),
        archived?os5Stamp():null,sub,id,Number(archived),Number(owner),id,user.id,...(archived?[]:[id])),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'request',?,?,?,? WHERE changes()=1`,user.id,id,archived?'link-archived':'link-restored',JSON.stringify({id:sub}),os5Stamp()));
      if(!(updated[0].meta?.changes??updated[0].changes))fail('Материал изменился или достигнут лимит ссылок',409);
      return json({ok:true});
    }
  }
  if ((owner||manager) && method==='POST' && section==='requests' && id && ['assign','stage'].includes(action)) {
    const lead=await one(`SELECT l.id,${siteLead('l')} AS site_responsible FROM leads l WHERE l.id=?`,id);
    if(!lead)os5NotFound();
    const state=await one('SELECT * FROM os5_lead_workflow WHERE lead_id=?',id);
    const responsible=state?.responsible_id??null;
    if (!owner&&responsible!==user.id) os5NotFound();
    const assigning=action==='assign';
    if(assigning&&lead.site_responsible) fail('У заявок с сайта ответственный «Сайт» закреплён',409);
    const stage=assigning?(state?.stage||'new'):options(body.stageId,['new','contact','qualified','closed']);
    const target=assigning?required(body.userId,'Ответственный'):responsible;
    if (assigning&&!canOwnLead(await one('SELECT name,role FROM users WHERE id=?',target)))
      fail('Выберите Илью или Ивана из аккаунтов владельцев',400);
    if (!assigning&&await one('SELECT 1 FROM os5_deals WHERE request_id=?',id))
      fail('Лид уже переведён в сделку',409);
    const version=state?.version??0;
    if (body.version!==version) fail('Карточка изменилась. Обновите воронку',409);
    const result=await mutate(command(`INSERT INTO os5_lead_workflow(lead_id,responsible_id,stage,version)
        SELECT ?,?,?,1 WHERE (?=1 OR NOT EXISTS(SELECT 1 FROM os5_deals WHERE request_id=?))
        ON CONFLICT(lead_id) DO UPDATE SET responsible_id=excluded.responsible_id,stage=excluded.stage,version=os5_lead_workflow.version+1
        WHERE os5_lead_workflow.version=?`,id,target,stage,Number(assigning),id,version),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,'request',?,?,?,? WHERE changes()=1`,user.id,id,assigning?'assigned':'stage',
        JSON.stringify(assigning?{from:responsible,to:target}:{from:state?.stage||'new',to:stage}),os5Stamp()));
    if (!(result[0].meta?.changes??result[0].changes)) fail('Карточка изменилась. Обновите воронку',409);
    return json({ok:true});
  }
  if (manager && method==='GET' && !id && section==='infrastructure') {
    return json({items:await all(`SELECT i.*,(SELECT location FROM os5_host_location WHERE item_id=i.id) location FROM os5_infrastructure i JOIN os5_projects p ON p.id=i.project_id
      WHERE p.owner_id=? ORDER BY i.renewed_until,i.id`,user.id)});
  }
  if (manager && method==='GET' && !id && section==='stages') return json({items:await all('SELECT * FROM os5_stages ORDER BY position,id')});
  if (manager && method==='GET' && !id && section==='deals') return json({items:await all(`SELECT d.id,d.title,d.stage_id,d.version,d.owner_id,d.request_id,d.created,
    c.name AS client_name,p.id AS project_id FROM os5_deals d JOIN os5_clients c ON c.id=d.client_id
    LEFT JOIN os5_projects p ON p.deal_id=d.id WHERE d.owner_id=? AND d.archived_at IS NULL ORDER BY d.created DESC`,user.id)});
  if (manager && method==='GET' && !id && section==='support') return json({items:await all(`SELECT s.id,s.project_id,s.kind,s.subject,s.body,s.created,s.resolved_at
    FROM os5_support s JOIN os5_projects p ON p.id=s.project_id WHERE p.owner_id=? ORDER BY s.created DESC`,user.id)});
  if (manager && method==='POST' && section==='deals' && id && action==='stage') {
    const deal=await get('os5_deals',id);
    if (deal.owner_id!==user.id || deal.archived_at) os5NotFound();
    const target=await get('os5_stages',required(body.stageId,'Этап'));
    if (target.id==='won' || deal.stage_id==='won') fail('Успех фиксируется конвертацией в проект',409);
    if (deal.version!==body.version) fail('Сделка уже изменилась',409);
    const result=await mutate(command('UPDATE os5_deals SET stage_id=?,version=version+1 WHERE id=? AND version=? AND owner_id=?',
      target.id,id,deal.version,user.id),command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
      SELECT ?,'deal',?,'stage',?,? WHERE changes()=1`,user.id,id,JSON.stringify({from:deal.stage_id,to:target.id}),os5Stamp()));
    if (!(result[0].meta?.changes ?? result[0].changes)) fail('Сделка уже изменилась',409);
    return json({ok:true});
  }
  if ((owner||manager)&&section==='requests' && !action && (method==='POST'&&!id || method==='PUT'&&id)) {
    if (!id) staff();
    const args=[required(body.name,'Имя',80),required(body.contact,'Контакт',200),
      text(body.service,100)||'Направление не указано',text(body.description,5000)];
    const savedClient=owner&&body.clientId?await get('os5_clients',body.clientId):null;
    if(savedClient?.archived_at)fail('Выберите действующую карточку клиента',409);
    if (id) {
      await get('leads',id);
      const current=await one('SELECT version,responsible_id FROM os5_lead_workflow WHERE lead_id=?',id);
      if(!owner&&current?.responsible_id!==user.id)os5NotFound();
      const version=current?.version??0;
      if((body.version!==undefined||manager)&&body.version!==version)fail('Карточка уже изменилась. Откройте её снова',409);
      const changed=await mutate(command(`INSERT INTO os5_lead_workflow(lead_id,responsible_id,stage,version)
        SELECT ?,NULL,'new',1 WHERE ?=1 OR EXISTS(SELECT 1 FROM os5_lead_workflow WHERE lead_id=? AND responsible_id=?)
        ON CONFLICT(lead_id) DO UPDATE SET version=os5_lead_workflow.version+1 WHERE os5_lead_workflow.version=?`,
        id,Number(owner),id,user.id,version),
        command('UPDATE leads SET name=?,contact=?,service=?,description=? WHERE id=? AND changes()=1',...args,id),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'request',?,?,?,? WHERE changes()=1`,user.id,id,'updated','{}',os5Stamp()),
        ...(savedClient?[command(`INSERT INTO os5_lead_customer(lead_id,client_id)
          SELECT ?,? WHERE changes()=1 AND NOT EXISTS(SELECT 1 FROM os5_deals WHERE request_id=?)
          ON CONFLICT(lead_id) DO UPDATE SET client_id=excluded.client_id`,id,savedClient.id,id)]:[]));
      if(!(changed[0].meta?.changes??changed[0].changes))fail('Карточка уже изменилась. Откройте её снова',409);
      return json({ok:true});
    }
    if (body.consent!==true) fail('Подтвердите согласие клиента на обработку данных');
    const key=os5Id(),created=os5Stamp();
    const consent={recordId:key,purpose:'inquiry',version:'2026-11-16.1',accepted:true,created,source:'staff-recorded',actor:user.id};
    const accountId=body.accountId||null;
    if(accountId&&!await one("SELECT id FROM users WHERE role='client' AND id=?",accountId))fail('Аккаунт не найден');
    await mutate(command('INSERT INTO leads(id,name,contact,service,description,created,user_id) VALUES (?,?,?,?,?,?,?)',key,...args,created,accountId),
      command('INSERT INTO content(id,data) VALUES (?,?)','consent:'+key,JSON.stringify(consent)),
      ...(savedClient?[command('INSERT INTO os5_lead_customer VALUES (?,?)',key,savedClient.id)]:[]),
      ...(canOwnLead(user)?[command("INSERT INTO os5_lead_workflow VALUES (?,?,'new',1)",key,user.id)]:[]),commandAudit('request',key,'created'));
    return json({id:key},201);
  }
  if (!(manager && method==='POST' && section==='deals' && id && action==='assign')) staff();
  if (method==='GET' && !id) {
    const lists={
      clients:'SELECT c.*,n.seq AS display_number FROM os5_clients c LEFT JOIN os5_client_numbers n ON n.record_id=c.id WHERE c.archived_at IS NULL ORDER BY c.created DESC',
      deals:`SELECT d.*,c.name AS client_name,p.id AS project_id FROM os5_deals d JOIN os5_clients c ON c.id=d.client_id
        LEFT JOIN os5_projects p ON p.deal_id=d.id WHERE d.archived_at IS NULL ORDER BY d.created DESC`,
      stages:'SELECT * FROM os5_stages ORDER BY position,id',
      briefs:'SELECT b.*,(SELECT title FROM os5_brief_types WHERE brief_id=b.id) AS template,d.title AS deal_title FROM os5_briefs b JOIN os5_deals d ON d.id=b.deal_id ORDER BY b.created DESC',
      quotes:'SELECT q.*,d.title AS deal_title FROM os5_quotes q JOIN os5_deals d ON d.id=q.deal_id ORDER BY q.created DESC',
      invoices:`SELECT i.id,i.deal_id,i.number,i.total,i.start_min,i.created,i.issued_at,i.pdf_hash,i.revoked_at,
        d.title deal_title,f.document_id,
        CASE WHEN f.document_id IS NULL THEN (SELECT COUNT(*) FROM os5_signatures s WHERE s.invoice_id=i.id AND s.reviewed_at IS NOT NULL)
          ELSE (SELECT COUNT(*) FROM os5_document_signatures s WHERE s.document_id=f.document_id AND s.version=f.version) END AS reviewed,
        COALESCE((SELECT SUM(p.amount) FROM os5_payments p WHERE p.invoice_id=i.id AND p.verified_at IS NOT NULL),0) paid
        FROM os5_invoices i JOIN os5_deals d ON d.id=i.deal_id LEFT JOIN os5_document_finance f ON f.invoice_id=i.id ORDER BY i.created DESC`,
      partners:'SELECT p.*,(SELECT json_extract(data,\'$.until\') FROM content WHERE id=\'partner-rules:\'||p.id) AS rule_until,(SELECT json_extract(data,\'$.service\') FROM content WHERE id=\'partner-rules:\'||p.id) AS rule_service,(SELECT json_extract(data,\'$.benefit\') FROM content WHERE id=\'partner-rules:\'||p.id) AS rule_benefit, (SELECT seq FROM os5_partner_numbers WHERE record_id=p.id) AS display_number,(SELECT COUNT(*) FROM os5_referrals r WHERE r.partner_id=p.id) AS referrals,(SELECT COUNT(*) FROM os5_deals d JOIN os5_referrals rr ON rr.request_id=d.request_id WHERE rr.partner_id=p.id AND (SELECT SUM(m.amount) FROM os5_payments m JOIN os5_invoices i ON i.id=m.invoice_id WHERE i.deal_id=d.id AND m.verified_at IS NOT NULL)>0) AS orders FROM os5_partners p ORDER BY p.created DESC',
      mail:'SELECT * FROM os5_mail_drafts ORDER BY updated_at DESC',
      payments:'SELECT p.*,i.number FROM os5_payments p JOIN os5_invoices i ON i.id=p.invoice_id ORDER BY p.created DESC',
      tasks:"SELECT t.*,a.priority,a.assignee,u.name AS employee FROM os5_tasks t LEFT JOIN os5_task_details a ON t.id=a.task_id LEFT JOIN users u ON u.id=a.assignee ORDER BY t.done_at IS NOT NULL,CASE a.priority WHEN 'high' THEN 0 WHEN 'low' THEN 2 ELSE 1 END,t.due_on IS NULL,t.due_on,t.created DESC",
      support:'SELECT * FROM os5_support ORDER BY created DESC',
      infrastructure:'SELECT *,(SELECT location FROM os5_host_location WHERE item_id=os5_infrastructure.id) location FROM os5_infrastructure ORDER BY renewed_until',
      users:'SELECT id,name,email,role,created,(SELECT seq+9999 FROM os5_account_numbers WHERE user_id=users.id) AS accountNumber,(SELECT COUNT(*) FROM leads WHERE user_id=users.id) AS inquiries,(SELECT COUNT(*) FROM os5_memberships WHERE user_id=users.id) AS memberships FROM users ORDER BY created DESC',
      notifications:"SELECT l.id,l.name,l.service,l.created,r.created AS read_at FROM leads l LEFT JOIN os5_request_reads r ON r.request_id=l.id AND r.user_id=? ORDER BY l.created DESC LIMIT 200",
      archive:`SELECT id,name title,archived_at,'client' AS kind FROM os5_clients WHERE archived_at IS NOT NULL
        UNION ALL SELECT id,title,archived_at,'deal' FROM os5_deals WHERE archived_at IS NOT NULL ORDER BY archived_at DESC`,
      audit:'SELECT seq,actor_id,entity,entity_id,action,detail,created FROM os5_audit ORDER BY seq DESC LIMIT 100',
    };
    if (section==='org') return json({organization:JSON.parse((await one('SELECT data FROM os5_org WHERE id=1'))?.data||'null')});
    if (section==='prices') return json({items:Object.values(prices)});
    if (section==='overview' || section==='analytics') {
      const counts=await one(`SELECT
      (SELECT COUNT(*) FROM leads) AS requests,(SELECT COUNT(*) FROM os5_clients WHERE archived_at IS NULL) AS clients,
      (SELECT COUNT(*) FROM os5_deals WHERE archived_at IS NULL AND stage_id NOT IN ('won','lost')) AS deals,
      (SELECT COUNT(*) FROM os5_projects) AS projects,(SELECT COUNT(*) FROM os5_tasks WHERE done_at IS NULL) AS open_tasks,
      ((SELECT COALESCE(SUM(i.total),0) FROM os5_invoices i WHERE i.issued_at IS NOT NULL AND i.revoked_at IS NULL
        AND NOT EXISTS(SELECT 1 FROM os5_document_finance f WHERE f.invoice_id=i.id))+
       (SELECT COALESCE(SUM(json_extract(v.snapshot,'$.invoice.total')),0) FROM os5_documents d JOIN os5_document_versions v
        ON v.document_id=d.id AND v.version=d.published_version WHERE d.kind IN ('invoice_b2b','invoice_b2c') AND d.retired_at IS NULL)) AS billed,
      (SELECT COALESCE(SUM(amount),0) FROM os5_payments WHERE verified_at IS NOT NULL) AS received`);
      if(section==='overview') return json({counts,attribution:'unconfigured'});
      const [conversion,days,leadStages,dealStages,projectStages,services,partners,origins]=await Promise.all([
        all(`SELECT CASE WHEN date(l.created,'+3 hours') >= date('now','+3 hours','-6 days') THEN 7
            WHEN date(l.created,'+3 hours') >= date('now','+3 hours','-29 days') THEN 30
            WHEN date(l.created,'+3 hours') >= date('now','+3 hours','-89 days') THEN 90 ELSE 999 END AS span,
            COALESCE(w.responsible_id,'') AS staff, u.name AS label, COUNT(DISTINCT l.id) AS leads,
            COUNT(DISTINCT CASE WHEN d.id IS NOT NULL THEN l.id END) AS converted,
            COUNT(DISTINCT CASE WHEN p.id IS NOT NULL THEN l.id END) AS launched
            FROM leads l LEFT JOIN os5_lead_workflow w ON w.lead_id=l.id LEFT JOIN users u ON u.id=w.responsible_id
            LEFT JOIN os5_deals d ON d.request_id=l.id LEFT JOIN os5_projects p ON p.deal_id=d.id GROUP BY 1,2,3`),
        all(`WITH RECURSIVE dates(day) AS (
          SELECT date('now','+3 hours','-29 days') UNION ALL SELECT date(day,'+1 day') FROM dates WHERE day<date('now','+3 hours')
        ), activity(day,leads,deals,projects,received,registrations,sales,refunds) AS (
          SELECT date(created,'+3 hours'),1,0,0,0 ,0,0,0 FROM leads WHERE created>=datetime('now','-31 days')
          UNION ALL SELECT date(created,'+3 hours'),0,1,0,0 ,0,0,0 FROM os5_deals WHERE created>=datetime('now','-31 days')
          UNION ALL SELECT date(created,'+3 hours'),0,0,1,0 ,0,0,0 FROM os5_projects WHERE created>=datetime('now','-31 days')
          UNION ALL SELECT date(created,'+3 hours'),0,0,0,0,1,0,0 FROM users WHERE role='client' AND created>=datetime('now','-31 days')
          UNION ALL SELECT occurred_on,0,0,0,amount,0,CASE WHEN amount>0 THEN 1 ELSE 0 END,CASE WHEN amount<0 THEN -amount ELSE 0 END FROM os5_payments WHERE verified_at IS NOT NULL AND occurred_on>=date('now','-31 days')
        ) SELECT dates.day,COALESCE(SUM(leads),0) leads,COALESCE(SUM(deals),0) deals,
          COALESCE(SUM(projects),0) projects,COALESCE(SUM(received),0) received,COALESCE(SUM(registrations),0) registrations,COALESCE(SUM(sales),0) sales,COALESCE(SUM(refunds),0) refunds FROM dates
          LEFT JOIN activity ON activity.day=dates.day GROUP BY dates.day ORDER BY dates.day`),
        all(`SELECT CASE WHEN d.id IS NOT NULL THEN 'converted' ELSE COALESCE(w.stage,'new') END AS id,COUNT(*) AS value
          FROM leads l LEFT JOIN os5_deals d ON d.request_id=l.id LEFT JOIN os5_lead_workflow w ON w.lead_id=l.id GROUP BY 1`),
        all(`SELECT s.id,s.title AS label,COUNT(d.id) AS value FROM os5_stages s
          LEFT JOIN os5_deals d ON d.stage_id=s.id AND d.archived_at IS NULL GROUP BY s.id ORDER BY s.position,s.id`),
        all(`SELECT COALESCE(b.status,CASE WHEN (SELECT COUNT(*) FROM os5_milestones m WHERE m.project_id=p.id AND m.approved_at IS NOT NULL)=6
          THEN 'done' ELSE 'active' END) AS id, COUNT(*) AS value FROM os5_projects p LEFT JOIN os5_project_board b ON b.project_id=p.id GROUP BY 1`),
        all(`SELECT service AS label,COUNT(*) AS value FROM leads GROUP BY service ORDER BY value DESC,service LIMIT 8`),
        all(`SELECT p.name AS label,COUNT(r.request_id) AS value FROM os5_partners p LEFT JOIN os5_referrals r ON r.partner_id=p.id
          GROUP BY p.id ORDER BY value DESC,p.name LIMIT 8`),
        all(`SELECT CASE WHEN r.request_id IS NOT NULL THEN 'partner' WHEN ${siteLead('l')} THEN 'site' ELSE 'staff' END AS id,
          COUNT(*) AS value FROM leads l LEFT JOIN os5_referrals r ON r.request_id=l.id GROUP BY 1`),
      ]);
      return json({counts,conversion,days,leadStages,dealStages,projectStages,services,partners,origins,attribution:'unconfigured'});
    }
    if (section==="notifications") return json({items:await all(lists.notifications,user.id)});
    if (Object.hasOwn(lists,section)) return json({items:await all(lists[section])});
  }
  if (method==='PUT' && section==='infrastructure' && id) {
    await get('os5_infrastructure',id);
    const until=date(body.renewedUntil);
    await mutate(command('UPDATE os5_infrastructure SET renewed_until=? WHERE id=?',until,id),
      ...(body.location?[command('INSERT OR REPLACE INTO os5_host_location VALUES (?,?)',id,options(body.location,['agency','client','external']))]:[]),commandAudit('infrastructure',id,'renewal-updated',{until}));
    return json({ok:true});
  }
  if (method==='POST' && section==='notifications' && id && action==='read') {
    await get('leads',id);
    await mutate(command('INSERT INTO os5_request_reads VALUES(?,?,?) ON CONFLICT(user_id,request_id) DO NOTHING',user.id,id,os5Stamp()));
    return json({ok:true});
  }
  if(section==='partners' && ((!id&&method==='POST')||(id&&!action&&method==='PUT'))){
    if(user.role!=='admin')fail('Нет доступа',403);
    const rules={until:body.until?date(body.until):'',service:body.service?required(body.service,'Услуга',100):'',benefit:body.benefit?required(body.benefit,'Выгода',200):''};
    const saveRules=k=>command("INSERT INTO content(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",'partner-rules:'+k,JSON.stringify(rules));
    if(id){
      await get('os5_partners',id);
      await mutate(saveRules(id),commandAudit('partner',id,'rules'));
      return json({ok:true});
    }
    const key=os5Id(), name=required(body.name,'Имя партнёра');
    const code=required(body.code,'Код',40).toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(code)) fail('Для кода используйте 3–40 латинских букв, цифр или дефисов');
    await mutate(command('INSERT INTO os5_partners(id,name,code,created) VALUES(?,?,?,?)',key,name,code,os5Stamp()),saveRules(key),commandAudit('partner',key,'created'));
    return json({id:key},201);
  }
  if (method==='POST' && section==='partners' && id && action==='toggle') {
    await get('os5_partners',id);
    if (typeof body.active!=='boolean') fail('Укажите статус партнёра');
    await mutate(command('UPDATE os5_partners SET active=? WHERE id=?',Number(body.active),id),commandAudit('partner',id,'status',{active:body.active}));
    return json({ok:true});
  }
  if (section==='mail' && ((method==='POST' && !id)||(method==='PUT' && id && !action))) {
    const recipient=required(body.recipient,'Получатель');
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(recipient)) fail('Проверьте email получателя');
    const subject=required(body.subject,'Тема'),message=required(body.body,'Сообщение',9000);
    if (id) {
      await get('os5_mail_drafts',id);
      await mutate(command('UPDATE os5_mail_drafts SET recipient=?,subject=?,body=?,updated_at=? WHERE id=?',recipient,subject,message,os5Stamp(),id),
        commandAudit('mail',id,'draft-updated'));
      return json({ok:true});
    }
    const key=os5Id();
    await mutate(command('INSERT INTO os5_mail_drafts(id,author_id,recipient,subject,body,created,updated_at) VALUES(?,?,?,?,?,?,?)',
      key,user.id,recipient,subject,message,os5Stamp(),os5Stamp()),commandAudit('mail',key,'draft-created'));
    return json({id:key},201);
  }
  if (method==='GET' && section==='clients' && id && !action) {
    const client=await get('os5_clients',id);
    return json({client,deals:await all('SELECT id,title,stage_id FROM os5_deals WHERE client_id=? ORDER BY created DESC',id),
      projects:await all('SELECT id,title FROM os5_projects WHERE client_id=? ORDER BY created DESC',id)});
  }
  if (method==='GET' && section==='deals' && id && !action) {
    const deal=await get('os5_deals',id);
    return json({deal,client:await get('os5_clients',deal.client_id),
      request:deal.request_id?await get('leads',deal.request_id):null,
      project:await one('SELECT id,title FROM os5_projects WHERE deal_id=?',id),
      invoices:await all('SELECT id,number,issued_at,revoked_at FROM os5_invoices WHERE deal_id=? ORDER BY created DESC',id),
      activity:await all("SELECT action,created FROM os5_audit WHERE entity='deal' AND entity_id=? ORDER BY seq DESC",id)});
  }
  if (section==='deals' && id && action==='access') {
    const deal=await get('os5_deals',id);
    if (method==='GET') return json({items:await all(`SELECT a.user_id,u.name,u.email
      FROM os5_deal_access a JOIN users u ON u.id=a.user_id WHERE a.deal_id=? ORDER BY u.name,u.id`,id)});
    if (method==='POST') {
      if (deal.archived_at) fail('Сделка находится в архиве',409);
      const target=required(body.userId,'Аккаунт');
      const basis=required(body.basis,'Основание подтверждения',1200);
      if (!await one("SELECT 1 FROM users WHERE id=? AND role='client'",target)) os5NotFound();
      await mutate(command(`INSERT INTO os5_deal_access(deal_id,user_id,granted_by,basis,created)
        SELECT ?,id,?,?,? FROM users WHERE id=? AND role='client' AND EXISTS
        (SELECT 1 FROM os5_deals WHERE id=? AND archived_at IS NULL) ON CONFLICT(deal_id,user_id) DO NOTHING`,
        id,user.id,basis,os5Stamp(),target,id),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'deal',?,'access-granted',?,? WHERE changes()=1`,user.id,id,JSON.stringify({userId:target,basis}),os5Stamp()));
      if (!await one('SELECT 1 FROM os5_deal_access WHERE deal_id=? AND user_id=?',id,target)) fail('Доступ не предоставлен. Обновите карточку.',409);
      return json({ok:true});
    }
    if (method==='DELETE' && sub) {
      await mutate(command('DELETE FROM os5_deal_access WHERE deal_id=? AND user_id=?',id,sub),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'deal',?,'access-revoked',?,? WHERE changes()=1`,user.id,id,JSON.stringify({userId:sub}),os5Stamp()));
      return json({ok:true});
    }
  }
  if (method==='POST' && section==='users' && id && action==='role') {
    const account=await get('users',id);
    const role=options(body.role,['client','manager']);
    if (account.role==='admin') fail('Роль владельца нельзя менять из CRM',403);
    if (role==='manager' && (await one('SELECT 1 FROM os5_memberships WHERE user_id=?',id) ||
      await one('SELECT 1 FROM os5_deal_access WHERE user_id=?',id)))
      fail('Для работы менеджера используйте отдельную учётную запись',409);
    if (role==='client' && (await one('SELECT 1 FROM os5_lead_workflow WHERE responsible_id=?',id) ||
      await one('SELECT 1 FROM os5_deals WHERE owner_id=? AND archived_at IS NULL',id) ||
      await one('SELECT 1 FROM os5_projects WHERE owner_id=?',id))) fail('Сначала переназначьте записи менеджера',409);
    const basis=text(body.basis,1200)||'Роль изменена владельцем через кабинет';
    await mutate(command("UPDATE users SET role=? WHERE id=? AND role<>'admin'",role,id),command('DELETE FROM sessions WHERE user_id=?',id),
      commandAudit('user',id,'role-changed',{role,basis}));
    return json({ok:true});
  }
  if (method==='POST' && section==='deals' && id && action==='assign') {
    const deal=await get('os5_deals',id);
    if (!owner&&deal.owner_id!==user.id) os5NotFound();
    const target=required(body.userId,'Ответственный');
    if (!await one("SELECT 1 FROM users WHERE id=? AND role IN ('admin','manager')",target)) os5NotFound();
    if (deal.stage_id==='won' || deal.archived_at) fail('Передача завершённой сделки не поддерживается',409);
    if (body.version!==undefined&&body.version!==deal.version) fail('Сделка уже изменилась',409);
    const result=await mutate(command("UPDATE os5_deals SET owner_id=?,version=version+1 WHERE id=? AND version=? AND stage_id<>'won' AND archived_at IS NULL",
      target,id,deal.version),command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
      SELECT ?,'deal',?,'assigned',?,? WHERE changes()=1`,user.id,id,JSON.stringify({ownerId:target}),os5Stamp()));
    if (!(result[0].meta?.changes ?? result[0].changes)) fail('Сделка уже изменилась',409);
    return json({ok:true});
  }
  if (section==='clients' && !action && (method==='POST'&&!id || method==='PUT'&&id)) {
    const kind=options(body.kind,['person','entrepreneur','company']),name=required(body.name,'Имя или наименование');
    const email=text(body.email,200).toLowerCase()||null,rawPhone=text(body.phone,60),taxId=text(body.taxId,30)||null;
    const digits=rawPhone.replace(/\D/g,'');
    const phone=digits.length===11 && /^[78]/.test(digits)?'7'+digits.slice(1):digits||null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Проверьте email');
    if (rawPhone && (!phone || phone.length<10 || phone.length>15)) fail('Проверьте телефон');
    if (kind!=='person' && !taxId) fail('Для организации или ИП требуется ИНН');
    if (taxId && !new RegExp(kind==='company'?'^\\d{10}$':'^\\d{12}$').test(taxId)) fail('Проверьте ИНН');
    if (!email && !phone && !taxId) fail('Укажите хотя бы один идентификатор контрагента');
    const details=Object.fromEntries(['address','signatory','authority','registration','kpp'].map(key=>[key,text(body[key],400)]));
    if (id) await get('os5_clients',id);
    const duplicate=await all('SELECT id FROM os5_clients WHERE (email=? OR phone=? OR tax_id=?) AND id<>?',email,phone,taxId,id||'');
    if (duplicate.length===1) return json({id:duplicate[0].id,existing:true},409);
    if (duplicate.length>1) fail('Контакты совпали у нескольких карточек. Проверьте контрагентов вручную',409);
    if (id) {
      await mutate(command('UPDATE os5_clients SET kind=?,name=?,email=?,phone=?,tax_id=?,details=? WHERE id=?',kind,name,email,phone,taxId,JSON.stringify(details),id),
        commandAudit('client',id,'updated'));
      return json({id});
    }
    const key=os5Id();
    await mutate(command('INSERT INTO os5_clients(id,kind,name,email,phone,tax_id,details,created) VALUES (?,?,?,?,?,?,?,?)',key,kind,name,email,phone,taxId,JSON.stringify(details),os5Stamp()),commandAudit('client',key,'created'));
    return json({id:key},201);
  }
  if (method==='POST' && ((section==='deals'&&!id) || (section==='requests'&&id&&action==='convert'))) {
    const requestId=section==='requests'?id:null;
    const source=requestId?await get('leads',requestId):null;
    const previous=source&&await one('SELECT id FROM os5_deals WHERE request_id=?',source.id);
    if (previous) return json({id:previous.id,existing:true});
    const savedClient=source?await one('SELECT client_id FROM os5_lead_customer WHERE lead_id=?',source.id):null;
    const auto=source&&body.auto===true;
    if(auto&&!await one("SELECT 1 FROM os5_lead_workflow WHERE lead_id=? AND stage='qualified'",requestId))
      fail('Сначала квалифицируйте лид',409);
    let clientId=body.clientId||savedClient?.client_id;
    if(auto&&!clientId) {
      const email=source.contact.match(/[^\s·,;<>]+@[^\s·,;<>]+\.[^\s·,;<>]+/)?.[0].toLowerCase()||null;
      const telephone=source.contact.split(/[·,;\n]/).find(value=>/^\+?[\d()\s-]+$/.test(value.trim()));
      const digits=telephone?.replace(/\D/g,'')||'';
      const phone=digits.length===11&&/^[78]/.test(digits)?'7'+digits.slice(1):digits.length>=10&&digits.length<=15?digits:null;
      if(!email&&!phone) return json({needsClient:true},409);
      const where='SELECT id,archived_at FROM os5_clients WHERE email=? OR phone=?';
      let matches=await all(where,email,phone);
      if(!matches.length) {
        const key=os5Id();
        await mutate(command(`INSERT INTO os5_clients(id,kind,name,email,phone,details,created)
          VALUES (?,'person',?,?,?,'{}',?) ON CONFLICT DO NOTHING`,key,source.name,email,phone,os5Stamp()),
          command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
            SELECT ?,'client',?,'created',?,? WHERE changes()=1`,user.id,key,JSON.stringify({leadId:requestId}),os5Stamp()));
        matches=await all(where,email,phone);
      }
      if(matches.length!==1||matches[0].archived_at) return json({needsClient:true},409);
      clientId=matches[0].id;
    }
    const client=await get('os5_clients',required(clientId,'Клиент'));
    if(auto&&client.archived_at) return json({needsClient:true},409);
    if (client.archived_at) fail('Восстановите клиента перед созданием сделки',409);
    const title=required(body.title||(source?.service==='Направление не указано'?source.name:source?.service),'Название сделки'),key=os5Id();
    await mutate(command(`INSERT INTO os5_deals(id,request_id,client_id,owner_id,stage_id,title,created)
        SELECT ?,?,?,COALESCE((SELECT responsible_id FROM os5_lead_workflow WHERE lead_id=?),?),?,?,?
        WHERE (?=0 OR EXISTS(SELECT 1 FROM os5_lead_workflow WHERE lead_id=? AND stage='qualified'))
        ON CONFLICT(request_id) DO NOTHING`,key,requestId,client.id,requestId,user.id,auto?'contact':'new',title,os5Stamp(),Number(Boolean(auto)),requestId),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,created) SELECT ?,'deal',id,'created',?
        FROM os5_deals WHERE id=?`,user.id,os5Stamp(),key));
    const deal=requestId?await one('SELECT id FROM os5_deals WHERE request_id=?',requestId):{id:key};
    if(!deal)fail('Лид изменился. Обновите воронку',409);
    return json({id:deal.id,existing:deal.id!==key},deal.id===key?201:200);
  }
  if (method==='POST' && section==='stages' && !id) {
    const key=os5Id(),title=required(body.title,'Название этапа',70);
    await mutate(command('INSERT INTO os5_stages SELECT ?,?,COALESCE(MAX(position),0)+10,0 FROM os5_stages',key,title),commandAudit('stage',key,'created'));
    return json({id:key},201);
  }
  if (method==='PUT' && section==='stages' && id) {
    await get('os5_stages',id);
    const title=required(body.title,'Название этапа',70);
    await mutate(command('UPDATE os5_stages SET title=? WHERE id=?',title,id),commandAudit('stage',id,'renamed'));
    return json({ok:true});
  }
  if (method==='PUT' && section==='deals' && id && !action) {
    const row=await get('os5_deals',id),title=required(body.title,'Название сделки');
    if (row.archived_at||row.version!==body.version) fail('Сделка уже изменилась или архивирована',409);
    const result=await mutate(command('UPDATE os5_deals SET title=?,version=version+1 WHERE id=? AND version=?',title,id,body.version),
      command('INSERT INTO os5_audit(actor_id,entity,entity_id,action,created) SELECT ?,?,?,?,? WHERE changes()=1',user.id,'deal',id,'updated',os5Stamp()));
    if (!(result[0].meta?.changes??result[0].changes)) fail('Сделка уже изменилась',409);
    return json({ok:true});
  }
  if (method==='DELETE' && section==='stages' && id) {
    const stage=await get('os5_stages',id);
    if (stage.terminal || id==='new' || await one('SELECT 1 FROM os5_deals WHERE stage_id=?',id)) fail('Этап защищён или содержит сделки',409);
    await mutate(command('DELETE FROM os5_stages WHERE id=?',id),commandAudit('stage',id,'deleted'));
    return json({ok:true});
  }
  if (method==='POST' && section==='deals' && id && action==='stage') {
    const deal=await get('os5_deals',id), target=await get('os5_stages',required(body.stageId,'Этап'));
    if (target.id==='won' || deal.stage_id==='won' || deal.archived_at) fail('Успех фиксируется конвертацией в проект',409);
    if (deal.version!==body.version) fail('Сделка уже изменилась. Обновите карточку',409);
    const result=await mutate(command('UPDATE os5_deals SET stage_id=?,version=version+1 WHERE id=? AND version=?',target.id,id,deal.version),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
        SELECT ?,'deal',?,'stage',?,? WHERE changes()=1`,user.id,id,JSON.stringify({from:deal.stage_id,to:target.id}),os5Stamp()));
    if (!(result[0].meta?.changes ?? result[0].changes)) fail('Сделка уже изменилась',409);
    return json({ok:true});
  }
  if (method==='POST' && section==='briefs' && !id) {
    const deal=await get('os5_deals',required(body.dealId,'Сделка'));
    const scope=required(body.scope,'Объём работ',8000),key=os5Id();
    await mutate(command(`INSERT INTO os5_briefs(id,deal_id,revision,scope,author_id,created)
      SELECT ?,?,COALESCE(MAX(revision),0)+1,?,?,? FROM os5_briefs WHERE deal_id=?`,key,deal.id,scope,user.id,os5Stamp(),deal.id),...(body.template?[command('INSERT INTO os5_brief_types(brief_id,title) VALUES(?,?)',key,required(body.template,'Направление',100))]:[]),commandAudit('brief',key,'created'));
    return json({id:key},201);
  }
  if (method==='POST' && section==='briefs' && id && action==='approve') {
    await get('os5_briefs',id);
    const basis=required(body.basis,'Основание согласования',1200);
    await mutate(command('UPDATE os5_briefs SET approved_at=?,approved_by=? WHERE id=? AND approved_at IS NULL',os5Stamp(),user.id,id),
      command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created) SELECT ?,'brief',?,'approved',?,? WHERE changes()=1`,
        user.id,id,JSON.stringify({basis}),os5Stamp()));
    return json({ok:true});
  }
  if (method==='POST' && section==='quotes' && !id) {
    const brief=await get('os5_briefs',required(body.briefId,'Бриф'));
    if (!brief.approved_at) fail('Сначала согласуйте бриф',409);
    if (!Array.isArray(body.lines) || !body.lines.length || body.lines.length>30) fail('Добавьте позиции из прайса');
    const lines=body.lines.map(line=>{
      const price=typeof line?.code==='string' && Object.hasOwn(prices,line.code)?prices[line.code]:null;
      if (!price || price.active===false || price.period!=='once') fail('Выберите разовую позицию из утверждённого прайса');
      const quantity=amount(line.quantity,1000);
      const bps=line.discountBps??0;
      if(!Number.isInteger(bps)||bps<0||bps>=10000)fail('Скидка должна быть от 0 до 99,99%');
      const unitAmount=Math.floor((price.minor*(10000-bps)+5000)/10000);
      if(unitAmount<1)fail('После скидки стоимость должна быть положительной');
      return {code:price.code,name:price.name,scope:price.scope,quantity,unitAmount,...(bps?{discountBps:bps,listMinor:price.minor}:{})};
    });
    if (new Set(lines.map(line=>line.code)).size!==lines.length) fail('Объедините повторяющиеся позиции в одной строке');
    const total=amount(lines.reduce((sum,line)=>sum+line.quantity*line.unitAmount,0)),key=os5Id();
    await mutate(command(`INSERT INTO os5_quotes SELECT ?,?,?,COALESCE(MAX(revision),0)+1,?,?,? FROM os5_quotes WHERE deal_id=?`,
      key,brief.deal_id,brief.id,JSON.stringify(lines),total,os5Stamp(),brief.deal_id),commandAudit('quote',key,'created'));
    return json({id:key,total},201);
  }
  if (section==='org' && method==='PUT' && !id) {
    const fields=['name','taxId','registration','address','signatory','bank','bik','account','correspondent','tax','templateApproval'];
    const organization=Object.fromEntries(fields.map(key=>[key,text(body[key],400)]));
    await mutate(command('INSERT INTO os5_org VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at',
      JSON.stringify(organization),os5Stamp()),commandAudit('organization','1','updated'));
    return json({ok:true});
  }
  if (method==='POST' && section==='invoices' && !id) {
    if(documentRuntime?.catalog)fail('Оформите полноценный договор из карточки сделки',409);
    const quote=await get('os5_quotes',required(body.quoteId,'Смета')),key=os5Id();
    const min=body.startMinor===undefined||body.startMinor===''?quote.total:amount(body.startMinor,quote.total);
    const terms=text(body.terms,2000);
    if (min<quote.total && terms.length<12) fail('Для частичной оплаты зафиксируйте график платежей');
    const number='IC-'+os5Stamp().slice(0,4)+'-'+key;
    await mutate(command('INSERT INTO os5_invoices(id,deal_id,quote_id,number,total,start_min,terms,created) VALUES (?,?,?,?,?,?,?,?)',
      key,quote.deal_id,quote.id,number,quote.total,min,terms,os5Stamp()),commandAudit('invoice',key,'draft-created'));
    return json({id:key,number},201);
  }
  if (section==='invoices' && id && !action && method==='GET') {
    const row=await get('os5_invoices',id);
    const {pdf,...invoice}=row;
    const quote=await get('os5_quotes',invoice.quote_id);
    const deal=await get('os5_deals',invoice.deal_id);
    return json({invoice,quote,client:await get('os5_clients',deal.client_id),
      signatures:await all('SELECT id,source_hash,pdf_hash,created,reviewed_at,review_basis FROM os5_signatures WHERE invoice_id=?',id)});
  }
  if (method==='POST' && section==='invoices' && id && action==='issue') {
    const invoice=await get('os5_invoices',id);
    if (invoice.issued_at || invoice.revoked_at) fail('Счёт-договор уже выпускался или отозван',409);
    const org=JSON.parse((await one('SELECT data FROM os5_org WHERE id=1'))?.data||'{}');
    if (!['name','address','signatory','bank','tax','templateApproval'].every(key=>org[key]) || !/^\d{9}$/.test(org.bik||'') ||
      !/^\d{20}$/.test(org.account||'') || !/^\d{20}$/.test(org.correspondent||'') ||
      !/^\d{10}(?:\d{2})?$/.test(org.taxId||'') || !/^\d{13}(?:\d{2})?$/.test(org.registration||'')) fail('Заполните банк, налоговый статус и реквизиты организации. Укажите согласование шаблона',409);
    const deal=await get('os5_deals',invoice.deal_id),client=await get('os5_clients',deal.client_id);
    const details=JSON.parse(client.details);
    if (!details.address || (client.kind==='entrepreneur'&&!/^\d{15}$/.test(details.registration)) ||
      (client.kind==='company'&&(!/^\d{13}$/.test(details.registration)||!/^\d{9}$/.test(details.kpp)||!details.signatory||!details.authority))) fail('Заполните реквизиты заказчика по его типу',409);
    if (body.reviewed!==true) fail('Подтвердите сверку PDF со сметой, графиком и реквизитами');
    const pdf=await verifiedPdf(body.pdf),quote=await get('os5_quotes',invoice.quote_id),brief=await get('os5_briefs',quote.brief_id);
    const snapshot=JSON.stringify({number:invoice.number,org,client,quote,brief,total:invoice.total,startMinor:invoice.start_min,terms:invoice.terms});
    await mutate(command('UPDATE os5_invoices SET issued_at=?,snapshot=?,pdf=?,pdf_hash=? WHERE id=? AND issued_at IS NULL AND revoked_at IS NULL',
      os5Stamp(),snapshot,pdf.value,pdf.digest,id),commandAudit('invoice',id,'issued',{sha256:pdf.digest}));
    return json({ok:true,sha256:pdf.digest});
  }
  if (method==='POST' && section==='invoices' && id && action==='revoke') {
    await get('os5_invoices',id);
    if(await one('SELECT 1 FROM os5_document_finance WHERE invoice_id=?',id))fail('Это расчёты по полноценному договору',409);
    const basis=required(body.basis,'Основание отзыва',1600);
    await mutate(command('UPDATE os5_invoices SET revoked_at=? WHERE id=? AND revoked_at IS NULL',os5Stamp(),id),commandAudit('invoice',id,'revoked',{basis}));
    return json({ok:true});
  }
  if (method==='POST' && section==='invoices' && id && action==='signed') {
    const invoice=await get('os5_invoices',id);
    if(await one('SELECT 1 FROM os5_document_finance WHERE invoice_id=?',id))fail('Загрузите подпись в карточке полноценного договора',409);
    if (!invoice.issued_at || invoice.revoked_at) fail('Сначала выпустите счёт-договор',409);
    const pdf=await verifiedPdf(body.pdf), key=os5Id();
    if (pdf.digest===invoice.pdf_hash) fail('Загрузите отдельный подписанный экземпляр');
    await mutate(command('INSERT INTO os5_signatures(id,invoice_id,source_hash,pdf,pdf_hash,created) VALUES (?,?,?,?,?,?)',key,id,invoice.pdf_hash,pdf.value,pdf.digest,os5Stamp()),
      commandAudit('invoice',id,'signature-evidence-uploaded',{signatureId:key,sha256:pdf.digest}));
    return json({id:key},201);
  }
  if (method==='GET' && section==='signatures' && id && action==='pdf') {
    const signature=await get('os5_signatures',id);
    return new Response(Uint8Array.from(atob(signature.pdf),c=>c.charCodeAt(0)),{headers:{
      'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="signed-evidence.pdf"',
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    }});
  }
  if (method==='POST' && section==='signatures' && id && action==='review') {
    const signature=await get('os5_signatures',id);
    if (body.bothParties!==true) fail('Подтвердите проверку подписей обеих сторон');
    const basis=required(body.basis,'Основание проверки',1800);
    await mutate(command('UPDATE os5_signatures SET reviewed_at=?,reviewed_by=?,review_basis=? WHERE id=? AND reviewed_at IS NULL',
      os5Stamp(),user.id,basis,id),command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
      SELECT ?,'invoice',?,'signatures-reviewed',?,? WHERE changes()=1`,user.id,signature.invoice_id,JSON.stringify({signatureId:id,basis}),os5Stamp()));
    return json({ok:true});
  }
  if (method==='POST' && section==='payments' && !id) {
    const invoice=await get('os5_invoices',required(body.invoiceId,'Счёт-договор'));
    if (!invoice.issued_at || invoice.revoked_at) fail('Можно сверять только действующий счёт-договор',409);
    const reference=required(body.reference,'Банковский идентификатор').toLowerCase();
    const proof=required(body.proof,'Документ или запись выписки',1800), value=amount(body.amount);
    const refund=body.refundOf?required(body.refundOf,'Платёж для возврата'):null;
    if (refund && !await one('SELECT 1 FROM os5_payments WHERE id=? AND invoice_id=? AND amount>0 AND verified_at IS NOT NULL',refund,invoice.id)) fail('Для возврата выберите подтверждённое поступление по этому счёту');
    const key=os5Id();
    await mutate(command('INSERT INTO os5_payments(id,invoice_id,bank_ref,amount,refund_of,proof,occurred_on,created) VALUES (?,?,?,?,?,?,?,?)',
      key,invoice.id,reference,refund?-value:value,refund,proof,date(body.occurredOn),os5Stamp()),commandAudit('payment',key,'recorded'));
    return json({id:key},201);
  }
  const startProject=async dealId=>{
    const old=await one('SELECT id FROM os5_projects WHERE deal_id=?',dealId);
    if (old) return {id:old.id,existing:true};
    const deal=await get('os5_deals',dealId);
    if(deal.archived_at||deal.stage_id==='lost') return {reason:'Верните сделку в работу перед запуском проекта'};
    const invoice=await one(`SELECT i.id,i.pdf_hash,i.start_min,f.document_id,f.version,f.advance_minor FROM os5_invoices i
      LEFT JOIN os5_document_finance f ON f.invoice_id=i.id WHERE i.deal_id=? AND i.issued_at IS NOT NULL AND i.revoked_at IS NULL`,dealId);
    if (!invoice) return {reason:'Выпустите действующий договор'};
    const signature=invoice.document_id
      ?await one(`SELECT 1 FROM os5_document_signatures s JOIN os5_documents d ON d.id=s.document_id
        WHERE s.document_id=? AND s.version=? AND d.published_version=s.version AND d.retired_at IS NULL`,invoice.document_id,invoice.version)
      :await one('SELECT 1 FROM os5_signatures WHERE invoice_id=? AND source_hash=? AND reviewed_at IS NOT NULL',invoice.id,invoice.pdf_hash);
    if (!signature) return {reason:'Требуется проверка двусторонней подписи'};
    const net=await one('SELECT COALESCE(SUM(amount),0) paid FROM os5_payments WHERE invoice_id=? AND verified_at IS NOT NULL',invoice.id);
    if (net.paid<(invoice.advance_minor??invoice.start_min)) return {reason:'Сумма подтверждённых поступлений пока недостаточна'};
    const key=os5Id();
    await mutate(command(`INSERT INTO os5_projects SELECT ?,d.id,d.client_id,?,d.owner_id,?,d.title,? FROM os5_deals d
      WHERE d.id=? AND NOT EXISTS(SELECT 1 FROM os5_projects WHERE deal_id=?)`,key,invoice.id,user.id,os5Stamp(),deal.id,deal.id));
    const result=await one('SELECT id FROM os5_projects WHERE deal_id=?',dealId);
    return {id:result.id,existing:result.id!==key};
  };
  if (method==='POST' && section==='payments' && id && action==='verify') {
    const payment=await get('os5_payments',id);
    if (!payment.verified_at) {
      const basis=required(body.basis,'Основание сверки',1800);
      await mutate(command('UPDATE os5_payments SET verified_at=?,verified_by=? WHERE id=? AND verified_at IS NULL',os5Stamp(),user.id,id),
        command(`INSERT INTO os5_audit(actor_id,entity,entity_id,action,detail,created)
          SELECT ?,'payment',?,'verified',?,? WHERE changes()=1`,user.id,id,JSON.stringify({basis}),os5Stamp()));
    }
    if(body.startProject===true&&payment.amount>0) {
      const invoice=await get('os5_invoices',payment.invoice_id);
      return json({ok:true,project:await startProject(invoice.deal_id)});
    }
    return json({ok:true,existing:Boolean(payment.verified_at)});
  }
  if (method==='POST' && section==='deals' && id && action==='project') {
    const project=await startProject(id);
    if(project.reason)fail(project.reason,409);
    return json(project,project.existing?200:201);
  }
  if (method==='POST' && section==='tasks' && !id) {
    const deal=await get('os5_deals',required(body.dealId,'Сделка'));
    const key=os5Id(),title=required(body.title,'Задача');
    await mutate(command('INSERT INTO os5_tasks(id,deal_id,title,due_on,created) VALUES (?,?,?,?,?)',key,deal.id,title,body.dueOn?date(body.dueOn):null,os5Stamp()),...await taskDetails(key),commandAudit('deal',deal.id,'task-created',{taskId:key}));
    return json({id:key},201);
  }
  if (method==='POST' && section==='tasks' && id && action==='done') {
    await get('os5_tasks',id);
    const done=body.done!==false;
    await mutate(command('UPDATE os5_tasks SET done_at=? WHERE id=?',done?os5Stamp():null,id),commandAudit('task',id,done?'done':'reopened'));
    return json({ok:true});
  }
  if (method==='PUT' && section==='tasks' && id && !action) {
    await get('os5_tasks',id);
    const title=required(body.title,'Задача');
    await mutate(command('UPDATE os5_tasks SET title=?,due_on=? WHERE id=?',title,body.dueOn?date(body.dueOn):null,id),...await taskDetails(id),commandAudit('task',id,'updated'));
    return json({ok:true});
  }
  if(method==='POST'&&['deals','clients'].includes(section)&&id&&action==='purge'){
    staff();
    if(body.confirm!=='УДАЛИТЬ'||typeof body.archivedAt!=='string')fail('Подтвердите удаление');
    const remove=section==='clients'?'DELETE FROM os5_clients WHERE id=? AND archived_at=? AND NOT EXISTS(SELECT 1 FROM os5_frameworks WHERE client_id=os5_clients.id) AND NOT EXISTS(SELECT 1 FROM os5_deals WHERE client_id=os5_clients.id) AND NOT EXISTS(SELECT 1 FROM os5_projects WHERE client_id=os5_clients.id) AND NOT EXISTS(SELECT 1 FROM os5_documents WHERE client_id=os5_clients.id) AND NOT EXISTS(SELECT 1 FROM os5_mail_drafts WHERE client_id=os5_clients.id) AND NOT EXISTS(SELECT 1 FROM os5_lead_customer WHERE client_id=os5_clients.id)':'DELETE FROM os5_deals WHERE id=? AND archived_at=? AND request_id IS NULL AND NOT EXISTS(SELECT 1 FROM os5_framework_orders WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_projects WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_invoices WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_documents WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_briefs WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_quotes WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_tasks WHERE deal_id=os5_deals.id) AND NOT EXISTS(SELECT 1 FROM os5_deal_access WHERE deal_id=os5_deals.id)';
    const [result]=await mutate(command(remove,id,body.archivedAt),
      command("INSERT INTO os5_audit(actor_id,entity,entity_id,action,created) SELECT ?,?,?,'purged',? WHERE changes()=1",user.id,section,id,os5Stamp()));
    if(!(result.meta?.changes??result.changes))fail('Карточка изменилась или есть связанные записи',409);
    return json({ok:true});
  }
  if (method==='POST' && ['deals','clients'].includes(section) && id && ['archive','restore'].includes(action)) {
    const table=section==='deals'?'os5_deals':'os5_clients';
    await get(table,id);
    if (action==='archive') {
      if(section==='clients'&&await one('SELECT 1 FROM os5_projects WHERE client_id=?',id))fail('Клиент связан с проектом',409);
      const linked=section==='deals'?'SELECT 1 FROM os5_invoices WHERE deal_id=? AND revoked_at IS NULL':
        'SELECT 1 FROM os5_deals WHERE client_id=? AND archived_at IS NULL';
      if (await one(linked,id)) fail('В карточке есть действующие связи',409);
    }
    await mutate(command('UPDATE '+table+' SET archived_at=? WHERE id=?',action==='archive'?os5Stamp():null,id),commandAudit(section,id,action));
    return json({ok:true});
  }
  os5NotFound();
}

export function os5Error(error,json) {
  const reason=String(error?.message||'');
  if(/renewal_conflict|os5_act_receipt|os5_act_lock|os5_order_customer|os5_direct_project_gate/.test(reason))return json({error:'Проверьте привязку клиента, сроки и подтверждённую оплату'},409);
  if (reason.includes('os5_project_gate')) return json({error:'Условия конвертации изменились. Проверьте подписи, оплату и согласованный объём.'},409);
  if (reason.includes('os5_refund_limit')) return json({error:'Возврат превышает подтверждённый остаток платежа'},409);
  if (/constraint|os5_.*immutable/i.test(reason)) return json({error:'Запись конфликтует с уже сохранёнными данными. Обновите страницу.'},409);
  if (reason.includes("os5_invoice_revoke_guard")) return json({error:"Счёт связан с подтверждённой подписью, платёжной записью или проектом"},409);
  if (/os5_(client_has_deals|deal_has_agreement|deal_active_client|invoice_active_deal)/.test(reason)) return json({error:"Операция конфликтует с действующими связями"},409);
  if (error?.status) return json({error:error.message},error.status);
  return json({error:'Операция CRM недоступна'},500);
}
