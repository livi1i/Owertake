import {useEffect,useState} from 'react';
import {PointerArtwork} from './pointer-artwork';
import {ArrowLeft,ArrowRight,ChartNoAxesColumnIncreasing,Check,Layers,Target} from 'lucide-react';
import {portfolioItems,projectSlug,type PortfolioProject} from '../lib/portfolio';
import {ProjectSiteLink} from './live-projects';
import {projectUrl} from '../lib/project-url';
import {LeadSection} from './lead-section';
import {Reveal} from './reveal';
import {CaseReview} from './case-review';
import {InteriorCTA,InteriorHero} from './interior-stage';
import './portfolio-showcase.css';
import amoreterno from '../assets/interior-v2/amoreterno.webp';
import holodilka from '../assets/interior-v2/holodilka.webp';
import wheelArt from '../assets/interior-v2/wheel.webp';
import xploreArt from '../assets/interior-v2/xplore.webp';
import amoreternoCover from '../assets/portfolio-showcase/amoreterno.webp';
import holodilkaCover from '../assets/portfolio-showcase/holodilka.webp';
import wheelCover from '../assets/portfolio-showcase/wheel.webp';
import xploreCover from '../assets/portfolio-showcase/xplore.webp';
import glassPanels from '../assets/portfolio-showcase/glass.webp';
import arrowArt from '../assets/portfolio-showcase/arrow.webp';

const features=[
  {Icon:Layers,title:'Разные направления',text:'Сайты, Mini Apps, CRM и интеграции.'},
  {Icon:Target,title:'Реальные задачи',text:'Каталоги, заявки и автоматизация работы.'},
  {Icon:ChartNoAxesColumnIncreasing,title:'Готовые продукты',text:'Откройте кейс и попробуйте сайт или приложение.'},
];
const featured:Record<string,{theme:string;image:string;summary:string}> = {
  amoreterno:{theme:'amoreterno',image:amoreterno,summary:'Сайт студии свадебных приглашений'},
  holodilka:{theme:'holodilka',image:holodilka,summary:'Каталог холодильного оборудования и комплектующих'},
  randweelore:{theme:'wheel',image:wheelArt,summary:'Мини-приложение для случайного выбора'},
  xplore:{theme:'xplore',image:xploreArt,summary:'Мини-приложение для развития навыков'},
};
const featuredOrder=Object.keys(featured);
const showcaseCovers:Record<string,{src:string;width:number;height:number}> = {
  amoreterno:{src:amoreternoCover,width:1100,height:560},
  holodilka:{src:holodilkaCover,width:1100,height:724},
  randweelore:{src:wheelCover,width:822,height:850},
  xplore:{src:xploreCover,width:1100,height:721},
};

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
      width={1100} height={733} draggable={false}/>
  </PointerArtwork>;
}
function CaseMedia({project,hero=false}:{project:PortfolioProject;hero?:boolean}) {
  const slug=projectSlug(project);
  const cover=showcaseCovers[slug];
  const image=hero?featured[slug]?.image:cover?.src;
  if(image) return <img className="interior-case-image" src={image}
    alt="" width={hero?1536:cover.width} height={hero?1024:cover.height} loading={hero?'eager':'lazy'} decoding="async"/>;
  return <div className="interior-case-placeholder" aria-hidden="true"><Layers size={72} strokeWidth={1.2}/></div>;
}

function CaseTile({project}:{project:PortfolioProject}) {
  const slug=projectSlug(project);
  const tile=featured[slug];
  return <a className="interior-case-tile" href={'/portfolio/'+slug} data-case-theme={tile?.theme||'default'}>
    <div className="interior-case-copy"><h2>{slug==='randweelore'&&project.title==='Крутика! · RANDWEELORE'
      ? <>Крутика!<br/><span className="portfolio-wheel-name">RANDWEELORE</span></>:project.title}</h2>
      <p>{tile?.summary??project.description}</p><span className="interior-case-arrow" aria-hidden="true"><ArrowRight size={20}/></span></div>
    <div className="interior-case-art" aria-hidden="true"><CaseMedia project={project}/></div>
  </a>;
}

export function PortfolioPage({contacts}:{contacts:Record<string,string>}) {
  const [items,setItems]=useState<PortfolioProject[]>([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [category,setCategory]=useState('Все проекты');
  const slug=location.pathname.split('/')[2];
  const project=items.find(item=>projectSlug(item)===slug);
  const real=items.filter(item=>!item.concept).sort((left,right)=>caseOrder(left)-caseOrder(right));
  const categories=[...new Set(['Все проекты','Сайты','Mini Apps','CRM',...real.map(categoryName)])];
  const filtered=category==='Все проекты'?real:real.filter(item=>categoryName(item)===category);
  const botAddress=projectUrl(project?.url);
  const wheel=botAddress?.hostname==='t.me'&&botAddress.pathname==='/randweelore_bot';

  function load() {
    setLoading(true);setError('');
    fetch('/api/content').then(async response=>{
      if(!response.ok)throw Error('Не удалось загрузить проекты');
      return response.json();
    }).then(data=>setItems(portfolioItems(data.projects))).catch(error=>setError(error.message)).finally(()=>setLoading(false));
  }
  useEffect(load,[]);
  const feedback=loading?<p role="status">Загружаем портфолио…</p>:error?<div role="alert"><p>{error}</p>
    <button type="button" className="interior-primary" onClick={load}>Повторить</button></div>:null;

  return <main className={`interior-page portfolio-interior${slug?'':' portfolio-showcase'}`} id="main">
    {!slug&&<>
      <InteriorHero title="Портфолио"
        description={<p>Реальные проекты для бизнеса: сайты, Mini Apps, CRM и интеграции, которые решают задачи и помогают достигать бизнес-целей.</p>}
        action={<a href="/contacts#request" className="interior-primary">Обсудить проект <ArrowRight size={18} aria-hidden="true"/></a>}
        art={<PortfolioGlass/>}/>
      <div className="interior-wrap portfolio-features">
        {features.map(({Icon,title,text},index)=><Reveal key={title} delay={index*65}>
          <span className="interior-icon"><Icon size={22} aria-hidden="true"/></span><div><strong>{title}</strong><p>{text}</p></div>
        </Reveal>)}
      </div>
      <section className="interior-wrap portfolio-projects" id="portfolio-cases" aria-label="Проекты OVERTAKE">
        {feedback||<>
          <div className="portfolio-filter" aria-label="Категории портфолио">
            {categories.map(item=><button key={item} type="button" aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}</button>)}
          </div>
          {filtered.length?<div className="interior-case-grid" data-filtered={category!=='Все проекты'}>
            {filtered.map((item,index)=><Reveal className="interior-case-reveal" key={projectSlug(item)} delay={Math.min(index,3)*75}><CaseTile project={item}/></Reveal>)}
          </div>:<p>В этой категории пока нет опубликованных проектов.</p>}
        </>}
      </section>
      <InteriorCTA title="Есть задача?" description="Расскажите о своём проекте. Подберём решение и оценим сроки."
        href="/contacts#request" art={<PointerArtwork className="portfolio-cta-arrow">
          <img src={arrowArt} alt="" width={900} height={602} loading="lazy" decoding="async" draggable={false}/>
        </PointerArtwork>}/>
    </>}
    {slug&&(feedback?<div className="interior-wrap interior-case-status">{feedback}</div>:project?<>
      <div className="interior-wrap case-detail-top"><a className="interior-back" href="/portfolio"><ArrowLeft size={18} aria-hidden="true"/>Все проекты</a></div>
      <div className="case-detail-stage" data-case-theme={featured[slug]?.theme||'default'}>
        <InteriorHero label={project.concept?'Дизайн-концепция':categoryName(project)} title={wheel?project.title.split(' · ')[0]:project.title}
          description={<p>{project.description}</p>} action={!project.concept?<ProjectSiteLink project={project} full/>:undefined}
          art={<CaseMedia project={project} hero/>}/>
      </div>
      <div className="interior-wrap case-detail-body">
        {!project.concept&&<CaseReview url={project.url}/>}
        {(project.task||project.result||project.technologies)&&<div className="case-review-notes">
          {project.task&&<section><h2>Задача</h2><p>{project.task}</p></section>}
          {project.result&&<section><h2>Что получилось</h2><p>{project.result}</p></section>}
          {project.technologies&&<section><h2>Технологии</h2><div className="case-technologies">{project.technologies.split(',').map(item=><span key={item}><Check size={14} aria-hidden="true"/>{item.trim()}</span>)}</div></section>}
        </div>}
      </div>
      <InteriorCTA title="Есть похожая задача?" description="Расскажите, какую задачу должен решить ваш продукт."/>
      <div className="interior-wrap"><LeadSection contacts={contacts} heading="Обсудим ваш проект"/></div>
    </>:<div className="interior-wrap interior-case-status"><h1>Проект не найден</h1><a className="interior-primary" href="/portfolio">Открыть портфолио</a></div>)}
  </main>;
}
