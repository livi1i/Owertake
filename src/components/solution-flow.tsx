import {useEffect,useRef,useState} from 'react';
import {useInView} from 'framer-motion';
import {useArchivePause} from './archive-home-details';
import {useStageCycle} from './use-stage-cycle';
import {ArrowRight,Check,ChartNoAxesCombined,Layers3,Send,UserRound,Phone,MousePointer2,Inbox,CreditCard,Sparkles,ShieldCheck,Activity,Headphones,RefreshCw,TrendingUp,Zap,X,Fingerprint,TimerReset,Sprout} from 'lucide-react';
import {formatPrice,offerAt,offerPrice,type PriceOverrides,type PublicOffer,type PricePeriod} from '../lib/public-prices';
import {onsitePriceTerms} from '../lib/pricebook-data';
import {catalogOfferArt} from './catalog-artwork';
import {CatalogPager} from './catalog-pager';
import {businessSolutions} from '../lib/project-packages';

export type Selection={key:string;name:string;offer?:PublicOffer};

const quoteFilters=['Все','Разработка','Автоматизация','Дизайн','Продвижение','Поддержка'] as const;
type QuoteFilter=(typeof quoteFilters)[number];
const quoteChoices:{row:number;category:Exclude<QuoteFilter,'Все'>;name:string;copy:string}[]=[
  {row:6,category:'Разработка',name:'Лендинг',copy:'Страница для продукта и первых заявок'},
  {row:89,category:'Автоматизация',name:'Telegram-бот',copy:'Сбор заявок в Telegram'},
  {row:59,category:'Автоматизация',name:'CRM',copy:'Первичная настройка системы продаж'},
  {row:130,category:'Автоматизация',name:'ИИ-ассистент',copy:'Ответы на типовые вопросы'},
  {row:156,category:'Дизайн',name:'UI/UX-дизайн',copy:'Дизайн экрана и его мобильная версия'},
  {row:173,category:'Продвижение',name:'SEO-аудит',copy:'Проверка сайта и план улучшений'},
  {row:202,category:'Разработка',name:'Прототип веб-приложения',copy:'До пяти интерактивных экранов'},
  {row:226,category:'Поддержка',name:'Поддержка сайта',copy:'До двух часов правок и консультаций в месяц'},
  {row:11,category:'Разработка',name:'Корпоративный сайт',copy:'Страницы компании, CMS и формы'},
  {row:16,category:'Разработка',name:'Интернет-магазин',copy:'Каталог товаров, корзина и оформление заказа'},
  {row:206,category:'Разработка',name:'PWA для сайта',copy:'Установка сайта на устройство и базовый офлайн-режим'},
  {row:105,category:'Автоматизация',name:'Интеграция по API',copy:'Обмен данными между сервисами'},
  {row:142,category:'Дизайн',name:'Авторский логотип',copy:'Разработка знака и подготовка файлов'},
  {row:192,category:'Продвижение',name:'Оформление сообщества',copy:'Оформление бизнес-страницы во ВКонтакте'},
  {row:228,category:'Поддержка',name:'Поддержка магазина',copy:'Сопровождение каталога и заказов'},
  {row:229,category:'Поддержка',name:'Поддержка CRM',copy:'Настройки и консультации по CRM'},
];
const quotePeriods:{period:PricePeriod;label:string}[]=[
  {period:'once',label:'Разовые работы'},
  {period:'month',label:'Ежемесячные услуги'},
  {period:'year',label:'Ежегодные услуги'},
  {period:'hour',label:'Почасовые услуги'},
  {period:'km',label:'Выезд за город'},
];
const calculatorArtwork=import.meta.glob<string>('../assets/products/builder-calculator-glass.webp',{eager:true,query:'?url',import:'default'});
const goals=[
  {id:'sites',name:'Разработка сайтов',description:'Лендинги, корпоративные сайты и интернет-магазины',rows:[6],copy:'Начните со страницы для заявок. В калькуляторе можно выбрать корпоративный сайт или интернет-магазин.'},
  {id:'automation',name:'Автоматизация работы',description:'Оптимизация процессов и снижение рутины',rows:[59,126],copy:'Настройте CRM и автоматизируйте повторяющиеся операции.'},
  {id:'commerce',name:'Запустить онлайн-бизнес',description:'От идеи до готовой работающей системы',rows:[16,110],copy:'Запустите интернет-магазин и получайте уведомления о заявках в Telegram.'},
  {id:'care',name:'Улучшить обслуживание',description:'Поддержка клиентов и удобные сервисы',rows:[89,130],copy:'Собирайте обращения через Telegram и отвечайте на частые вопросы с помощью ИИ.'},
  {id:'systems',name:'Объединить системы',description:'Интеграции, обмен данными и единая экосистема',rows:[59,82],copy:'Подключите форму сайта к CRM, чтобы заявки поступали без ручного переноса.'},
  {id:'growth',name:'Масштабировать продукт',description:'Рост производительности и расширение возможностей',rows:[86,227],copy:'Сведите ключевые показатели в дашборде и подключите сопровождение для регулярных доработок.'},
];
const goalArtwork=import.meta.glob<string>('../assets/products/goal-*.webp',{eager:true,query:'?url',import:'default'});
const goalBenefits=[
  {id:'quick',label:'Быстрый подбор'},
  {id:'ready',label:'Готовые решения'},
  {id:'care',label:'Поддержка на всех этапах'},
];

export function selectOffer(offer:PublicOffer):Selection {
  return {key:offer.code,name:offer.name,offer};
}
export function BusinessGoals({choose,prices}:{choose:(items:Selection[])=>void;prices:PriceOverrides}) {
  const [active,setActive]=useState(0);
  const goal=goals[active];
  return <section id="business-goals" className="solution-light" aria-labelledby="business-goals-title">
    <div className="interior-wrap solution-split business-goals-layout">
      <div><h2 id="business-goals-title">Какую задачу хотите решить?</h2>
      <p>Выберите цель — подберём подходящее решение и поможем с реализацией.</p>
      <div className="goal-buttons" role="group" aria-label="Задача бизнеса">{goals.map(({id,name,description},i)=><button type="button" key={id} onClick={()=>setActive(i)} aria-pressed={i===active}>
        <img src={goalArtwork[`../assets/products/goal-${id}.webp`]} alt="" width={96} height={76} loading="lazy" decoding="async"/>
        <span><strong>{name}</strong><small>{description}</small></span>
        <span className="goal-indicator">{i===active?<Check size={18} aria-hidden="true"/>:<ArrowRight size={18} aria-hidden="true"/>}</span>
      </button>)}</div></div>
      <div className="solution-night goal-recommendation"><h3>Подберём оптимальное решение</h3>
        <div className="goal-recommendation-copy" aria-live="polite">
          {goals.map(({id,copy})=><p key={id} aria-hidden={id!==goal.id}>{copy}</p>)}
        </div>
        <img key={goal.id} className="goal-recommendation-art" src={goalArtwork[`../assets/products/goal-${goal.id}.webp`]} alt="" width={560} height={320} decoding="async"/>
        <ul className="goal-benefits">{goalBenefits.map(({id,label})=><li key={id}>
          <img src={goalArtwork[`../assets/products/goal-benefit-${id}.webp`]} alt="" width={34} height={32} loading="lazy" decoding="async"/><span>{label}</span>
        </li>)}</ul>
        <button type="button" className="interior-primary" onClick={()=>choose(goal.rows.map(row=>selectOffer(offerAt(row,prices))))}>Подобрать решение</button>
      </div>
    </div>
  </section>;
}

export function SolutionBuilder({selection,change,prices,order}:{selection:Selection[];change:(items:Selection[])=>void;prices:PriceOverrides;order:(service:string,description:string)=>void}) {
  const [filter,setFilter]=useState<QuoteFilter>('Все');
  const [page,setPage]=useState(0);
  const entries=selection.map(item=>item.offer?{...item,offer:offerAt(Number(item.offer.code.slice(4)),prices)}:item);
  const totals=quotePeriods.map(({period,label})=>({period,label,amount:entries.reduce((sum,{offer})=>
    sum+(offer?.period===period?Math.round(offer.amount*100):0),0)/100})).filter(item=>item.amount>0);
  const unknown=entries.some(item=>!item.offer);
  const onsite=entries.some(item=>Number(item.offer?.code.slice(4))>=252);
  const bundle=businessSolutions.find(candidate=>candidate.rows.every(row=>entries.some(item=>item.key==='P26-'+row)));
  const visibleChoices=filter==='Все'?quoteChoices.slice(page*8,(page+1)*8):quoteChoices.filter(choice=>choice.category===filter);
  function toggle(item:Selection) {
    change(selection.some(entry=>entry.key===item.key)?selection.filter(entry=>entry.key!==item.key):[...selection,item]);
  }
  function send() {
    order('Индивидуальное решение',['Выбранные услуги',...entries.map(item=>'• '+item.name+' — '+(item.offer?'от '+offerPrice(item.offer):'стоимость уточняется')),
      ...totals.map(({label,amount,period})=>label+': от '+formatPrice(amount,period))].join('\n'));
  }
  return <div className="solution-night solution-builder quote-builder">
    <header className="quote-heading"><h2 id="catalog-calculator-title" tabIndex={-1}>Соберите своё решение</h2>
      <p>Выберите нужные услуги и получите предварительный расчёт. Детали уточним при обсуждении.</p></header>
    <div className="quote-options"><div className="quote-options-heading"><h3>Выберите продукты и решения</h3>
      <div className="quote-filters" role="group" aria-label="Направления калькулятора">{quoteFilters.map(option=>
        <button type="button" key={option} aria-pressed={filter===option} onClick={()=>{setFilter(option);setPage(0);}}>{option}</button>)}</div></div>
      <div className="quote-choices" key={filter+page}>{visibleChoices.map(choice=>{
        const item=selectOffer(offerAt(choice.row,prices));
        const active=entries.some(entry=>entry.key===item.key);
        return <button type="button" key={choice.row} aria-pressed={active} onClick={()=>toggle(item)}>
          <img src={catalogOfferArt(choice.row)} alt="" width={90} height={62} loading="lazy" decoding="async"/>
          <span><strong>{choice.name}</strong><small>{choice.copy}</small></span>
          <span className="quote-check">{active&&<Check size={17} aria-hidden="true"/>}</span>
        </button>;
      })}</div>
      {filter==='Все' && <CatalogPager page={page} pages={Math.ceil(quoteChoices.length/8)} change={setPage} label="Страницы услуг калькулятора"/>}
      {bundle && <fieldset className="builder-options"><legend>Дополнения к комплекту «{bundle.name}»</legend>
        {bundle.options.map(row=>{
          const item=selectOffer(offerAt(row,prices));
          return <label className="builder-addon" key={item.key}>
            <input type="checkbox" checked={selection.some(entry=>entry.key===item.key)} onChange={()=>toggle(item)}/>
            <span className="quote-check" aria-hidden="true"><Check size={16}/></span>
            <span>{item.name}</span>
          </label>;
        })}
      </fieldset>}
    </div>
    <img className="quote-result-art" src={calculatorArtwork['../assets/products/builder-calculator-glass.webp']} alt="" width={520} height={280} loading="lazy" decoding="async"/>
    <div className="builder-result quote-result"><h3>Калькулятор</h3>
      <h4>Ваше решение <span aria-label={'Выбрано позиций: '+entries.length}>{entries.length}</span></h4>
      <ul className="quote-selected-list" tabIndex={entries.length?0:undefined} aria-label="Выбранные услуги">{entries.length?entries.map(item=>{
        const art=item.offer&&catalogOfferArt(item.offer.code.slice(4));
        return <li key={item.key}>{art&&<img src={art} alt="" width={46} height={39} loading="lazy" decoding="async"/>}
          <span>{item.name}</span><b>{item.offer?'от '+offerPrice(item.offer):'Уточним'}</b>
          <button type="button" onClick={()=>toggle(item)} aria-label={'Убрать '+item.name}><X size={17} aria-hidden="true"/></button></li>;
      }):<li className="quote-empty">Выберите хотя бы одну услугу.</li>}</ul>
      <div className="quote-total" role="status"><p>Примерная стоимость</p>
        {totals.map(({period,label,amount})=><div key={period}><strong>от {formatPrice(amount,period)}</strong>{totals.length>1&&<small>{label}</small>}</div>)}
        {!totals.length&&!unknown&&<div><strong>—</strong></div>}
        {unknown&&<small>Уточним стоимость отдельных работ по задаче.</small>}
      </div>
      {onsite&&<p className="quote-onsite-note">{onsitePriceTerms}</p>}
      <button type="button" className="interior-primary" disabled={!entries.length} onClick={send}>Обсудить расчёт</button>
      <p className="quote-note"><ShieldCheck size={17} aria-hidden="true"/>Точный расчёт подготовим после обсуждения задачи.</p>
    </div>
  </div>;
}

const supportArt=import.meta.glob<string>('../assets/products/scene-support.webp',{eager:true,query:'?url',import:'default'});
const scenarioSteps=[
  'Клиент оставляет заявку на сайте',
  'Заявка автоматически попадает в CRM',
  'Менеджер получает уведомление и связывается с клиентом',
  'Клиент оплачивает товар или услугу',
];

export function ProductScenario({effectsPaused}:{effectsPaused:boolean}) {
  const paused=useArchivePause(effectsPaused);
  const {track,active}=useStageCycle(scenarioSteps.length,paused);
  return <section className="product-story" id="scenario" aria-labelledby="product-story-title">
    <div className="interior-wrap product-story-inner">
      <header><h2 id="product-story-title">Как продукты работают вместе</h2>
        <p>Единый процесс от заявки до ответа клиенту — быстро, автоматически и без потери обращений.</p></header>
      <ol className="story-cards" ref={track}>
        {scenarioSteps.map((copy,index)=><li key={copy} data-current={!paused&&active===index} data-complete={paused||active>=index}>
          <div className="story-art" aria-hidden="true">
            {index===0&&<div className="story-device story-browser">
              <div className="story-browser-bar"><i/><i/><i/></div>
              <strong>Оставьте заявку</strong><span className="story-field"><UserRound/> Ваше имя</span><span className="story-field"><Phone/> +7 (___) ___-__-__</span>
              <span className="story-demo-submit">Отправить заявку <MousePointer2/></span>
            </div>}
            {index===1&&<div className="story-device story-crm">
              <div className="story-crm-bar"><Layers3/> CRM</div>
              <div className="story-crm-body"><aside><Inbox/><UserRound/><ChartNoAxesCombined/></aside>
              <div><strong>Заявки</strong><span className="story-field"><UserRound/> Новая заявка <small>14:28</small></span><i/><i/></div></div>
            </div>}
            {index===2&&<div className="story-device story-notification">
              <div className="story-notification-bar"><Send/> Telegram</div>
              <div className="story-message"><strong>Новая заявка</strong><span><UserRound/> Клиент оставил контакты</span><span><Inbox/> Заявка уже в CRM</span></div>
            </div>}
            {index===3&&<div className="story-device story-payment">
              <div className="story-notification-bar"><CreditCard/> Оплата</div>
              <div className="story-message"><strong><Check/> Оплата получена</strong><span>Заказ оплачен</span></div>
              <span className="story-celebration"><Sparkles/>{Array.from({length:8},(_,index)=><i key={index}/>)}</span>
            </div>}
          </div>
          <div className="story-caption"><span aria-hidden="true">{index+1}</span><strong>{copy}</strong></div>
          {index<3&&<span className="story-next" aria-hidden="true"><ArrowRight size={21}/></span>}
        </li>)}
      </ol>
    </div>
  </section>;
}
const supportAreas=[
  {Icon:RefreshCw,name:'Обновления',copy:'Актуальные версии и новые возможности'},
  {Icon:Headphones,name:'Поддержка',copy:'Быстрая помощь и решение вопросов'},
  {Icon:TrendingUp,name:'Развитие',copy:'Масштабирование и новые функции'},
  {Icon:Activity,name:'Мониторинг',copy:'Контроль стабильности и аналитика'},
];
const supportBenefits=[
  {Icon:Fingerprint,first:'Стабильность',second:'и безопасность'},
  {Icon:TimerReset,first:'Оперативные',second:'решения'},
  {Icon:Sprout,first:'Постоянное',second:'развитие'},
];

export function SupportGrowth({effectsPaused,discuss}:{effectsPaused:boolean;discuss:()=>void}) {
  const scene=useRef<HTMLDivElement>(null);
  const inView=useInView(scene,{amount:.25});
  const paused=useArchivePause(effectsPaused);

  return <section className="products-support-panel" aria-labelledby="products-support-title">
    <div className="interior-wrap products-support-layout">
      <div className="products-support-intro">
        <h2 id="products-support-title">Поддержка<br/>и развитие</h2>
        <p>Обеспечиваем стабильную работу, быструю помощь и решение вопросов 24/7.</p>
        <ul className="products-support-benefits">{supportBenefits.map(({Icon,first,second})=>
          <li key={first}><Icon size={24} aria-hidden="true"/><span>{first}<br/>{second}</span></li>)}</ul>
        <div className="products-actions"><button type="button" onClick={discuss} className="interior-primary">Обсудить поддержку</button><a href="/service?product=support#service-products" className="products-outline">Подробнее</a></div>
      </div>
      <div ref={scene} className="products-support-scene" data-playing={inView && !paused}>
        <div className="products-support-art"><img src={supportArt['../assets/products/scene-support.webp']} alt="" loading="lazy" decoding="async"/></div>
        <ul className="products-support-areas">{supportAreas.map(({Icon,name,copy})=>
          <li key={name}><span><Icon size={23} aria-hidden="true"/></span><h3>{name}</h3><p>{copy}</p></li>)}</ul>
        <div className="products-support-status"><Check size={20} aria-hidden="true"/><span>Стабильная работа</span></div>
      </div>
    </div>
  </section>;
}
