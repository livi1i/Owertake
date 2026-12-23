import React,{useEffect,useRef,useState} from 'react';
import {ArrowRight,Calculator,ChevronDown,Globe,LayoutGrid,PanelsTopLeft,ShoppingBag} from 'lucide-react';
import {defaultAgencyServices,filterServices,mergeServices,serviceCategories,serviceCategoryUrl,servicesRequest,type AgencyService} from '../lib/services';
import {websitePriceSummary,withOfferPrices,priceOverride,offerAt,offerPrice,offersFor,type PriceOverrides,type PublicOffer} from '../lib/public-prices';
import {serviceSearchContent} from '../lib/service-search-content';
import {onsitePriceTerms} from '../lib/pricebook-data';
import {directions} from './studio-directions';
import {catalogArt,catalogOfferArt} from './catalog-artwork';
import {CatalogPager} from './catalog-pager';
import {ProjectContact,type LeadPrefill} from './lead-section';
import {BusinessGoals,ProductScenario,SolutionBuilder,SupportGrowth,selectOffer,type Selection} from './solution-flow';
import './home-layout.css';
import {ProductPricing} from './pricing-page';
import './products-reference.css';
import {Pricebook} from './pricebook';
import {HeroDiscussLink} from './interior-stage';
import {PointerArtwork} from './pointer-artwork';
import {ProductDialog,type ProductDetails} from './product-dialog';
import './service-catalog.css';
import './products-showcase.css';
import './solution-flow.css';
import './products-filaments.css';
import heroGlass from '../assets/products/catalog-glass-clear.webp';
const previewArtwork=import.meta.glob<string>('../assets/products/price-preview-*.webp',{eager:true,query:'?url',import:'default'});

const featuredProducts=['landing','telegram','crm-setup','ai-assistants','ui-ux','web-apps'];
const catalogLabels:Partial<Record<string,string>>={
  landing:'Лендинги',corporate:'Корпоративные сайты',ecommerce:'Интернет-магазины',
  automation:'Автоматизация',integrations:'Интеграции',support:'Техническое обслуживание',
  'crm-setup':'Внедрение CRM',crm:'Разработка CRM',
};
const websiteIcons:Partial<Record<string,typeof Globe>>={landing:PanelsTopLeft,corporate:Globe,ecommerce:ShoppingBag};
const productFromLocation=(path:string)=>new URLSearchParams(location.search).get('product') || path.split('/')[2] || '';
const EmbeddedCalculator=React.lazy(()=>import('./project-calculator').then(module=>({default:module.ProjectCalculator})));

export function ServiceCatalog({path,prices,contacts,effectsPaused=false}:{
  path:string;prices:PriceOverrides;contacts:Record<string,string>;effectsPaused?:boolean;
}) {
  return path==='/price' ? <FullPrice prices={prices} contacts={contacts}/> : <Catalog effectsPaused={effectsPaused} path={path} prices={prices} contacts={contacts}/>;
}

// Set to true to restore the separate calculator panel in the catalog.
const showStandaloneEstimate=false;

function scrollToCalculator() {
  const options=document.querySelector<HTMLElement>('#calculator .quote-options');
  if (!options) return;
  const bounds=options.getBoundingClientRect();
  const headerBottom=document.querySelector('.archive-nav')?.getBoundingClientRect().bottom ?? 0;
  const top=Math.max(headerBottom+16,(innerHeight+headerBottom-bounds.height)/2);
  window.scrollTo({top:window.scrollY+bounds.top-top,behavior:'instant'});
}

function Catalog({path,prices,contacts,effectsPaused}:{path:string;prices:PriceOverrides;contacts:Record<string,string>;effectsPaused:boolean}) {
  const [items,setItems]=useState(defaultAgencyServices);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [category,setCategory]=useState(()=>{
    const params=new URLSearchParams(location.search);
    const slug=productFromLocation(path);
    return defaultAgencyServices.find(service=>service.slug===slug)?.category ||
      serviceCategories.find(item=>item===params.get('category')) || 'Все';
  });
  const [selectedSlug,setSelectedSlug]=useState(()=>productFromLocation(path));
  const [catalogPage,setCatalogPage]=useState(0);
  const [calculatorOpen,setCalculatorOpen]=useState(location.hash==='#calculator');
  const [prefill,setPrefill]=useState<LeadPrefill>();
  const [selection,setSelection]=useState<Selection[]>([]);
  const form=useRef<HTMLDivElement>(null);
  function toBuilder(entries:Selection[],replace=false) {
    setSelection(previous=>replace?entries:[...new Map([...previous,...entries].map(item=>[item.key,item])).values()]);
    requestAnimationFrame(()=>{
      scrollToCalculator();
      document.getElementById('catalog-calculator-title')?.focus({preventScroll:true});
    });
  }
  function order(service:string,description='') {
    setPrefill({service,description});
    form.current?.querySelector('#request')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    form.current?.querySelector('input')?.focus({preventScroll:true});
  }
  const [product,setProduct]=useState<ProductDetails|null>(null);
  const openedDeepLink=useRef(false);
  const found=filterServices(items,'',category);
  const preview=featuredProducts.flatMap(slug=>found.filter(item=>item.slug===slug));
  const ordered=[...preview,...found.filter(item=>!featuredProducts.includes(item.slug))];
  const catalogPages=Math.ceil(ordered.length/6);
  const activePage=Math.min(catalogPage,Math.max(0,catalogPages-1));
  const catalogCards=ordered.slice(activePage*6,(activePage+1)*6);
  const configureOffer=(offer:PublicOffer)=>toBuilder([selectOffer(offer)]);

  function selectCategory(next:string) {
    setCategory(next);
    setCatalogPage(0);
    history.replaceState(history.state,'',next==='Все'?'/service':serviceCategoryUrl(next));
  }
  function selectService(service:AgencyService) {
    selectCategory(service.category);
    setSelectedSlug(service.slug);
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.website-catalog-tabs [aria-pressed=true]')?.focus());
  }
  function load() {
    setLoading(true);
    setError('');
    servicesRequest().then(result=>setItems(mergeServices(result.services))).catch(error=>setError(error.message)).finally(()=>setLoading(false));
  }
  useEffect(load,[]);
  useEffect(()=>{
    if (loading || error) return;
    function syncAnchor() {
      const params=new URLSearchParams(location.search);
      const anchor=location.hash.slice(1) || (params.get('view')==='pricing'?'pricebook':'');
      if (showStandaloneEstimate && anchor==='calculator') setCalculatorOpen(true);
      if (anchor==='calculator') scrollToCalculator();
      else if (anchor) document.getElementById(anchor)?.scrollIntoView({behavior:'instant'});
    }
    const frame=requestAnimationFrame(syncAnchor);
    window.addEventListener('hashchange',syncAnchor);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',syncAnchor);};
  },[loading,error]);
  useEffect(()=>{
    if (loading || openedDeepLink.current) return;
    openedDeepLink.current=true;
    const slug=productFromLocation(path);
    const service=items.find(item=>item.slug===slug && item.status!=='Скрыта');
    if (service) {
      setCategory(service.category);
      setSelectedSlug(service.slug);
      if(!path.startsWith('/service/')) document.getElementById('service-products')?.scrollIntoView({behavior:'instant'});
    }
  },[loading,items,path,prices]);

  const pageService=items.find(item=>item.slug===path.split('/')[2] && item.status!=='Скрыта');
  const servicePage=pageService && serviceSearchContent[pageService.slug];
  const comparisonLinks=items.filter(item=>item.status!=='Скрыта' && item.slug!==pageService?.slug && serviceSearchContent[item.slug]?.offers);
  const serviceOffers=servicePage?.offers?.map(o=>priceOverride(o,prices)).filter(o=>o.active!==false) ?? (pageService ? offersFor(pageService.slug,prices).slice(0,3) : []);
  const summary=servicePage && withOfferPrices(servicePage.description,prices);
  return <main id="main" className={'interior-page products-showcase' + (path==='/service'||path==='/service/'?' products-index':'')}>
    <header className="interior-hero products-showcase-hero site-hero-with-discuss">
      <div className="interior-hero-grid">
        <div className="interior-hero-copy products-hero-copy">
          <h1>{servicePage?.title ?? pageService?.name ?? <>Продукты<br/>и решения</>}</h1>
          <p>{summary ?? pageService?.description ?? 'Готовые продукты, комплекты и индивидуальные решения для бизнеса. Проектируем, интегрируем и сопровождаем системы под ваши задачи.'}</p>
        </div>
        <PointerArtwork className="interior-hero-art products-hero-art"><img src={heroGlass} alt="" width={1671} height={941} fetchPriority="high"/></PointerArtwork>
        <div className="products-actions products-hero-actions">
          <a className="archive-action archive-mint site-hero-discuss" href={servicePage?.offers ? "#compare-prices" : "#business-goals"}>{servicePage?.offers ? "Сравнить цены" : "Подобрать решение"}</a>
          <a className="archive-action products-outline site-hero-discuss" href="#service-products">Все продукты</a>
        </div>
      </div>
    </header>
    {servicePage && <section className="interior-wrap service-search-detail" aria-label="Об услуге">
      <div className="service-search-copy">
        {servicePage.sections.map(([title,description])=><section key={title}><h2>{title}</h2><p>{description}</p></section>)}
        {pageService && <section><h2>Что входит в услугу</h2><p>{pageService.includes.split(';').join(', ')}.</p>{pageService.options && <p>Дополнительно по согласованию: {pageService.options.split(';').join(', ')}.</p>}</section>}
        {servicePage.examples && <section><h2>Примеры проектов ENOWAVE</h2>
          <ul className="service-related-links">{Object.entries(servicePage.examples).map(([slug,label])=><li key={slug}><a href={'/portfolio/'+slug}>{label}</a></li>)}</ul>
        </section>}
        <section><h2>Другие решения для бизнеса</h2><ul className="service-related-links">{(servicePage.offers ? comparisonLinks : items.filter(item=>item.status!=='Скрыта'&&item.slug!==pageService?.slug&&(item.category===pageService?.category||['corporate','crm','telegram'].includes(item.slug)))).slice(0,6).map(item=><li key={item.slug}><a href={'/service/'+item.slug}>{item.name}</a></li>)}</ul><a href="/portfolio">Посмотреть выполненные проекты</a> · <a href="/contacts">Обсудить задачу в Пскове</a></section>
      </div>
      {serviceOffers.length>0 && <aside id="compare-prices" aria-label="Примеры стоимости">
        <h2>{servicePage.offers ? "Цены и состав работ" : "Примеры стоимости"}</h2>
        <dl>{serviceOffers.map(offer=><div key={offer.code}><dt>{offer.name}</dt><dd>{offerPrice(offer)}</dd>{servicePage.offers && <dd className="offer-scope">{offer.scope}</dd>}</div>)}</dl>
        <a href="/price">Полный прайс</a>
      </aside>}
    </section>}
    {!pageService && comparisonLinks.length>0 && <nav className="interior-wrap service-comparisons" aria-label="Услуги и цены в Пскове">
      {comparisonLinks.map(item=><a key={item.slug} href={'/service/'+item.slug}>{item.name}</a>)}
    </nav>}
    <BusinessGoals prices={prices} choose={entries=>toBuilder(entries,true)}/>
    <section className="products-directions" id="service-products" aria-labelledby="product-list-title">
      <div className="interior-wrap products-chapter">
      <div className="product-section-heading"><h2 id="product-list-title">Каталог продуктов</h2>
        <p>Выберите направление, чтобы сравнить услуги, состав работ и цены.</p></div>
      <div className="product-catalog-layout">
      <div className="product-catalog-filters" role="group" aria-label="Фильтр направлений">
        <button type="button" aria-pressed={category==='Все'} onClick={()=>selectCategory('Все')}><LayoutGrid size={19} aria-hidden="true"/>Все продукты</button>
        {directions.map(({category:value,name,Icon})=>
          <button type="button" key={value} aria-pressed={category===value} onClick={()=>selectCategory(value)}><Icon size={19} aria-hidden="true"/>{name}</button>)}
      </div>
      <div className="product-catalog-results">
      {error ? <div className="catalog-empty" role="alert"><p>{error}</p><button className="secondary-panel" onClick={load}>Повторить загрузку</button></div> :
        loading ? <p role="status">Загружаем продукты…</p> :
        found.length ? category==='Все' ?
          <div className="catalog-grid catalog-overview">{catalogCards.map(service=>
            <ServiceCard key={service.slug} service={service} prices={prices} onSelect={()=>selectService(service)}/>)}</div> :
          <DirectionOffers key={category} services={found} selected={selectedSlug} select={setSelectedSlug} prices={prices}
            configure={configureOffer} category={category}/> :
        <div className="catalog-empty"><h3>В этом направлении пока нет решений</h3><button className="secondary-panel" onClick={()=>selectCategory('Все')}>Сбросить фильтр</button></div>}
      {!loading && !error && category==='Все' &&
        <CatalogPager page={activePage} pages={catalogPages} change={setCatalogPage} label="Страницы каталога продуктов"/>}
      </div>
      </div>
      </div>
    </section>
    <PricePreview prices={prices} open={setProduct}/>
    <ProductScenario effectsPaused={effectsPaused}/>
    <ProductPricing prices={prices} configure={offers=>toBuilder(offers.map(selectOffer),true)}/>
    <section id="calculator" className="products-estimate" aria-labelledby="catalog-calculator-title">
      <div className="interior-wrap products-chapter">
      <SolutionBuilder prices={prices} selection={selection} change={setSelection} order={order}/>
      {showStandaloneEstimate && <details className="products-custom-estimate" open={calculatorOpen} onToggle={event=>setCalculatorOpen(event.currentTarget.open)}>
        <summary><Calculator size={20}/> Рассчитать отдельную услугу <ChevronDown size={17} aria-hidden="true"/></summary>
        {calculatorOpen && <React.Suspense fallback={<p role="status">Загружаем калькулятор…</p>}>
          <EmbeddedCalculator embedded prices={prices} contacts={contacts} onRequest={order}/>
        </React.Suspense>}
      </details>}
      </div>
    </section>
    <SupportGrowth effectsPaused={effectsPaused} discuss={()=>order('Поддержка')}/>
    <ProjectContact contacts={contacts} prefill={prefill} containerRef={form}/>
    {product && <ProductDialog product={product} close={()=>setProduct(null)} order={order}
      addToEstimate={offer=>toBuilder([offer?selectOffer(offer):{key:'product:'+product.slug,name:product.title}])}/>}
  </main>;
}


function DirectionOffers({services,selected,select,prices,configure,category}:{
  services:AgencyService[];selected:string;select:(slug:string)=>void;prices:PriceOverrides;
  configure:(offer:PublicOffer)=>void;category:string;
}) {
  const service=services.find(item=>item.slug===selected) ?? services[0];
  const offers=offersFor(service.slug,prices);
  const available=service.status!=='Временно недоступна';
  const Icon=directions.find(direction=>direction.category===category)?.Icon ?? LayoutGrid;
  const art=catalogArt(service.slug);
  return <div className="website-catalog">
    <div className="website-catalog-tabs" role="group" aria-label={category==='Сайты'?'Виды сайтов':'Подразделы · '+category}>
      {services.map(({slug,name})=>{
        const TabIcon=websiteIcons[slug] ?? Icon;
        return <button key={slug} type="button" aria-pressed={slug===service.slug} onClick={()=>select(slug)}>
          <TabIcon size={17} aria-hidden="true"/><span>{catalogLabels[slug] ?? name}</span>
        </button>;
      })}
    </div>
    <div className="catalog-offer-panel" key={service.slug}>
      <header className="website-catalog-intro"><h3>{service.name}</h3><p>{service.description}</p>
        {category==='Выездные IT-услуги'&&<p>{onsitePriceTerms}</p>}
      </header>
      {!available && <p role="status">Приём заказов временно приостановлен.</p>}
      <div className="website-offer-grid" aria-label={service.name}>
        {offers.map(offer=>{
          const row=offer.code.slice(4);
          const offerArt=catalogOfferArt(row,service.slug);
          return <article className="website-offer" key={offer.code}>
            <div className="website-offer-art">{offerArt &&
              <img src={offerArt} width={480} height={320} loading="lazy" decoding="async" alt=""/>}</div>
            <h4>{offer.name}</h4><p>{offer.scope}</p>
            <strong>{offerPrice(offer)}</strong>
            <button type="button" className="interior-primary" disabled={!available} onClick={()=>configure(offer)}>Добавить в расчёт</button>
          </article>;
        })}
        {!offers.length && <article className="website-offer">
          {art && <div className="website-offer-art"><img src={art} width={480} height={320} loading="lazy" decoding="async" alt=""/></div>}
          <h4>{service.name}</h4><p>{service.includes.split(';').filter(Boolean).join(' · ') || service.description}</p>
          <strong>{service.status}</strong>
          {available&&<a className="interior-primary" href="#business-goals">Подобрать решение</a>}
        </article>}
      </div>
    </div>
  </div>;
}

function ServiceCard({service,prices,onSelect}:{service:AgencyService;prices:PriceOverrides;onSelect:()=>void}) {
  const offers=service.status==='Временно недоступна'?[]:offersFor(service.slug,prices);
  const lowest=offers.reduce<PublicOffer|undefined>((best,offer)=>!best||offer.amount<best.amount?offer:best,undefined);
  const artwork=catalogArt(service.slug);
  return <article className="products-card">
    <div className="products-card-art" aria-hidden="true">{artwork?<img src={artwork} loading="lazy" decoding="async" alt=""/>:<span>{service.name.slice(0,2).toUpperCase()}</span>}</div>
    <div className="products-card-copy"><small>{service.category}</small><h3><a href={'/service/'+service.slug}>{service.name}</a></h3><p>{service.description}</p>
      <div className="products-card-foot"><strong>{lowest ? (offers.length>1?'от ':'')+offerPrice(lowest) : service.status}</strong></div></div>
    <div className="catalog-product-details"><button className="interior-primary" type="button"
      aria-label={'Выбрать услугу · '+service.name} onClick={onSelect}>Выбрать услугу</button></div>
  </article>;
}
function FullPrice({prices,contacts}:{prices:PriceOverrides;contacts:Record<string,string>}) {
  return <main id="main" className="interior-page products-showcase full-price-page">
    <header className="interior-hero products-showcase-hero site-hero-with-discuss">
      <div className="interior-hero-grid">
        <div className="interior-hero-copy products-hero-copy">
          <h1>Прайс услуг</h1>
          <p>{withOfferPrices(websitePriceSummary,prices)}</p>
          <div className="products-actions"><a className="interior-primary" href="#pricebook">Смотреть услуги <ArrowRight size={17}/></a><a className="products-outline" href="/service#calculator">Собрать решение</a></div>
        </div>
        <HeroDiscussLink/>
      </div>
    </header>
    <div className="interior-wrap products-chapter products-price"><Pricebook prices={prices} requestHref="#request"/></div>
    <ProjectContact contacts={contacts}/>
  </main>;
}


function PricePreview({prices,open}:{prices:PriceOverrides;open:(product:ProductDetails)=>void}) {
  const items=[
    {name:'Сайт под ключ',row:6,art:'web'},
    {name:'Интернет-магазин',row:16,art:'store'},
    {name:'CRM и автоматизация',row:59,art:'crm'},
    {name:'Дизайн и UI/UX',row:156,art:'design'},
  ];
  return <section className="product-price-preview" id="pricebook" aria-labelledby="price-preview-title">
    <div className="interior-wrap price-preview-layout">
      <header><h2 id="price-preview-title">Прайс услуг</h2>
        <p>Прозрачное ценообразование с понятной структурой — все услуги сгруппированы по направлениям.</p>
        <a href="/price" className="interior-primary">Открыть полный прайс</a></header>
      <div className="price-preview-grid">
        {items.map(item=>{
          const offer=offerAt(item.row,prices);
          const art=previewArtwork[`../assets/products/price-preview-${item.art}.webp`];
          return <button type="button" className="price-preview-card" key={item.row}
            onClick={()=>open({title:item.name,description:offer.scope,offers:[offer],art})}>
            <img src={art} alt="" loading="lazy" decoding="async"/>
            <span className="price-preview-info"><strong>{item.name}</strong><span className="price-preview-cost">от {offerPrice(offer)}</span></span>
            <span className="price-preview-arrow" aria-hidden="true"><ArrowRight size={18}/></span>
          </button>;
        })}
      </div>
    </div>
  </section>;
}
