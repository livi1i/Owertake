import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {api} from './verified-registration-fixture.mjs';
import {database} from '../scripts/local-db.mjs';
import {pricebook} from '../src/lib/public-prices.ts';
import {S as workspaceState,applyData} from '../src/os5/model.js';
import {documentWorkspace} from '../src/os5/document-flow.js';

const prices=pricebook().flatMap(group=>group.offers.map(o=>({...o,groupId:group.id,groupName:group.name}))).map(({amount,...item})=>({...item,minor:Math.round(amount*100)}));
const pdf=mark=>Buffer.from('%PDF-1.4\n% '+mark+'\n%%EOF\n').toString('base64');
const organization={name:'Test seller',taxId:'123456789012',registration:'123456789012345',address:'Test address',
  signatory:'Test signer',bank:'Test bank',bik:'123456789',account:'12345678901234567890',
  correspondent:'12345678901234567890',tax:'Approved test status',templateApproval:'Test review'};
const customer={kind:'person',name:'Test customer',email:'CLIENT@example.test',phone:'+7 (921) 123-45-67',address:'Test address'};

test('client opens a published contract without staff-only payment controls',async ()=>{
  let modal;
  const editor=()=>assert.fail('Client must not see editable fields');
  const flow=documentWorkspace({S:{user:{role:'client'}},ui:{clientPortal:true},os:async()=>({
    document:{id:'contract-id',number:'OT-QA',title:'Договор B2C',kind:'contract_b2c',published_version:1},
    history:[],signed:true,
  }),view:{openModal:(...args)=>{modal=args;},esc:String,selection:editor,field:editor},
  download:(path,label)=>label+' '+path});
  await flow.dispatch('flowDetail','contract-id');
  assert.equal(modal[0],'Договор B2C');
  assert.match(modal[2],/Открыть PDF/);
  assert.match(modal[2],/Скачать PDF/);
  assert.match(modal[2],/Скачать DOCX/);
  assert.match(modal[2],/Подписанный экземпляр/);
});

async function fixture(t, documentRuntime) {
  const db=database(':memory:',{os5:true});
  t.after(()=>db.sqlite.close());
  async function call(route,method='GET',body,cookie='') {
    const res=await api(new Request('https://test.local/api/'+route,{method,headers:{cookie,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),{DB:db,OS5_PRICES:prices,OS5_DOCFLOW:documentRuntime});
    return {status:res.status,cookie:res.headers.get('set-cookie')?.split(';')[0],data:res.headers.get('content-type')?.includes('json')?await res.json():await res.text()};
  }
  async function account(email,role,name='Test account') {
    const password='Test-only-password-123';
    assert.equal((await call('register','POST',{name,email,password,consent:true})).status,200);
    if (role) db.sqlite.prepare('UPDATE users SET role=? WHERE email=?').run(role,email);
    const login=await call('login','POST',{email,password});
    assert.equal(login.status,200);
    const user=(await call('me','GET',undefined,login.cookie)).data.user;
    return {cookie:login.cookie,id:user.id,os:(route,method,body)=>call('os5/'+route,method,body,login.cookie)};
  }
  return {db,call,account};
}

test('full OS5 contracts own the immutable signed version and gate projects according to the payment plan',async t=>{
  const templateHash='a'.repeat(64);
  const fields=['contract_number','contract_date','customer_preamble','total_price','payment_terms','vat_terms'];
  const catalog={
    version:'test',
    templates:{contract_b2c:{fields,sha256:templateHash,regime:'B2C',context:['deal'],repeat_rows:[]}},
    descriptions:{},
    schemes:Object.fromEntries([
      ['prepay_100',[100]],['postpay_100',[100]],['split_50_50',[50,50]],['split_33_33_34',[33,33,34]],
    ].map(([id,percentages])=>[id,{label:id,percentages,events:percentages.map((_,i)=>i===0&&id!=='postpay_100'?'до начала работ':'после приёмки')}]))
  };
  const validDocx=Buffer.from('504b030415000000','hex').toString('base64');
  const runtime={catalog,pdfAvailable:true,render:async()=>({docx:validDocx,pdf:pdf('unsigned generated version')})};
  const {account,db,call}=await fixture(t,runtime);
  const {os}=await account('doc-owner@example.test','admin');
  const clientAccount=await account('doc-client@example.test');
  const unrelated=await account('doc-unrelated@example.test');
  const client=(await os('clients','POST',{kind:'person',name:'QA client',email:'doc-client@example.test',address:'Test address'})).data.id;
  assert.equal((await os('org','PUT',organization)).status,200);
  assert.equal((await os('document-flow/templates/contract_b2c/approve','POST',{hash:templateHash,reviewed:true})).status,200);
  for(const scheme of Object.keys(catalog.schemes)) {
    const deal=(await os('deals','POST',{clientId:client,title:'QA '+scheme})).data.id;
    const brief=(await os('briefs','POST',{dealId:deal,scope:'QA scope'})).data.id;
    assert.equal((await os('briefs/'+brief+'/approve','POST',{basis:'Approved scope in fixture'})).status,200);
    const quote=(await os('quotes','POST',{briefId:brief,lines:[{code:'P26-7',quantity:1}]})).data;
    const input={contextType:'deal',contextId:deal,kind:'contract_b2c',purpose:'consumer',quoteId:quote.id};
    assert.equal((await os('document-flow','POST',{...input,purpose:'business'})).status,400);
    const docCreated=await os('document-flow','POST',input);
    assert.equal(docCreated.status,201,JSON.stringify(docCreated.data));
    const id=docCreated.data.id,path='document-flow/'+id;
    const reused=await os('document-flow','POST',input);
    assert.equal(reused.status,200);
    assert.deepEqual(reused.data,{id,existing:true});
    assert.equal((await clientAccount.os(path)).status,404);
    const rendered=await os(path+'/render','POST',{version:0,hash:templateHash,values:{customer_preamble:'QA customer & < >',vat_terms:organization.tax},
      paymentScheme:scheme,paymentDays:5,intermediateStage:'Design'});
    assert.equal(rendered.status,201,JSON.stringify(rendered.data));
    const view=(await os(path)).data;
    assert.equal(view.payment.lines.reduce((sum,line)=>sum+line.minor,0),quote.total);
    assert.equal((await os(path+'/publish','POST',{reviewed:true,version:1})).status,200);
    assert.equal((await clientAccount.os(path+'/pdf/1')).status,404);
    const grant={userId:clientAccount.id,basis:'Representation verified in fixture'};
    assert.equal((await clientAccount.os('deals/'+deal+'/access','POST',grant)).status,403);
    assert.equal((await os('deals/'+deal+'/access','POST',grant)).status,200);
    assert.equal((await os('deals/'+deal+'/access','POST',grant)).status,200);
    assert.equal((await os('deals/'+deal+'/access')).data.items.length,1);
    assert.equal((await clientAccount.os('document-flow')).data.items.some(row=>row.id===id),true);
    assert.equal((await clientAccount.os(path+'/pdf/1')).status,200);
    assert.equal((await clientAccount.os(path+'/docx/1')).status,200);
    assert.equal((await unrelated.os(path+'/pdf/1')).status,404);
    assert.equal((await os('deals/'+deal+'/access/'+clientAccount.id,'DELETE',{})).status,200);
    assert.equal((await clientAccount.os(path+'/pdf/1')).status,404);
    assert.equal((await os(path+'/render','POST',{version:1,hash:templateHash})).status,409);
    assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
    if(scheme==='postpay_100') {
      const shared=await os(path+'/shares','POST',{days:3});
      assert.equal(shared.status,201);
      const {token,code}=shared.data;
      const guest=(action,extra={})=>call('document-share','POST',{token,code,action,...extra});
      assert.equal((await guest('open',{code:'123456789012'})).status,404);
      assert.equal((await guest('open')).data.canUpload,true);
      assert.equal((await guest('download')).status,200);
      assert.equal((await guest('signed',{pdf:pdf('unsigned generated version')})).status,400);
      assert.equal((await guest('signed',{pdf:pdf('signed original')})).status,201);
      assert.equal((await guest('signed',{pdf:pdf('signed original')})).status,201);
      const {shares,inbox}=(await os(path+'/shares')).data;
      assert.equal(inbox.length,1);
      assert.equal(typeof shares[0].opened_at,'string');
      assert.equal(shares[0].token_hash,undefined);
      assert.equal((await unrelated.os(path+'/inbox/'+inbox[0].id)).status,404);
      assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
      assert.equal((await os(path+'/signed','POST',{version:1,reviewed:true,basis:'Original reviewed',inboxId:inbox[0].id})).status,200);
      assert.equal((await guest('signed',{pdf:pdf('another signed file')})).status,409);
      assert.equal((await os(path+'/shares/'+shares[0].id,'POST',{})).status,200);
      assert.equal((await guest('download')).status,404);
      const expired=(await os(path+'/shares','POST',{days:1})).data;
      db.sqlite.prepare("UPDATE os5_document_shares SET expires_at='2000-01-01' WHERE document_id=?").run(id);
      assert.equal((await guest('open',expired)).status,404);
    } else assert.equal((await os(path+'/signed','POST',{version:1,reviewed:true,basis:'Original reviewed',pdf:pdf('signed original')})).status,200);
    assert.equal((await os(path+'/signed','POST',{version:1,reviewed:true,basis:'Replacement attempt',pdf:pdf('another signed file')})).status,409);
    const finance=db.sqlite.prepare('SELECT invoice_id,advance_minor FROM os5_document_finance WHERE document_id=?').get(id);
    if(scheme==='postpay_100')assert.equal(finance.advance_minor,0);
    else {
      assert.ok(finance.advance_minor>0);
      assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
      const payment=await os('payments','POST',{invoiceId:finance.invoice_id,amount:finance.advance_minor,reference:'bank-'+scheme,
        proof:'Synthetic bank evidence',occurredOn:'2026-11-28'});
      assert.equal(payment.status,201);
      assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
      const verified=await os('payments/'+payment.data.id+'/verify','POST',{basis:'Verified against bank fixture',startProject:scheme==='prepay_100'});
      assert.equal(verified.status,200);
      if(scheme==='prepay_100')assert.ok(verified.data.project?.id);
    }
    const project=await os('deals/'+deal+'/project','POST',{});
    assert.equal(project.status,scheme==='prepay_100'?200:201,JSON.stringify(project.data));
    assert.equal((await os('deals/'+deal+'/project','POST',{})).data.id,project.data.id);
    assert.equal((await os('projects/'+project.data.id+'/memberships','POST',{userId:clientAccount.id,basis:'Account ownership checked in fixture'})).status,200);
    assert.equal((await clientAccount.os(path+'/pdf/1')).status,200);
    assert.equal((await unrelated.os(path+'/pdf/1')).status,404);
    assert.equal((await os(path+'/archive','POST',{basis:'Organize release records'})).status,200);
    assert.equal((await os('document-flow')).data.items.some(row=>row.id===id),false);
    assert.equal((await os('document-flow?archive=1')).data.items.some(row=>row.id===id),true);
    assert.equal((await clientAccount.os('document-flow?archive=1')).status,403);
    assert.equal((await clientAccount.os(path+'/pdf/1')).status,200);
    assert.equal((await os(path,'DELETE',{})).status,409);
    assert.equal((await os(path+'/restore','POST',{})).status,200);
    assert.equal((await os('document-flow')).data.items.some(row=>row.id===id),true);
  }
  const testLead=(await os('requests','POST',{name:'Draft only',contact:'draft@example.test',consent:true})).data.id;
  const {data:{id:draft}}=await os('document-flow','POST',{contextType:'lead',contextId:testLead,kind:'contract_b2c',purpose:'consumer'});
  const draftPath='document-flow/'+draft;
  assert.equal((await os(draftPath,'DELETE',{})).status,409);
  assert.equal((await os(draftPath+'/archive','POST',{basis:'Draft discarded'})).status,200);
  assert.equal((await os(draftPath,'DELETE',{})).status,200);
  assert.equal((await os(draftPath)).status,404);
});

test('OS5 migration is additive, repeatable and preserves public content and original records',()=>{
  const db=database();
  db.sqlite.exec("INSERT INTO content VALUES ('public','{}'); INSERT INTO leads(id,name,contact,service,description,created) VALUES('legacy','Name','Contact','Site','Description','2026-11-25')");
  const migration=['0001_os5.sql','0002_os5_lead_workflow.sql','0003_os5_maintenance.sql','0004_os5_documents.sql','0005_os5_collaboration.sql','0006_os5_project_board.sql','0007_os5_deal_access.sql','0008_os5_document_archive.sql','0009_os5_inbox.sql','0010_os5_team.sql','0012_renewals.sql','0013_framework_orders.sql']
    .map(name=>readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8')).join('\n');
  db.sqlite.exec(migration);
  db.sqlite.exec(migration);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM os5_stages').get().n,8);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM leads WHERE id=?').get('legacy').n,1);
  assert.equal(db.sqlite.prepare("SELECT data FROM content WHERE id='public'").get().data,'{}');
  assert.deepEqual(db.sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
  db.sqlite.close();
});

test('assigned lead edits, attachments, links and timeline stay scoped to the assigned team',async t=>{
  const {account,call,db}=await fixture(t);
  const admin=await account('lead-owner@example.test','admin');
  const manager=await account('lead-agent@example.test','manager');
  const another=await account('lead-other@example.test','manager');
  const client=await account('lead-customer@example.test');
  const initial={name:'Lead customer',contact:'lead-customer@example.test',service:'Landing',description:'Private material example',consent:true};
  const lead=(await call('leads','POST',initial,client.cookie)).data.id;
  assert.equal((await admin.os('requests/'+lead+'/assign','POST',{userId:manager.id,version:0})).status,409);
  db.sqlite.prepare("INSERT INTO os5_lead_workflow VALUES (?,?,'new',1)").run(lead,manager.id);
  const material='requests/'+lead+'/materials';
  assert.equal((await another.os(material)).status,404);
  assert.equal((await client.os(material)).status,403);
  assert.equal((await manager.os('requests/'+lead,'PUT',{...initial,description:'New internal notes',version:1})).status,200);
  assert.equal((await manager.os('requests/'+lead,'PUT',{...initial,version:1})).status,409);
  assert.equal((await manager.os(material,'POST',{title:'Unsafe URL',url:'javascript:alert(1)'})).status,400);
  const link=await manager.os(material,'POST',{title:'References',url:'https://example.com/spec'});
  assert.equal(link.status,201);
  const attachment=await call('leads/'+lead+'/attachments','POST',{filename:'private.pdf',base64:pdf('internal file'),internal:true},manager.cookie);
  assert.equal(attachment.status,201);
  const id=attachment.data.attachment.id;
  assert.equal((await call('attachments/'+id,'GET',undefined,client.cookie)).status,404);
  assert.equal((await call('leads/'+lead+'/attachments','GET',undefined,client.cookie)).data.attachments.length,0);
  assert.equal((await call('attachments/'+id,'GET',undefined,manager.cookie)).status,200);
  const data=(await manager.os(material)).data;
  assert.equal(data.links[0].url,'https://example.com/spec');
  assert.deepEqual(data.events.map(event=>event.action),['link-added','updated']);
  assert.equal((await another.os(material+'/'+link.data.id,'PUT',{})).status,404);
  assert.equal((await manager.os(material+'/'+link.data.id,'PUT',{})).status,200);
  assert.equal((await manager.os(material)).data.links.length,0);
  assert.equal((await manager.os('requests','POST',initial)).status,403);
});

test('OS5 lead stages and handover observe ownership and optimistic versions',async t=>{
  const {account,call,db}=await fixture(t);
  const admin=await account('admin-leads@example.test','admin','Илья');
  const first=await account('first-owner@example.test','admin','Иван');
  const second=await account('second-manager@example.test','manager');
  const visitor=await account('visitor-leads@example.test');
  const lead=(await call('leads','POST',{name:'Visitor',contact:'visitor@example.test',service:'CRM',
    description:'Discuss a new CRM project',consent:true})).data.id;
  const route='requests/'+lead;
  assert.equal((await second.os('requests')).data.items.length,0);
  assert.equal((await visitor.os(route+'/assign','POST',{userId:visitor.id,version:0})).status,403);
  assert.equal((await admin.os(route+'/assign','POST',{userId:first.id,version:0})).status,409);
  assert.equal((await first.os('requests')).data.items[0].site_responsible,1);
  assert.equal((await second.os(route+'/stage','POST',{stageId:'contact',version:0})).status,404);
  assert.equal((await first.os(route+'/stage','POST',{stageId:'contact',version:0})).status,200);
  assert.equal((await admin.os(route+'/stage','POST',{stageId:'qualified',version:0})).status,409);
  assert.equal((await admin.os(route+'/stage','POST',{stageId:'qualified',version:1})).status,200);
  const client=(await admin.os('clients','POST',{...customer,email:'visitor@example.test'})).data.id;
  const {data:{id:deal},status}=await admin.os(route+'/convert','POST',{auto:true});
  assert.equal(status,201);
  const saved=(await first.os('deals')).data.items.find(row=>row.id===deal);
  assert.equal(saved.stage_id,'contact');
  assert.equal(saved.client_id,client);
  assert.equal((await first.os(route+'/convert','POST',{auto:true})).data.id,deal);
  assert.equal((await admin.os(route+'/stage','POST',{stageId:'closed',version:2})).status,409);
  assert.equal(db.sqlite.prepare("SELECT status FROM leads WHERE id=?").get(lead).status,'Заявка получена');
  const manual=(await admin.os('requests','POST',{name:'Manual',contact:'@example_bot',consent:true})).data.id;
  assert.equal((await admin.os('requests')).data.items.find(row=>row.id===manual).responsible_id,admin.id);
  assert.equal((await admin.os('requests/'+manual+'/assign','POST',{userId:second.id,version:1})).status,400);
  assert.equal((await admin.os('requests/'+manual+'/assign','POST',{userId:first.id,version:1})).status,200);
  assert.equal((await first.os('requests/'+manual+'/stage','POST',{stageId:'qualified',version:2})).status,200);
  assert.deepEqual((await first.os('requests/'+manual+'/convert','POST',{auto:true})).data,{needsClient:true});
  const analytics=(await admin.os('analytics')).data;
  assert.equal(analytics.days.length,30);
  assert.equal(analytics.leadStages.find(row=>row.id==='converted').value,1);
  assert.equal(analytics.origins.find(row=>row.id==='site').value,1);
});

test('the same brief follows its linked lead into the deal and reuses customer fields',async t=>{
  const runtime={catalog:{version:'test',schemes:{},descriptions:{},templates:{
    brief:{regime:'both',context:['lead','deal'],sha256:'a'.repeat(64),fields:['customer_display','project_brief'],repeat_rows:[]},
  }}};
  const {account}=await fixture(t,runtime);
  const {os}=await account('intake@example.test','admin');
  const client=(await os('clients','POST',customer)).data.id;
  const lead=(await os('requests','POST',{name:customer.name,contact:customer.email,service:'Website',
    description:'A reusable description from the lead',consent:true,clientId:client})).data.id;
  const brief=(await os('document-flow','POST',{contextType:'lead',contextId:lead,kind:'brief'})).data.id;
  const before=await os('document-flow/'+brief);
  assert.equal(before.data.document.client_id,client);
  assert.equal(before.data.values.project_brief,'A reusable description from the lead');
  const deal=(await os('requests/'+lead+'/convert','POST',{})).data.id;
  assert.ok(deal);
  const after=await os('document-flow/'+brief);
  assert.equal(after.data.document.deal_id,deal);
  const existing=await os('document-flow','POST',{contextType:'deal',contextId:deal,kind:'brief'});
  assert.deepEqual(existing.data,{id:brief,existing:true});
  const list=await os('document-flow?contextType=deal&contextId='+deal);
  assert.deepEqual(list.data.items.map(row=>row.id),[brief]);
});

test('B2B and B2C are available in an unconverted lead and retain their identity when a quote is linked',async t=>{
  const template=regime=>({regime,context:['deal'],sha256:'a'.repeat(64),
    fields:['contract_number','contract_date','customer_display','total_price','payment_terms'],repeat_rows:[]});
  const {account}=await fixture(t,{catalog:{version:'test',schemes:{},descriptions:{},templates:{
    contract_b2b:template('B2B'),contract_b2c:template('B2C'),
  }}});
  const {os}=await account('lead-contracts@example.test','admin');
  const client=(await os('clients','POST',customer)).data.id;
  const lead=(await os('requests','POST',{name:customer.name,contact:customer.email,service:'Website',
    description:'Contract starting from an unconverted lead',consent:true,clientId:client})).data.id;
  const source={contextType:'lead',contextId:lead};
  const prepared=await os('document-flow/prepare','POST',source);
  assert.deepEqual(prepared.data.templates.map(item=>item.kind),['contract_b2b','contract_b2c']);
  const createB2B={...source,kind:'contract_b2b',purpose:'business'};
  const b2b=await os('document-flow','POST',createB2B);
  assert.equal(b2b.status,201);
  assert.deepEqual((await os('document-flow','POST',createB2B)).data,{id:b2b.data.id,existing:true});
  const b2c=await os('document-flow','POST',{...source,kind:'contract_b2c',purpose:'consumer'});
  assert.equal(b2c.status,201);
  assert.notEqual(b2c.data.id,b2b.data.id);
  const docPath='document-flow/'+b2b.data.id;
  const initial=await os(docPath);
  assert.equal(initial.data.contractSetup.leadId,lead);
  assert.equal(initial.data.contractSetup.dealId,null);
  assert.equal((await os(docPath+'/render','POST',{version:0,hash:'a'.repeat(64),values:{}})).status,409);
  const deal=(await os('requests/'+lead+'/convert','POST',{})).data.id;
  const brief=(await os('briefs','POST',{dealId:deal,scope:'Test scope'})).data.id;
  await os('briefs/'+brief+'/approve','POST',{basis:'Test approval scope'});
  const quote=(await os('quotes','POST',{briefId:brief,lines:[{code:'P26-7',quantity:1}]})).data.id;
  assert.equal((await os(docPath+'/quote','PUT',{quoteId:'another-deal-quote'})).status,400);
  assert.equal((await os(docPath+'/quote','PUT',{quoteId:quote})).status,200);
  const linked=await os(docPath);
  assert.equal(linked.data.document.id,b2b.data.id);
  assert.equal(linked.data.document.lead_id,lead);
  assert.equal(linked.data.document.deal_id,deal);
  assert.equal(linked.data.document.quote_id,quote);
  assert.equal(linked.data.contractSetup,null);
});

test('OS5 workspace settings and staff edits are persisted and isolated',async t=>{
  const {db,account}=await fixture(t);
  const owner=await account('owner-edits@example.test','admin');
  const client=await account('client-edits@example.test');
  const os=owner.os;
  const personal={name:'Owner',phone:'+7 921 123 45 67',tz:'Europe/Moscow'};
  assert.equal((await os('profile','PUT',personal)).status,200);
  assert.equal((await os('profile')).data.settings.phone,personal.phone);
  assert.deepEqual((await client.os('profile')).data.settings,{});
  await os('alert-settings','PUT',{key:'email_renewals',enabled:true});
  await os('alert-settings','PUT',{key:'inapp_tasks',enabled:false});
  assert.deepEqual((await os('alert-settings')).data.settings,{email_renewals:true,inapp_tasks:false});
  assert.deepEqual((await client.os('alert-settings')).data.settings,{});
  const request={name:'Client',contact:'client@example.test',service:'Site',description:'Requested a company website'};
  assert.equal((await os('requests','POST',request)).status,400);
  const entry=await os('requests','POST',{...request,consent:true});
  assert.equal(entry.status,201);
  const record=JSON.parse(db.sqlite.prepare('SELECT data FROM content WHERE id=?').get('consent:'+entry.data.id).data);
  assert.equal(record.actor,owner.id);
  assert.equal((await client.os('requests/'+entry.data.id,'PUT',request)).status,403);
  assert.equal((await os('requests/'+entry.data.id,'PUT',{...request,service:'Bot'})).status,200);
  const stage=(await os('stages','POST',{title:'New stage'})).data.id;
  await os('stages/'+stage,'PUT',{title:'Renamed stage'});
  assert.equal((await os('stages')).data.items.find(row=>row.id===stage).title,'Renamed stage');
  assert.equal((await os('stages/'+stage,'DELETE',{})).status,200);
});

test('OS5 links original request, unique customer, approved brief, price snapshot, reviewed contract and confirmed bank payment',async t=>{
  const {db,call,account}=await fixture(t);
  const owner=await account('owner@example.test','admin');
  const clientAccount=await account('client@example.test');
  const other=await account('other@example.test');
  const manager=await account('manager@example.test','manager');
  const os=owner.os;
  const partner=await os('partners','POST',{name:'Partner',code:'partner-test'});
  assert.equal(partner.status,201);
  const rules='partners/'+partner.data.id;
  const inquiry={name:'Test',contact:'client@example.test',service:'Лендинг',description:'Project scope',consent:true,promo:'partner-test'};
  assert.equal((await os(rules,'PUT',{until:'2000-01-01'})).status,200);
  assert.equal((await call('leads','POST',inquiry,clientAccount.cookie)).status,400);
  assert.equal((await os(rules,'PUT',{service:'CRM'})).status,200);
  assert.equal((await call('leads','POST',inquiry,clientAccount.cookie)).status,400);
  assert.equal((await os(rules,'PUT',{service:'Лендинг'})).status,200);
  const req=await call('leads','POST',{name:'Test',contact:'client@example.test',service:'Лендинг',description:'Project scope',consent:true,referral:'partner-test'},clientAccount.cookie);
  assert.equal(req.status,200);
  const list=await os('requests');
  assert.equal(list.data.items.find(item=>item.id===req.data.id).user_id,clientAccount.id);
  assert.equal(list.data.items[0].partner_name,'Partner');
  const client=await os('clients','POST',customer);
  assert.equal(client.status,201);
  const duplicate=await os('clients','POST',{...customer,email:'different@example.test',phone:'8 921 123 45 67'});
  assert.equal(duplicate.status,409);
  assert.equal(duplicate.data.id,client.data.id);
  const newDeal=()=>os('requests/'+req.data.id+'/convert','POST',{clientId:client.data.id});
  const deal=(await newDeal()).data.id;
  assert.equal((await newDeal()).data.id,deal);
  assert.equal((await os('deals/'+deal+'/stage','POST',{stageId:'won',version:1})).status,409);
  assert.equal((await os('stages/new','DELETE',{})).status,409);
  assert.equal((await manager.os('deals')).data.items.length,0);
  assert.equal((await manager.os('org')).status,403);
  assert.equal((await manager.os('deals/'+deal+'/stage','POST',{stageId:'brief',version:1})).status,404);
  assert.equal((await os('deals/'+deal+'/assign','POST',{userId:manager.id})).status,200);
  const assigned=(await manager.os('deals')).data.items[0];
  assert.equal(assigned.id,deal);
  assert.equal((await manager.os('deals/'+deal+'/stage','POST',{stageId:'contract',version:assigned.version})).status,200);
  assert.equal((await os('overview')).data.counts.received,0);
  assert.equal((await os('projects')).data.projects.length,0);
  assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
  const brief=(await os('briefs','POST',{dealId:deal,template:'Лендинг',scope:'A responsive site with one contact form'})).data.id;
  assert.equal((await os('briefs')).data.items.find(b=>b.id===brief).template,'Лендинг');
  const lines=[{code:'P26-7',quantity:2,unitAmount:1}];
  assert.equal((await os('quotes','POST',{briefId:brief,lines})).status,409);
  assert.equal((await os('briefs/'+brief+'/approve','POST',{basis:'Client approval recorded'})).status,200);
  const quote=await os('quotes','POST',{briefId:brief,lines});
  assert.equal(quote.data.total,1380000);
  assert.equal((await os('invoices','POST',{quoteId:quote.data.id,startMinor:5000})).status,400);
  const invoice=(await os('invoices','POST',{quoteId:quote.data.id,startMinor:690000,terms:'Agreed first and final instalments'})).data.id;
  const issue=()=>os('invoices/'+invoice+'/issue','POST',{pdf:pdf('original'),reviewed:true});
  assert.equal((await issue()).status,409);
  assert.equal((await other.os('org','PUT',organization)).status,403);
  assert.equal((await os('org','PUT',organization)).status,200);
  assert.equal((await issue()).status,200);
  assert.equal((await issue()).status,409);
  assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
  assert.equal((await os('invoices/'+invoice+'/signed','POST',{pdf:pdf('original')})).status,400);
  const signature=await os('invoices/'+invoice+'/signed','POST',{pdf:pdf('signed')});
  assert.equal(signature.status,201);
  assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
  const review='signatures/'+signature.data.id+'/review';
  assert.equal((await os(review,'POST',{bothParties:false,basis:'only one signature'})).status,400);
  assert.equal((await os(review,'POST',{bothParties:true,basis:'Test review of both parties'})).status,200);
  const paymentBody={invoiceId:invoice,amount:690000,reference:'bank-unit-1',proof:'Example statement row',occurredOn:'2026-11-25'};
  assert.equal((await other.os('payments','POST',paymentBody)).status,403);
  const payment=await os('payments','POST',paymentBody);
  assert.equal(payment.status,201);
  assert.equal((await os('payments','POST',paymentBody)).status,409);
  assert.equal((await os('deals/'+deal+'/project','POST',{})).status,409);
  assert.equal((await os('payments/'+payment.data.id+'/verify','POST',{basis:'Checked against test bank record'})).status,200);
  const [created,repeat]=await Promise.all([os('deals/'+deal+'/project','POST',{}),os('deals/'+deal+'/project','POST',{})]);
  assert.equal(created.data.id,repeat.data.id);
  const id=created.data.id;
  assert.ok(id);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM os5_projects').get().n,1);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM os5_milestones').get().n,6);
  assert.equal(db.sqlite.prepare('SELECT count(*) AS n FROM os5_tasks').get().n,1);
  const stored=db.sqlite.prepare('SELECT deal_id,client_id,invoice_id FROM os5_projects WHERE id=?').get(id);
  assert.deepEqual({...stored},{deal_id:deal,client_id:client.data.id,invoice_id:invoice});
  assert.equal((await clientAccount.os('projects/'+id)).status,404);
  await os('projects/'+id+'/memberships','POST',{userId:clientAccount.id,basis:'Verified representation outside test account'});
  const mine=await clientAccount.os('projects/'+id);
  assert.equal(mine.status,200);
  assert.equal((await clientAccount.os('invoices/'+invoice+'/pdf')).status,200);
  assert.equal((await other.os('projects/'+id)).status,404);
  assert.equal((await other.os('invoices/'+invoice+'/pdf')).status,404);
  assert.equal((await clientAccount.os('projects/'+id+'/milestones/3','POST',{})).status,409);
  assert.equal((await manager.os('projects/'+id)).status,200);
  assert.equal((await clientAccount.os('projects/'+id+'/stage','POST',{stageId:'waiting',version:0})).status,403);
  assert.equal((await manager.os('projects/'+id+'/stage','POST',{stageId:'done',version:0})).status,409);
  assert.equal((await manager.os('projects/'+id+'/stage','POST',{stageId:'waiting',version:0})).status,200);
  assert.equal((await manager.os('projects/'+id+'/stage','POST',{stageId:'active',version:0})).status,409);
  const projectOnBoard=(await manager.os('projects')).data.projects[0];
  assert.equal(projectOnBoard.board_status,'waiting');
  assert.equal(projectOnBoard.completed_count,0);
  const plan=(await os('maintenance','POST',{projectId:id,title:'Website care',monthlyMinutes:120})).data.id;
  assert.ok(plan);
  assert.equal((await manager.os('maintenance','POST',{projectId:id,title:'Unapproved plan',monthlyMinutes:120})).status,403);
  assert.equal((await other.os('maintenance')).data.items.length,0);
  assert.equal((await clientAccount.os('maintenance/'+plan)).status,403);
  const workedOn=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'});
  const work={workedOn,minutes:75,note:'Updated dependencies and checked forms'};
  assert.equal((await manager.os('maintenance/'+plan+'/work','POST',work)).status,201);
  assert.equal((await manager.os('maintenance/'+plan+'/work','POST',{...work,minutes:1.5})).status,400);
  assert.equal((await clientAccount.os('maintenance')).data.items[0].used_minutes,75);
  assert.equal((await os('maintenance/'+plan)).data.work[0].note,work.note);
  assert.equal((await os('maintenance/'+plan,'PUT',{active:false})).status,200);
  assert.equal((await manager.os('maintenance/'+plan+'/work','POST',work)).status,409);
  assert.equal((await manager.os('invoices/'+invoice+'/pdf')).status,404);
  assert.equal((await clientAccount.os('projects/'+id+'/milestones/1','POST',{})).status,409);
  assert.equal((await os('projects/'+id+'/milestones/1','PUT',{})).status,200);
  assert.equal((await manager.os('projects/'+id+'/milestones/1','POST',{})).status,403);
  assert.equal((await clientAccount.os('projects/'+id+'/milestones/1','POST',{})).status,200);
  assert.equal((await clientAccount.os('projects')).data.projects[0].completed_count,1);
  const ticket=await clientAccount.os('projects/'+id+'/support','POST',{kind:'defect',subject:'Broken button',body:'Details for the agency'});
  assert.equal(ticket.status,201);
  const projectView=await clientAccount.os('projects/'+id);
  assert.equal(projectView.status,200);
  workspaceState.user={role:'client'};
  applyData({projectDetails:[projectView.data],selectedProject:id});
  assert.equal(workspaceState.support.find(row=>row.id===ticket.data.id)?.projectId,id);
  assert.equal((await other.os('projects/'+id+'/support','POST',{kind:'defect',subject:'Foreign project',body:'Must not be saved'})).status,404);
  assert.equal((await other.os('support/'+ticket.data.id+'/messages')).status,404);
  assert.equal((await manager.os('support/'+ticket.data.id+'/messages','POST',{body:'Checking the defect'})).status,201);
  assert.equal((await clientAccount.os('support/'+ticket.data.id+'/resolve','POST',{resolved:true})).status,403);
  assert.equal((await manager.os('support/'+ticket.data.id+'/resolve','POST',{resolved:true})).status,200);
  assert.ok((await clientAccount.os('projects/'+id)).data.support[0].resolved_at);
  assert.equal((await manager.os('support/'+ticket.data.id+'/resolve','POST',{resolved:false})).status,200);
  assert.equal((await clientAccount.os('support/'+ticket.data.id+'/messages')).data.messages[0].body,'Checking the defect');
  assert.equal((await os('overview')).data.counts.received,690000);
  const consultation=await clientAccount.os('projects/'+id+'/support','POST',{kind:'question',subject:'Consultation',body:'How do I update the site?'});
  assert.equal(consultation.status,201);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM os5_payments').get().n,1);
  const refund=(amount,reference)=>os('payments','POST',{...paymentBody,amount,reference,refundOf:payment.data.id});
  const partRefund=await refund(135000,'bank-refund-1');
  assert.equal(partRefund.status,201);
  const verifyRefund=id=>os('payments/'+id+'/verify','POST',{basis:'Checked against test bank refund'});
  assert.equal((await verifyRefund(partRefund.data.id)).status,200);
  assert.equal((await os('overview')).data.counts.received,555000);
  assert.equal((await os('partners')).data.items[0].orders,1);
  const report=(await os('analytics')).data;
  assert.equal(report.days.reduce((n,d)=>n+d.registrations,0),2);
  const excessiveRefund=await refund(600000,'bank-refund-2');
  assert.equal(excessiveRefund.status,201);
  assert.equal((await verifyRefund(excessiveRefund.data.id)).status,409);
  assert.equal((await os('clients/'+client.data.id+'/archive','POST',{})).status,409);
  const audit=(await os('audit')).data.items;
  assert.equal(audit.filter(event=>event.action==='converted').length,1);
  assert.equal(audit.filter(event=>event.action==='verified').length,2);
});

test('Office: private notices, all recipients, read state, support access and linked leads', async t=>{
  const {account,db}=await fixture(t);
  const a=await account('owner@example.test','admin'),b=await account('bob@example.test'),c=await account('eve@example.test');
  const post={title:'Домен',message:'Проверьте дату',target:b.id};
  assert.equal((await c.os('notices','POST',post)).status,403);
  assert.equal((await c.os('account-view/'+b.id)).status,403);
  assert.equal((await c.os('mailbox/site')).status,403);
  assert.equal((await a.os('notices','POST',{...post,target:'all'})).status,400);
  const notice=await a.os('notices','POST',post);
  assert.equal(notice.status,201);
  assert.equal((await c.os('notices')).data.items.length,0);
  assert.equal((await b.os('notices')).data.items.length,1);
  await b.os('notices/'+notice.data.id+'/read','POST',{});
  assert.ok((await b.os('notices')).data.items[0].seen);
  assert.equal((await a.os('notices','POST',{...post,target:'all',confirm:true})).status,201);
  assert.equal((await c.os('notices')).data.items.length,1);
  const lead={name:'Bob',contact:'bob@example.test',accountId:b.id,consent:true,service:'CRM'};
  assert.equal((await a.os('requests','POST',lead)).status,201);
  assert.equal((await a.os('account-view/'+b.id)).data.leads.length,1);
  assert.equal((await a.os('account-view/'+c.id)).data.leads.length,0);
  assert.equal((await a.os('users')).data.items.find(x=>x.id===b.id).inquiries,1);
  assert.equal(db.sqlite.prepare("SELECT COUNT(*) n FROM os5_audit WHERE action='support-view'").get().n,2);
});
test('Office: cash forecast, refunds, empty period', async()=>{
  const {projection,sums,chart}=await import('../src/os5/outlook.js');
  assert.equal(sums([{received:15000},{received:-5000}]).received,10000);
  assert.deepEqual(projection(10000,20,5000,25),{receipts:12000,result:4000});
  assert.equal(projection(-2000,0,500,10).result,-2500);
  assert.doesNotMatch(chart([{day:'2026-12-12',received:0}]),/NaN|Infinity/);
});

test('CRM price updates survive reload, reflect on public catalog and reject stale writes',async t=>{
  const {db,account,call}=await fixture(t);
  const admin=await account('owner@example.test','admin'),customer=await account('buyer@example.test');
  db.sqlite.prepare("INSERT OR REPLACE INTO content VALUES('public',?)").run(JSON.stringify({projects:[],prices:{},contacts:{}}));
  const path='prices/P26-7',offer={name:'Updated service',scope:'New scope',groupId:'01',period:'month',active:true};
  const data={amount:99900,previous:690000,revision:0,offer};
  assert.equal((await customer.os(path,'PUT',data)).status,403);
  assert.equal((await admin.os(path,'PUT',data)).status,200);
  assert.equal((await admin.os(path,'PUT',data)).status,409);
  const items=async()=>pricebook((await call('content')).data.prices).flatMap(g=>g.offers);
  const updated=(await items()).find(o=>o.code==='P26-7');
  assert.equal(updated.amount,999);
  assert.equal(updated.scope,offer.scope);
  assert.equal(updated.period,'month');
  assert.equal((await admin.os(path,'PUT',{...data,previous:99900,revision:1,offer:{...offer,active:false}})).status,200);
  assert.equal((await items()).some(o=>o.code==='P26-7'),false);
});
