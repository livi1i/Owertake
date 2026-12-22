export const seoEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const seoPublicOrigin='https://enowave.ru';
export function seoProjectSlug(p){if(p.slug)return p.slug;let n=2166136261;for(const c of p.title){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return 'project-'+(n>>>0).toString(16);}
export async function seoContent(db,defaults){const rows=db?(await db.prepare("SELECT id,data FROM content WHERE id='public' OR id LIKE 'service:%' OR id LIKE 'faq:%' OR id LIKE 'seo:%'").bind().all()).results:[];const content=rows.find(r=>r.id==='public');const publicData=content?JSON.parse(content.data):{contacts:{},projects:[]};const merge=(base,prefix,key)=>{const map=new Map(base.map(x=>[x[key],x]));for(const r of rows.filter(r=>r.id.startsWith(prefix))){const x=JSON.parse(r.data);map.set(x[key],{...map.get(x[key]),...x});}return [...map.values()];};return {websitePriceSummary:defaults.websitePriceSummary,priceGroups:defaults.priceGroups,pricebookTerms:defaults.pricebookTerms,onsitePriceTerms:defaults.onsitePriceTerms,prices:publicData.prices||{},servicePages:defaults.servicePages||{},contacts:publicData.contacts||{},projects:[...(publicData.projects||[]).filter(p=>p.confirmed===true),...defaults.projects],services:merge(defaults.services,'service:','slug').filter(s=>s.status!=='Скрыта'),faq:merge(defaults.faq,'faq:','id').filter(f=>f.published),overrides:Object.fromEntries(rows.filter(r=>r.id.startsWith('seo:')).map(r=>[r.id.slice(4),JSON.parse(r.data)]))};}
function seoAmount(o,prices){
 const raw=prices?.[o.code];
 return typeof raw==='string' && /^[0-9]{1,8}(?:\.[0-9]{1,2})?$/.test(raw) && Number(raw)>0 ? Number(raw) : o.amount;
}
function seoPriceList(data){
 const suffix={once:'',month:' / мес.',year:' / год',km:' / км',hour:' / ч'};
 const e=seoEscape;
 return '<p>'+e(data.pricebookTerms)+'</p>'+(data.priceGroups||[]).map(group=>
  '<section><h2>'+e(group.name)+'</h2>'+group.offers.map(o=>
   '<article><h3>'+e(o.name)+'</h3><strong>'+seoAmount(o,data.prices).toLocaleString('ru-RU')+' ₽'+suffix[o.period]+'</strong><p>'+e(o.scope)+'</p></article>'
  ).join('')+'</section>'
 ).join('')+'<p>'+e(data.onsitePriceTerms)+'</p>';
}
export function seoResolve(path,data,search=''){
 const normalized=/^\/(?:[a-z0-9-]+\/)+$/.test(path)?path.slice(0,-1):path;
 if(normalized!==path)return {status:301,redirect:normalized+search,index:false};
 const query=new URLSearchParams(search);
 const product=query.get('product');
 if(path==='/service'&&data.services.some(service=>service.slug===product)){query.delete('product');return {status:301,redirect:'/service/'+product+(query.size?'?'+query:''),index:false};}
 const aliases={'/home':'/','/services':'/service','/pricing':'/price'};
 if(Object.hasOwn(aliases,path)) return {status:301,redirect:aliases[path]+search,index:false};
const e=seoEscape;const link=(url,label)=>`<a href="${e(url)}">${e(label)}</a>`;const blocks=(items)=>items.map(([h,p])=>`<section><h2>${e(h)}</h2><p>${e(p)}</p></section>`).join('');let offers=[];let title='',description='',body='',status=200,index=true;
 if(path==='/'){title='Создание сайтов в Пскове под ключ, CRM и Telegram-боты — ENOWAVE';description='Закажите разработку сайта, интернет-магазина, CRM или Telegram-бота в Пскове. ENOWAVE — цифровое агентство: прайс, реальные проекты, договор и сопровождение.';body=blocks([['Цифровые решения для бизнеса',description],['Официальное сотрудничество','ИП Игнатенко Илья Анатольевич. ИНН 511007182150. ОГРНИП 325600000016430. Стоимость и сроки согласуются в договоре.']]);}
 else if(path==='/price'){title='Цены на создание сайтов, CRM и Telegram-ботов в Пскове — ENOWAVE';
  description=data.websitePriceSummary||'Полный прайс на сайты, CRM, дизайн, интеграции и поддержку. Состав работ, стоимость и период оплаты.';
  for(const o of data.priceGroups?.find(group=>group.id==='01')?.offers||[]){
    description=description.replaceAll('{'+o.code.slice(4)+'}',seoAmount(o,data.prices).toLocaleString('ru-RU')+' ₽');
  }
  body=blocks([['Как читать прайс','Прайс охватывает разовые работы, абонентские услуги и работы с почасовой оплатой. Итоговый объём и стоимость согласуются перед заказом.']])+seoPriceList(data)+'<ul>'+data.services.map(s=>'<li>'+link('/service/'+s.slug,s.name)+'</li>').join('')+'</ul>';}
 else if(path==='/service'){title='Создание сайтов, CRM и автоматизация бизнеса в Пскове — ENOWAVE';description='Разработка сайтов и интернет-магазинов, создание CRM под процессы компании и внедрение автоматизации. Сравните решения, цены и варианты поддержки.';body=data.services.map(s=>`<section><h2>${link('/service/'+encodeURIComponent(s.slug),s.name)}</h2><p>${e(s.description)}</p><p>${e(s.status)}</p></section>`).join('');}
 else if(/^\/(?:service|services)\/[a-z0-9-]+$/.test(path)){const service=data.services.find(s=>s.slug===path.split('/')[2]);if(!service)status=404;else if(path.startsWith('/services/'))return {status:301,redirect:'/service/'+service.slug+search,index:false};else {const details=data.servicePages?.[service.slug];title=(details?.title||service.name+' в Пскове')+' — ENOWAVE';description=details?.description||service.description;
  offers=(details?.offers||[]).map(o=>{
    const price=seoAmount(o,data.prices);
    return {'@type':'Offer',name:o.name,description:o.scope,price,priceCurrency:'RUB'};
  });
  for(const [i,o] of offers.entries()){
    description=description.replaceAll('{'+details.offers[i].code.slice(4)+'}',o.price.toLocaleString('ru-RU')+' ₽');
  }
  body=blocks([...offers.map(o=>[o.name+' — '+o.price.toLocaleString('ru-RU')+' ₽',o.description]),...(details?.sections||[]),['Для кого',service.audience],['Что входит',service.includes.replaceAll(';',', ')],['Дополнительные возможности',service.options.replaceAll(';',', ')]])+link('/price','Посмотреть цены')+' · '+link('/contacts','Обсудить задачу');
  for(const [slug,label] of Object.entries(details?.examples||{})){
    if(data.projects.some(p=>p.slug===slug&&!p.concept)) body+='<p>'+link('/portfolio/'+slug,label)+'</p>';
  }
 }}
 else if(path==='/about'){title='О компании — цифровое агентство ENOWAVE';description='Разработка и дизайн из Пскова. Два основателя ведут проекты от первой встречи до запуска и поддержки.';body=blocks([['Как мы работаем','Согласовываем бриф, объём, бюджет и сроки в договоре. Проектируем, показываем результат по этапам, тестируем и передаём доступы.']]);}
 else if(path==='/contacts'){title='Контакты цифрового агентства в Пскове — ENOWAVE';description='Связаться с ENOWAVE по телефону +7 (951) 750-67-00, обсудить проект онлайн или согласовать личную встречу в Пскове.';body=blocks([['Телефон','+7 (951) 750-67-00'],...(data.contacts.address?[['Адрес офиса',data.contacts.address]]:[]),...(['email','telegram','telegram2','hours'].filter(k=>data.contacts[k]).map(k=>[({email:'Email',telegram:'Telegram',telegram2:'Telegram',hours:'Часы приёма'})[k],data.contacts[k]])),['Исполнитель','ИП Игнатенко Илья Анатольевич. ИНН 511007182150. ОГРНИП 325600000016430.']]);}
 else if(path==='/faq'){title='Вопросы и ответы — ENOWAVE';description='Ответы на вопросы о стоимости, сроках, договорах, правках, поддержке и передаче исходного кода.';body=blocks(data.faq.map(f=>[f.question,f.answer]));}
 else if(path==='/portfolio'){title='Портфолио веб-разработки и цифровых проектов в Пскове — ENOWAVE';description='Реальные клиентские проекты ENOWAVE. Состав решений, задачи и технологии.';body=data.projects.filter(p=>!p.concept).map(p=>`<section><h2>${link('/portfolio/'+seoProjectSlug(p),p.title)}</h2><p>${e(p.description)}</p><p>${p.concept?'Дизайн-концепция':'Клиентский проект'}</p></section>`).join('');}
 else if(path.startsWith('/portfolio/')){const p=data.projects.find(p=>'/portfolio/'+seoProjectSlug(p)===path);if(p){if(p.concept)index=false;title=p.title+' — ENOWAVE';description=p.description;body=blocks([[p.concept?'Дизайн-концепция':'Клиентский проект',p.description],...(p.task?[['Задача',p.task]]:[]),...(p.result?[['Результат',p.result]]:[]),...(p.technologies?[['Технологии',p.technologies]]:[])]);}else status=404;}
 else if(/^\/cabinet(?:\/[a-z-]+)?$/.test(path)){index=false;title='Рабочая система — ENOWAVE';description='Рабочая система агентства и кабинет заказчика.';body='<p>Для просмотра данных войдите в свой аккаунт.</p>';}
 else if(['/brief','/calculator','/account','/register','/admin','/legal','/privacy','/personal-data-consent','/cookies','/terms','/offer','/service-agreement','/marketing-consent'].includes(path)){index=false;title=({'/brief':'Бриф проекта','/calculator':'Параметры проекта','/account':'Личный кабинет','/register':'Регистрация','/admin':'Кабинет команды','/legal':'Реквизиты и документы','/privacy':'Политика обработки персональных данных','/personal-data-consent':'Согласие на обработку данных','/cookies':'Политика cookie','/terms':'Пользовательское соглашение','/offer':'Условия заказа услуг','/service-agreement':'Договор оказания услуг','/marketing-consent':'Рекламные рассылки'})[path]+' — ENOWAVE';description='ENOWAVE — информация и взаимодействие по проектам.';body='<p>Раздел доступен в интерактивном интерфейсе сайта.</p>';}
 else status=404;
 if(status===404){title='Страница не найдена — ENOWAVE';description='Проверьте адрес или откройте каталог услуг ENOWAVE.';body='<p>Эта страница не существует или больше не опубликована.</p>'+link('/service','Открыть услуги');index=false;}
 const legacyPath=path==='/'?'/home':path==='/service'?'/services':path;
 const override=data.overrides?.[path]??data.overrides?.[legacyPath];if(override&&status===200&&index){title=override.title||title;description=override.description||description;}
 return {title,description,body,status,index,offers,contacts:data.contacts};}
export function seoPaths(data){return ['/', '/service','/price','/about','/contacts','/faq','/portfolio',...data.services.map(s=>'/service/'+s.slug),...data.projects.filter(p=>!p.concept).map(p=>'/portfolio/'+seoProjectSlug(p))];}
export function seoRobots(origin){return origin===seoPublicOrigin?'User-agent: *\nAllow: /\nDisallow: /api/\nAllow: /api/content$\nAllow: /api/services$\nAllow: /api/faq$\nDisallow: /admin\nDisallow: /account\nDisallow: /register\nDisallow: /cabinet\nSitemap: '+origin+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n';}
export function seoSitemap(data,origin){return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+seoPaths(data).map(p=>'<url><loc>'+seoEscape(origin+p)+'</loc></url>').join('')+'</urlset>';}
export function seoSchema(path,page,origin){
 const canonical=origin+path;
 const organization={'@type':'ProfessionalService','@id':origin+'/#organization',name:'ENOWAVE',url:origin+'/',logo:origin+'/assets/enowave-glass-mark.png',telephone:'+7 951 750 67 00',address:{'@type':'PostalAddress',addressLocality:'Псков',addressRegion:'Псковская область',addressCountry:'RU',streetAddress:page.contacts?.address||'улица Белинского, 74, офис 12'},areaServed:[{'@type':'City',name:'Псков'},{'@type':'Country',name:'Россия'}]};
 if(page.contacts?.email)organization.email=page.contacts.email;
 const website={'@type':'WebSite','@id':origin+'/#website',name:'ENOWAVE',url:origin+'/',inLanguage:'ru',publisher:{'@id':organization['@id']}};
 const webPage={'@type':'WebPage','@id':canonical+'#webpage',name:page.title,description:page.description,url:canonical,inLanguage:'ru',isPartOf:{'@id':website['@id']},publisher:{'@id':organization['@id']}};
 const graph=[organization,website,webPage];
 if(/^\/service\/[a-z0-9-]+$/.test(path)){
  const service={'@type':'Service','@id':canonical+'#service',name:page.title.replace(/ — ENOWAVE$/,''),description:page.description,url:canonical,provider:{'@id':organization['@id']},areaServed:organization.areaServed};
  if(page.offers?.length)service.offers=page.offers;
  webPage.mainEntity={'@id':service['@id']};graph.push(service);
 }
 return {'@context':'https://schema.org','@graph':graph};
}
export function seoHtml(template,path,page,origin){const e=seoEscape;const canonical=origin+path;const robots=origin===seoPublicOrigin&&page.index?'index,follow':'noindex,nofollow';const schema=page.status===200&&page.index?seoSchema(path,page,origin):null;const tags=`<title>${e(page.title)}</title><meta name="description" content="${e(page.description)}"><meta name="robots" content="${robots}"><link rel="canonical" href="${e(canonical)}"><meta property="og:title" content="${e(page.title)}"><meta property="og:description" content="${e(page.description)}"><meta property="og:url" content="${e(canonical)}"><meta property="og:image" content="${e(origin+'/assets/enowave-glass-mark.png')}"><meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:site_name" content="ENOWAVE">${schema?'<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>':''}`;const nav=[['/','ENOWAVE'],['/service','Продукты и решения'],['/price','Цены'],['/portfolio','Портфолио'],['/about','О компании'],['/contacts','Контакты'],['/faq','FAQ']].map(([u,l])=>`<a href="${u}">${l}</a>`).join(' · ');return template.replace(/<title>[\s\S]*?<\/title>/i,'').replace(/<meta\s+name="description"[^>]*>/i,'').replace('</head>',tags+'</head>').replace('<div id="root"></div>',`<div id="root"${page.status===404?' data-http-status="404"':''}><main class="seo-fallback"><nav>${nav}</nav><h1>${e(page.title)}</h1><p>${e(page.description)}</p>${page.body}</main></div>`);}
