import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,Layers,MousePointer2,Target} from 'lucide-react';
import {portfolioItems,projectSlug,type PortfolioProject} from '../lib/portfolio';
import {ProjectSiteLink,casePreviews} from './live-projects';
import {projectUrl} from '../lib/project-url';
import {LeadSection} from './lead-section';
import {Reveal} from './reveal';
import {CaseReview} from './case-review';
import {InteriorCTA,InteriorHero} from './interior-stage';
import {getBotScreens} from './bot-case-media';
import sculpture from '../assets/hero-sculpture.png';
import stack from '../assets/studio-interface-stack.webp';
import amoreterno from '../assets/redesign-work-amoreterno.webp';
import holodilka from '../assets/redesign-work-holodilka.webp';

const features=[
  {Icon:Layers,title:'Разные направления',text:'Сайты, Mini Apps, CRM и интеграции.'},
  {Icon:Target,title:'Реальные задачи',text:'Собираем каталог, упрощаем выбор, помогаем вести работу.'},
  {Icon:MousePointer2,title:'Готовые продукты',text:'Откройте кейс и попробуйте сайт или приложение.'},
];
const featured:Record<string,{theme:string;image?:string}> = {
  amoreterno:{theme:'amoreterno',image:amoreterno},
  holodilka:{theme:'holodilka',image:holodilka},
  randweelore:{theme:'wheel'},
  xplore:{theme:'xplore'},
};

function categoryName(project:PortfolioProject) {
  return projectUrl(project.url)?.hostname==='t.me'?'Mini Apps':project.category;
}

function CaseMedia({project,hero=false}:{project:PortfolioProject;hero?:boolean}) {
  const url=projectUrl(project.url);
  const screenshots=url&&getBotScreens(url);
  const image=featured[projectSlug(project)]?.image||project.image||(url&&casePreviews[url.hostname]);
  if(screenshots) return <div className="interior-case-phones">{screenshots.map((shot,index)=>
    <div className="interior-case-phone" key={shot.src} data-phone={index}>
      <img src={shot.src} alt={hero?shot.alt:''} loading={hero?'eager':'lazy'} decoding="async"/>
    </div>)}</div>;
  if(image) return <div className="interior-case-browser"><img src={image}
    alt={hero?'Интерфейс проекта '+project.title:''} loading={hero?'eager':'lazy'} decoding="async"/></div>;
  return <div className="interior-case-placeholder" aria-hidden="true"><Layers size={72} strokeWidth={1.2}/></div>;
}

function CaseTile({project}:{project:PortfolioProject}) {
  const slug=projectSlug(project);
  return <a className="interior-case-tile" href={'/portfolio/'+slug} data-case-theme={featured[slug]?.theme||'default'}>
    <div className="interior-case-copy"><span>{categoryName(project)}</span><h2>{project.title}</h2>
      <p>{project.description}</p><span className="interior-case-arrow" aria-hidden="true"><ArrowRight size={20}/></span></div>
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
  const real=items.filter(item=>!item.concept);
  const categories=['Все проекты',...new Set(real.map(categoryName))];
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

  return <main className="interior-page portfolio-interior" id="main">
    {!slug&&<>
      <InteriorHero label="Наши работы" title="Портфолио"
        description={<p>Реальные проекты для бизнеса. Посмотрите, какие задачи мы решили и как устроены готовые сайты и приложения.</p>}
        action={<a href="#portfolio-cases" className="interior-primary">Смотреть проекты <ArrowRight size={18} aria-hidden="true"/></a>}
        art={<img className="portfolio-stack" src={stack} alt="" width={560} height={430} decoding="async"/>}/>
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
      <InteriorCTA title="Есть задача?" description="Расскажите о своём проекте. Подберём решение и оценим сроки." art={sculpture}/>
      <div className="interior-wrap"><LeadSection contacts={contacts} heading="Обсудим похожий проект"/></div>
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
      <InteriorCTA title="Есть похожая задача?" description="Расскажите, какую задачу должен решить ваш продукт." art={sculpture}/>
      <div className="interior-wrap"><LeadSection contacts={contacts} heading="Обсудим ваш проект"/></div>
    </>:<div className="interior-wrap interior-case-status"><h1>Проект не найден</h1><a className="interior-primary" href="/portfolio">Открыть портфолио</a></div>)}
  </main>;
}
