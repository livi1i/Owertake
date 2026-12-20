import {useEffect,useState} from 'react';
import type {Content} from '../lib/app-shared';
import {PointerArtwork} from './pointer-artwork';
import {ArrowRight,Check,Layers,Monitor,Send} from 'lucide-react';
import {portfolioItems,projectSlug,type PortfolioProject} from '../lib/portfolio';
import {ProjectSiteLink} from './live-projects';
import {projectUrl} from '../lib/project-url';
import {ProjectContact} from './lead-section';
import {Reveal} from './reveal';
import {CaseStory,storyData} from './case-story';
import {withNewPortfolioCases} from '../lib/new-portfolio-cases';
import holodCover from '../assets/portfolio-showcase/pskovskiy-holod-cover.webp';
import kaperCover from '../assets/portfolio-showcase/medny-kaper-cover.webp';
import {CaseReview} from './case-review';
import {InteriorCTA,InteriorHero} from './interior-stage';
import {PortfolioDevice,portfolioFrames} from './portfolio-device';
import {useArchivePause} from './archive-home-details';
import {useStageCycle} from './use-stage-cycle';
import ideaArt from '../assets/portfolio-showcase/idea-pencil.webp';
import './portfolio-showcase.css';
import './portfolio-filaments.css';
import amoreterno from '../assets/interior-v2/amoreterno.webp';
import holodilka from '../assets/interior-v2/holodilka.webp';
import wheelArt from '../assets/interior-v2/wheel.webp';
import xploreArt from '../assets/interior-v2/xplore.webp';
import amoreternoCover from '../assets/portfolio-showcase/amoreterno.webp';
import holodilkaCover from '../assets/portfolio-showcase/holodilka.webp';
import wheelCover from '../assets/portfolio-showcase/wheel.webp';
import xploreCover from '../assets/portfolio-showcase/xplore.webp';
import motorApproved from '../assets/portfolio-showcase/motor-scene.webp';
import sharikiApproved from '../assets/portfolio-showcase/shariki-approved.webp';
import motorArt from '../assets/portfolio-showcase/motor-site-mascot.webp';
import glassPanels from '../assets/portfolio-showcase/browser-glass.webp';
import arrowArt from '../assets/portfolio-showcase/cta-glass-arrow.webp';
import designArt from '../assets/portfolio-showcase/process-glass.webp';

const featured:Record<string,{theme:string;image:string;summary:string}> = {
  amoreterno:{theme:'amoreterno',image:amoreterno,summary:'Сайт студии свадебных приглашений'},
  holodilka:{theme:'holodilka',image:holodilka,summary:'Каталог техники для холода'},
  randweelore:{theme:'wheel',image:wheelArt,summary:'Мини-приложение для случайного выбора'},
  xplore:{theme:'xplore',image:xploreArt,summary:'Мини-приложение для развития навыков'},
};
const featuredOrder=['pskovskiy-holod','motor-pskov','holodilka','amoreterno','shariki-pskov','medny-kaper','randweelore','xplore'];
const showcaseCovers:Record<string,{src:string;width:number;height:number}> = {
  amoreterno:{src:amoreternoCover,width:1100,height:560},
  holodilka:{src:holodilkaCover,width:1100,height:724},
  randweelore:{src:wheelCover,width:822,height:850},
  xplore:{src:xploreCover,width:1100,height:721},
};
const laptopCaseThemes:Readonly<Record<string,string>> = {'motor-pskov':'motor','shariki-pskov':'shariki'};
const laptopCaseSummaries:Readonly<Record<string,string>> = {
  'motor-pskov':'Каталог автотоваров и карта точек',
  'shariki-pskov':'Каталог шаров и праздничного декора',
};
const laptopCaseArt:Readonly<Record<string,string>> = {'motor-pskov':motorArt};

function CaseDevice({slug,index,eager=false}:{slug:string;index:number;eager?:boolean}) {
  const accent=laptopCaseArt[slug];
  return <div className="case-device-composition" aria-hidden="true">
    {accent&&<img className="case-device-accent" src={accent} alt="" loading={eager?'eager':'lazy'} decoding="async"/>}
    <PortfolioDevice index={index} eager={eager} detailed/>
  </div>;
}

function caseOrder(project:PortfolioProject) {
  const index=featuredOrder.indexOf(projectSlug(project));
  return index===-1?featuredOrder.length:index;
}

function categoryName(project:PortfolioProject) {
  return projectUrl(project.url)?.hostname==='t.me'?'Mini Apps':project.category;
}

function PortfolioGlass() {
  return <PointerArtwork className="portfolio-glass-target">
    <img className="portfolio-glass-image" src={glassPanels} alt="" decoding="async" fetchPriority="high"
      width={1576} height={998} draggable={false}/>
  </PointerArtwork>;
}
function CaseMedia({project,hero=false}:{project:PortfolioProject;hero?:boolean}) {
  const slug=projectSlug(project);
  const cover=showcaseCovers[slug];
  const heroImage=hero?featured[slug]?.image:undefined;
  const image=heroImage??cover?.src;
  if(image) return <img className="interior-case-image" src={image}
    alt="" width={heroImage?1536:cover.width} height={heroImage?1024:cover.height} loading={hero?'eager':'lazy'} decoding="async"/>;
  return <div className="interior-case-placeholder" aria-hidden="true"><Layers size={72} strokeWidth={1.2}/></div>;
}

function CaseTile({project,preview=false}:{project:PortfolioProject;preview?:boolean}) {
  const slug=projectSlug(project);
  const tile=featured[slug];
  const laptopTheme=laptopCaseThemes[slug];
  const approved=slug==='motor-pskov'?motorApproved:slug==='shariki-pskov'?sharikiApproved:undefined;
  const newCover=slug==='pskovskiy-holod'?holodCover:slug==='medny-kaper'?kaperCover:undefined;
  const artwork=newCover??approved;
  if (artwork) {
    const summary=laptopCaseSummaries[slug]??project.description;
    const scene=<div className="approved-scene" aria-hidden="true">
      {!newCover&&<img className="approved-base" src={artwork} alt="" decoding="async"/>}
      <div className="approved-render">
        {newCover&&<img src={artwork} alt="" decoding="async"/>}
        <img className="approved-screen" src={portfolioFrames.find(frame=>frame.slug===slug)?.screen} alt=""/>
        {slug==='motor-pskov'&&<img className="approved-mascot" src={motorArt} alt=""/>}
      </div>
    </div>;
    if(preview) return <div aria-hidden="true" className="next-picture"><div className={`approved-case-tile${newCover?" new-case-tile":""}`} data-approved={slug}>{scene}</div></div>;
    return <a className={`approved-case-tile interior-case-tile${newCover?' new-case-tile':''}`} data-approved={slug} href={'/portfolio/'+slug}
      aria-label={project.title+' — '+summary}>
      {scene}
      {newCover ? <><span className="portfolio-case-tag approved-new-tag"><Monitor size={17} aria-hidden="true"/>Сайты</span>
        <span className="approved-new-arrow" aria-hidden="true"><span className="interior-case-arrow"><ArrowRight size={20}/></span></span></> :
        <div className="approved-copy">
          <span className="portfolio-case-tag"><Monitor size={17} aria-hidden="true"/>Сайты</span>
          <h3>{slug==='motor-pskov'?<>Мотор<br/>Псков</>:<>Шарики<br/>Псков</>}</h3>
          <p>{slug==='motor-pskov'?'Автотовары, магазины и сервис в Пскове':'Воздушные шары и оформление праздников'}</p>
          <span className="interior-case-arrow" aria-hidden="true"><ArrowRight size={20}/></span>
        </div>}
    </a>;
  }
  if(preview) return <div aria-hidden="true" className="next-picture"><div data-case-theme={tile?.theme}/></div>;
  return <a className="interior-case-tile" href={'/portfolio/'+slug} data-case-theme={tile?.theme||laptopTheme||'default'}>
    <div className="interior-case-copy"><span className="portfolio-case-tag">{categoryName(project)==='Mini Apps'?<Send size={17} aria-hidden="true"/>:<Monitor size={17} aria-hidden="true"/>}{categoryName(project)}</span>
      <h3>{slug==='randweelore'&&project.title==='Крутика! · RANDWEELORE'
      ? <>Крутика! ·<br/><span className="portfolio-wheel-name">RANDWEELORE</span></>:project.title}</h3>
      <p>{tile?.summary??laptopCaseSummaries[slug]??project.description}</p><span className="interior-case-arrow" aria-hidden="true"><ArrowRight size={20}/></span></div>
    {!tile && <div className="interior-case-art" aria-hidden="true">{laptopTheme
      ? <CaseDevice slug={slug} index={portfolioFrames.findIndex(frame=>frame.slug===slug)}/>
      : <CaseMedia project={project}/>}</div>}
  </a>;
}

function PortfolioProcess({effectsPaused}:{effectsPaused:boolean}) {
  const stages=[
    {title:'Идея',text:'Обсуждаем задачу и определяем, каким должен быть результат',visual:<img src={ideaArt} alt="" loading="lazy" decoding="async"/>},
    {title:'Концепция',text:'Анализ задачи, структура и прототипы',visual:<div className="portfolio-wireframe"><i/><i/><i/><span><Monitor size={42}/></span><b/><b/><b/></div>},
    {title:'Дизайн',text:'Визуальная концепция и проработка интерфейса',visual:<img src={designArt} alt="" loading="lazy" decoding="async"/>},
    {title:'Готовый продукт',text:'Разработка, настройка и запуск проекта',visual:<img src={amoreternoCover} alt="" loading="lazy" decoding="async"/>},
  ];
  const paused=useArchivePause(effectsPaused);
  const {track,active}=useStageCycle(stages.length,paused);
  return <section className="interior-wrap portfolio-process" aria-labelledby="portfolio-process-heading">
    <div className="portfolio-process-heading"><h2 id="portfolio-process-heading">От идеи до результата</h2><p>Превращаем задачу в готовый цифровой продукт — поэтапно и с вниманием к деталям.</p></div>
    <ol ref={track} data-playing={!paused}>{stages.map(({title,text,visual},index)=><li key={title}
      data-current={!paused&&active===index} data-complete={paused||active>=index}>
      <div className="portfolio-process-art" aria-hidden="true">{visual}{index<stages.length-1&&<span className="portfolio-process-arrow"><ArrowRight size={19}/></span>}</div>
      <h3><span>0{index+1}</span> {title}</h3><p>{text}</p>
    </li>)}</ol>
  </section>;
}

export function PortfolioPage({content,status,onRetry,effectsPaused=false}:{
  content:Content;status:'loading'|'ready'|'error';onRetry:()=>void;effectsPaused?:boolean;
}) {
  const {contacts}=content;
  const items=portfolioItems(withNewPortfolioCases(content.projects));
  const [category,setCategory]=useState('Все проекты');
  const slug=location.pathname.split('/')[2];
  const project=items.find(item=>projectSlug(item)===slug);
  const heroFrame=portfolioFrames.findIndex(item=>item.slug===slug);
  const real=items.filter(item=>!item.concept).sort((left,right)=>caseOrder(left)-caseOrder(right));
  const categories=['Все проекты',...[...new Set(real.map(categoryName))].sort((a,b)=>a==='Сайты'?-1:b==='Сайты'?1:a.localeCompare(b,'ru'))];
  const filtered=category==='Все проекты'?real:real.filter(item=>categoryName(item)===category);
  const botAddress=projectUrl(project?.url);
  const wheel=botAddress?.hostname==='t.me'&&botAddress.pathname==='/randweelore_bot';

  useEffect(()=>{
    if(!slug && status!=='loading' && location.hash==='#portfolio-cases')
      document.getElementById('portfolio-cases')?.scrollIntoView({behavior:'instant'});
  },[slug,status]);
  if(status==='loading') return <main id="main" className="catalog-page site-route-loading" role="status">Загружаем портфолио…</main>;
  const feedback=status==='error'?<div role="alert"><p>Не удалось загрузить проекты.</p>
    <button type="button" className="interior-primary" onClick={onRetry}>Повторить</button></div>:null;

  if (slug && project && !feedback && !project.concept && storyData[slug]) {
    const next=real[(real.indexOf(project)+1)%real.length];
    return <main id="main" className="interior-page portfolio-interior case-edition">
      <CaseStory key={slug} project={project} slug={slug} next={next} nextArt={<CaseTile project={next} preview/>}/>
      <ProjectContact contacts={contacts}/>
    </main>;
  }
  return <main className={`interior-page portfolio-interior${slug?'':' portfolio-showcase'}`} id="main">
    {!slug&&<>
      <InteriorHero title="Портфолио"
        description={<p>Реальные проекты для бизнеса: сайты, Mini Apps, CRM и интеграции, которые решают задачи и помогают достигать бизнес-целей.</p>}
        discuss
        art={<PortfolioGlass/>}/>
      <section className="interior-wrap portfolio-projects" id="portfolio-cases" aria-labelledby="portfolio-cases-heading">
        <div className="portfolio-projects-head"><h2 id="portfolio-cases-heading">Все проекты</h2>
        {!feedback&&
          <div className="portfolio-filter" aria-label="Категории портфолио">
            {categories.map(item=><button key={item} type="button" aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}</button>)}
          </div>}</div>
        {feedback||<>
          {filtered.length?<div className="interior-case-grid" data-filtered={category!=='Все проекты'}>
            {filtered.map((item,index)=><Reveal className="interior-case-reveal" key={projectSlug(item)} delay={Math.min(index,3)*75}><CaseTile project={item}/></Reveal>)}
          </div>:<p>В этой категории пока нет опубликованных проектов.</p>}
        </>}
      </section>
      <PortfolioProcess effectsPaused={effectsPaused}/>
      <section className="interior-wrap portfolio-project-cta" aria-labelledby="portfolio-cta-heading">
        <div className="portfolio-cta-copy"><h2 id="portfolio-cta-heading">Ваш проект<br/>следующий</h2>
        <p>Так давайте же добавим его в наше портфолио.</p>
        <a className="interior-primary" href="#request">Обсудить проект <ArrowRight size={18}/></a></div>
        <PointerArtwork className="portfolio-cta-arrow">
          <img src={arrowArt} alt="" loading="lazy" decoding="async" draggable={false}/>
        </PointerArtwork>
      </section>
      <ProjectContact contacts={contacts}/>
    </>}
    {slug&&(feedback?<div className="interior-wrap interior-case-status">{feedback}</div>:project?<>
      <div className="interior-wrap case-detail-top"><a className="interior-primary" href="/portfolio#portfolio-cases">Все проекты</a></div>
      <div className="case-detail-stage" data-case-theme={featured[slug]?.theme||laptopCaseThemes[slug]||'default'}>
        <InteriorHero label={project.concept?'Дизайн-концепция':categoryName(project)} title={wheel?project.title.split(' · ')[0]:project.title}
          description={<p>{project.description}</p>} action={!project.concept?<ProjectSiteLink project={project} full/>:undefined}
          art={heroFrame>=0?<CaseDevice slug={slug} index={heroFrame} eager/>:<CaseMedia project={project} hero/>}/>
      </div>
      <div className="interior-wrap case-detail-body">
        {!project.concept&&<CaseReview url={project.url}/>}
        {(project.task||project.result||project.technologies)&&<div className="case-review-notes">
          {project.task&&<section><h2>Задача</h2><p>{project.task}</p></section>}
          {project.result&&<section><h2>Что получилось</h2><p>{project.result}</p></section>}
          {project.technologies&&<section><h2>Технологии</h2><div className="case-technologies">{project.technologies.split(',').map(item=><span key={item}><Check size={14} aria-hidden="true"/>{item.trim()}</span>)}</div></section>}
        </div>}
      </div>
      <InteriorCTA title="Есть похожая задача?" description="Расскажите, какую задачу должен решить ваш продукт."/>
      <ProjectContact contacts={contacts}/>
    </>:<div className="interior-wrap interior-case-status"><h1>Проект не найден</h1><a className="interior-primary" href="/portfolio">Открыть портфолио</a></div>)}
  </main>;
}

