import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seoContent,seoResolve,seoHtml,seoPaths,seoRobots,seoSitemap,seoPublicOrigin} from '../server/seo.mjs';
import {defaultAgencyServices} from '../src/lib/services.ts';
import {defaultFaq} from '../src/lib/faq.ts';
import {portfolioConcepts} from '../src/lib/portfolio.ts';
import {serviceSearchContent} from '../src/lib/service-search-content.ts';
import {database} from '../scripts/local-db.mjs';
import {api} from './verified-registration-fixture.mjs';
const defaults={services:defaultAgencyServices,faq:defaultFaq,projects:portfolioConcepts};
test('all catalog services have unique search content and public rendering resources remain crawlable',async()=>{
 const data=await seoContent(null,{...defaults,servicePages:serviceSearchContent});
 const titles=new Set();
 for(const service of defaultAgencyServices){
  const content=serviceSearchContent[service.slug];assert.ok(content,service.slug);
  assert.ok(content.sections.length>=2,service.slug);
  const path='/service/'+service.slug;const page=seoResolve(path,data);
  assert.equal(page.status,200);assert.equal(page.index,true);assert.ok(!titles.has(page.title));titles.add(page.title);
  const html=seoHtml('<head></head><div id="root"></div>',path,page,seoPublicOrigin);
  assert.match(html,/"@type":"Service"/);assert.match(html,/"@type":"ProfessionalService"/);
 }
 const robots=seoRobots(seoPublicOrigin);
 for(const endpoint of ['content','services','faq']) assert.ok(robots.includes('Allow: /api/'+endpoint+'$'));
 assert.match(robots,/Disallow: \/api\//);
 for(const project of portfolioConcepts){assert.equal(seoResolve('/portfolio/'+project.slug,data).index,false);assert.ok(!seoPaths(data).includes('/portfolio/'+project.slug));}
});
test('SEO exposes public text and clean routes, omits drafts and returns real missing pages',async()=>{
 const db=database();const put=(id,data)=>db.sqlite.prepare('INSERT INTO content(id,data) VALUES (?,?)').run(id,JSON.stringify(data));
 put('public',{contacts:{address:'Псков, тестовый офис'},projects:[{title:'Private project',description:'private',confirmed:false},{title:'Approved',slug:'approved',description:'Approved text',confirmed:true}]});
 put('service:landing',{slug:'landing',status:'Скрыта',description:'Hidden service text'});put('faq:cost',{id:'cost',published:false,answer:'Hidden answer'});put('attachment:private',{base64:'private-file-data'});
 const data=await seoContent(db,defaults);assert.equal(JSON.stringify(data).includes('private-file-data'),false);assert.equal(seoResolve('/services/landing',data).status,404);assert.equal(seoResolve('/unknown',data).status,404);assert.equal(seoResolve('/services/corporate',data).redirect,'/service/corporate');
 assert.equal(seoResolve('/home',data,'?utm_source=mail').redirect,'/?utm_source=mail');assert.equal(seoResolve('/',data).status,200);
 assert.equal(seoResolve('/service',data,'?product=corporate&utm_source=mail').redirect,'/service/corporate?utm_source=mail');assert.equal(seoResolve('/service/corporate',data).status,200);assert.ok(seoPaths(data).includes('/service/crm'));assert.equal(seoResolve('/service',data).status,200);assert.equal(seoResolve('/portfolio/approved',data).status,200);
 const paths=seoPaths(data);assert.ok(paths.includes('/')&&paths.includes('/service'));assert.equal(paths.includes('/home')||paths.includes('/services'),false);assert.equal(paths.includes('/pricing'),false);assert.equal(paths.some(p=>p.includes('Private')),false);for(const p of ['/account','/admin','/brief','/privacy'])assert.equal(paths.includes(p),false);
 assert.equal(seoResolve('/account',data).index,false);assert.match(seoResolve('/contacts',data).body,/Псков, тестовый офис/);assert.equal(seoResolve('/faq',data).body.includes('Hidden answer'),false);assert.match(seoSitemap(data,seoPublicOrigin),/<urlset/);assert.match(seoRobots('http://127.0.0.1:5178'),/Disallow: \/\n/);db.sqlite.close();
});
test('metadata and structured data are escaped and local preview remains noindex',async()=>{
 const data=await seoContent(null,defaults);data.overrides['/services']={title:'Title </title><script>alert(1)</script>',description:'Quote " & text'};const page=seoResolve('/service',data);const source='<!doctype html><head><title>Old</title><meta name="description" content="Old"></head><div id="root"></div>';
 const html=seoHtml(source,'/service',page,'http://127.0.0.1:5178');assert.ok(!html.includes('<script>alert(1)</script>'));assert.match(html,/&lt;\/title&gt;/);assert.match(html,/noindex,nofollow/);assert.match(html,/application\/ld\+json/);assert.match(html,/Telegram-боты/);assert.match(html,/canonical/);assert.equal((html.match(/<title>/g)||[]).length,1);
 assert.match(seoHtml(source,'/service',page,seoPublicOrigin),/index,follow/);assert.match(seoHtml(source,'/privacy',seoResolve('/privacy',data),seoPublicOrigin),/noindex,nofollow/);
 const unknownProject='/portfolio/does-not-exist';
 assert.match(seoHtml(source,unknownProject,seoResolve(unknownProject,data),seoPublicOrigin),/data-http-status="404"/);
 assert.doesNotMatch(html,/data-http-status/);
});
test('only admins can edit bounded metadata for public routes',async()=>{
 const db=database();const call=(path,body,cookie='',method)=>api(new Request('https://test.local/api/'+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json',cookie},body:body?JSON.stringify(body):undefined}),{DB:db});
 assert.equal((await call('admin/seo')).status,401);await call('register',{name:'Test',email:'seo@example.test',password:'Secure-test-12345',consent:true});const login=await call('login',{email:'seo@example.test',password:'Secure-test-12345'});const cookie=login.headers.get('set-cookie').split(';')[0];assert.equal((await call('admin/seo',undefined,cookie)).status,403);db.sqlite.exec("UPDATE users SET role='admin'");
 const body={path:'/services',title:'Custom title',description:'Custom description'};assert.equal((await call('admin/seo',body,cookie,'PUT')).status,200);const data=await seoContent(db,defaults);assert.equal(seoResolve('/service',data).title,body.title);
 for(const change of [{path:'/admin'},{path:'/services/../../admin'},{title:'a'.repeat(161)},{description:123}])assert.equal((await call('admin/seo',{...body,...change},cookie,'PUT')).status,400);db.sqlite.close();
});
