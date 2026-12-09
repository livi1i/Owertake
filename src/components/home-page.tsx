import {publicOnly} from '../lib/public-only';
import {useEffect,useRef} from 'react';
import {motion,type Transition} from 'framer-motion';
import {ArrowRight} from 'lucide-react';
import {ArchiveEstimator,ArchiveIdeaObject,ArchiveProcess,ArchiveRibbons,useArchivePause} from './archive-home-details';
import {ArchiveServiceVisual} from './archive-service-visual';
import {PointerArtwork} from './pointer-artwork';
import {HomePortfolio} from './home-portfolio';
import {ProjectContact,type LeadPrefill} from './lead-section';
import {serviceCategoryUrl} from '../lib/services';
import type {Content} from '../lib/app-shared';
import heroArt from '../assets/hero-sculpture-remaster.webp';
import heroFilaments from '../assets/hero-optical-filaments.png';
import onsiteArt from '../assets/redesign-onsite-glass.webp';
import companyArt from '../assets/redesign-company.webp';
import sitesArt from '../assets/redesign-sites.webp';
import botsArt from '../assets/redesign-bots.webp';
import crmArt from '../assets/redesign-crm.webp';
import aiArt from '../assets/redesign-ai.webp';
import integrationsArt from '../assets/redesign-integrations.webp';
import './home-layout.css';
import './home-process.css';

const masters=import.meta.glob<string>('../assets/redesign-*-4k.webp',{eager:true,query:'?url',import:'default'});
const master=(name:string,preview:string)=>masters[`../assets/redesign-${name}-4k.webp`] ?? preview;
const services=[
  {kind:'sites',title:'Сайты и веб-сервисы',href:serviceCategoryUrl('Сайты'),art:sitesArt},
  {kind:'bots',title:'Telegram-боты и Mini Apps',href:serviceCategoryUrl('Боты и автоматизация'),art:botsArt},
  {kind:'crm',title:'CRM-системы',href:serviceCategoryUrl('CRM'),art:crmArt},
  {kind:'ai',title:'ИИ-решения',href:serviceCategoryUrl('ИИ'),art:aiArt},
  {kind:'integrations',title:'Интеграции',href:'/service?product=integrations',art:integrationsArt},
  {kind:'onsite',title:'Выездные работы',href:serviceCategoryUrl('Выездные IT-услуги'),art:onsiteArt},
] as const;
const ease:Transition['ease']=[.22,1,.36,1];

export function HomePage({content,openLogin,effectsPaused,prefill,onRequest}:{
  content:Content;openLogin:()=>void;effectsPaused:boolean;prefill?:LeadPrefill;
  onRequest:(service?:string,description?:string)=>void;
}) {
  const root=useRef<HTMLElement>(null);
  const lastPrefill=useRef<LeadPrefill>(undefined);
  const reduce=useArchivePause(effectsPaused);

  useEffect(()=>{
    function goToSection() {
      const anchor=location.hash.slice(1);
      if (anchor==='home') window.scrollTo(0,0);
      else if (anchor && anchor!=='cabinet') document.getElementById(anchor)?.scrollIntoView();
    }
    const frame=requestAnimationFrame(goToSection);
    window.addEventListener('hashchange',goToSection);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',goToSection);};
  },[]);
  useEffect(()=>{
    const form=root.current?.querySelector('#request');
    if (!prefill || !form || lastPrefill.current===prefill) return;
    lastPrefill.current=prefill;
    form.scrollIntoView({block:'start',behavior:reduce?'instant':'smooth'});
    const name=form.querySelector<HTMLInputElement>('input[name="name"]');
    if (!name?.matches(':focus')) name?.focus({preventScroll:true});
  },[prefill,reduce]);

  const entrance=(delay=0,offset=24)=>({
    initial:reduce?false:{opacity:0,y:offset},
    animate:{opacity:1,y:0},
    transition:{duration:.85,delay,ease},
  });
  return <main className="archive-home" id="main" ref={root}>

    <section className="archive-hero" id="home" aria-labelledby="archive-title">
      <svg className="archive-outline-definitions" aria-hidden="true" width="0" height="0">
        <filter id="archive-studio-outline" x="-4%" y="-15%" width="108%" height="130%" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="1.65" result="outer"/>
          <feMorphology in="SourceAlpha" operator="erode" radius="1.65" result="inner"/>
          <feComposite in="outer" in2="inner" operator="out" result="edge"/>
          <feFlood floodColor="#dcfaff"/>
          <feComposite in2="edge" operator="in"/>
        </filter>
      </svg>


      <img className="archive-hero-filaments" src={heroFilaments} alt="" width="1672" height="941" decoding="async" draggable={false}/>
      <img className="archive-hero-art archive-hero-sculpture" src={heroArt} alt="" width="1585" height="992" fetchPriority="high"/>
      <h1 className="archive-wordmark" id="archive-title" aria-label="ENOWAVE DIGITAL AGENCY" data-enter>
        <span className="archive-wordmark-name" translate="no" aria-hidden="true">
          <motion.span {...entrance(.06)}>ENOW</motion.span>
          <motion.span className="archive-wordmark-crossing" {...entrance(.06)}>AVE</motion.span>
        </span>
        {' '}<motion.span className="archive-wordmark-studio" translate="no" {...entrance(.14,14)}>DIGITAL AGENCY</motion.span>
      </h1>
      <img className="archive-hero-art archive-hero-front" src={heroArt} alt="" width="1585" height="992"/>
      <motion.div className="archive-hero-end" {...entrance(.22,12)}>
        <button className="archive-action archive-mint site-hero-discuss" onClick={()=>onRequest()}>Обсудить проект</button>
        <div className="archive-hero-caption"><strong>Цифровое агентство</strong><p>Разрабатываем сайты, Telegram-ботов и CRM</p></div>
      </motion.div>
    </section>

    <div className="archive-day">
      <section className="archive-container archive-company" id="about">

        <div className="archive-company-grid">
          <div className="archive-company-copy">
            <h2>О компании</h2>
            <h3>Создаём цифровые продукты под задачи бизнеса</h3>
            <p><span>ENOWAVE — цифровое агентство из Пскова.</span><span>Минимум затрат, максимум возможностей.</span></p>
          </div>
          <PointerArtwork className="archive-company-art" paused={reduce}>
            <img src={companyArt} width="1280" height="1120" loading="lazy" decoding="async" alt="" draggable={false}/>
          </PointerArtwork>
        </div>
        <ArchiveRibbons paused={reduce} serviceTitles={services.map(service=>service.title)}/>
      </section>

      <section className="archive-services" id="services">

        <div className="archive-container">
        <div className="archive-section-heading"><h2>Что мы создаём для бизнеса</h2><a className="archive-action archive-mint" href="/service#service-products">Открыть каталог</a></div>
        <div className="archive-service-grid">{services.map(({kind,title,href,art})=>
          <a className="archive-service" key={title} href={href+"#service-products"}>
            <h3>{title}</h3><span className="archive-service-arrow"><ArrowRight size={19} aria-hidden="true"/></span>
            <ArchiveServiceVisual kind={kind} src={master(kind,art)} preview={art} paused={reduce}/>
          </a>)}</div>
        </div>
      </section>

      <section className="archive-idea" id="project-idea">

        <ArchiveIdeaObject paused={reduce}/>
        <div className="archive-idea-copy"><h2>Есть идея для проекта?</h2><p>Коротко расскажите о задаче — подскажем, с чего начать.</p>
          <button className="archive-action archive-mint" onClick={()=>onRequest()}>Обсудить проект</button></div>
      </section>

      <ArchiveProcess paused={reduce}/>
    </div>

    <section className="archive-calculator" id="calculator">

      <div className="archive-container archive-calculator-inner">
        <div><h2>Рассчитайте<br/> стоимость проекта</h2><p>Выберите тип проекта, объём работ и дополнительные функции.</p>
          <div className="archive-actions">
            <a className="archive-action archive-mint" href="/calculator">Открыть калькулятор</a>
            {!publicOnly&&<button className="archive-action archive-outline" onClick={openLogin}>Войти в кабинет</button>}
          </div>
        </div>
        <ArchiveEstimator paused={reduce}/>
      </div>
    </section>

    <HomePortfolio projects={content.projects} paused={reduce}/>

    <ProjectContact contacts={content.contacts} prefill={prefill}/>
  </main>;
}
