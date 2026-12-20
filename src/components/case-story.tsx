import {useState,useRef} from 'react';
import {ArrowLeft,ArrowRight,Monitor,Smartphone,Plus,MapPin,Search,Palette,Images,Send,SlidersHorizontal} from 'lucide-react';
import {projectSlug,type PortfolioProject} from '../lib/portfolio';
import macbook from '../assets/portfolio-showcase/device-macbook.webp';
import {PortfolioDevice,portfolioFrames} from './portfolio-device';
import {ProjectSiteLink} from './live-projects';
import {reviews} from './case-review';
import {tours} from './case-screens';
import './case-story.css';
import './case-detail.css';

type Story = {lead:string; color:string; review:typeof reviews['amoreterno.ru']};
export const storyData:Record<string,Story>={
  'pskovskiy-holod':{color:'#197fc3',lead:'Подбор, монтаж и обслуживание холодильного оборудования для магазинов, общепита и пищевых производств.',review:{
    goal:'Показать, какое оборудование подходит для хранения, выкладки или продажи продуктов, и дать возможность запросить подбор под конкретную площадку.',
    path:['Выбрать тип оборудования','Узнать о центре','Запросить подбор'],
    features:[
      {Icon:Search,title:'Продукция по назначению',text:'Холодильные камеры, витрины и горки собраны отдельно. У каждой категории есть описание задач, для которых она подходит.'},
      {Icon:SlidersHorizontal,title:'Монтаж и обслуживание',text:'Сайт знакомит с сервисным центром и описывает услуги после подбора оборудования.'},
      {Icon:Send,title:'Запрос на подбор',text:'Из карточки категории можно перейти к заявке и описать, какое оборудование нужно.'},
    ]}},
  'medny-kaper':{color:'#ca7448',lead:'Сайт специалиста по ремонту и обслуживанию профессиональных кофемашин и кофемолок. В центре внимания диагностика, согласование работ и прямой контакт.',review:{
    goal:'Помочь владельцу кофейни быстро понять, с какой техникой работает специалист и куда обратиться, если оборудование дало сбой или пора провести ТО.',
    path:['Выбрать услугу','Уточнить условия','Связаться со специалистом'],
    features:[
      {Icon:Search,title:'Диагностика',text:'Отдельный раздел объясняет, как специалист находит причину неисправности.'},
      {Icon:SlidersHorizontal,title:'Вопросы мастеру',text:'Ответы на частые вопросы помогают подготовиться к разговору со специалистом.'},
      {Icon:Send,title:'Прямой контакт',text:'На первом экране доступны звонок и переход в Telegram.'},
    ]}},
  amoreterno:{color:'#b57b87',lead:'От первого знакомства со студией до ответа на приглашение. Пара выбирает дизайн, а гости получают программу свадьбы и маршрут по одной ссылке.',review:{...reviews['amoreterno.ru'],features:[...reviews['amoreterno.ru'].features.slice(0,3),{Icon:Send,title:'Ответ на приглашение',text:'Гость может подтвердить участие в форме внутри приглашения.'}]}},
  holodilka:{color:'#0087bd',lead:'Холодильное оборудование и комплектующие для бизнеса. Деталь можно найти по артикулу или коду 1С, а совместимость уточнить у специалиста.',review:{...reviews['holodilka60.ru'],features:[reviews['holodilka60.ru'].features[0],{Icon:Search,title:'Карточка товара',text:'Фотография, название и артикул помогают сверить выбранную деталь.'},{Icon:Send,title:'Помощь с подбором',text:'В форме можно указать модель оборудования и описать задачу.'},{Icon:SlidersHorizontal,title:'Услуги для бизнеса',text:'Отдельный раздел знакомит с услугами по монтажу и обслуживанию оборудования.'}]}},
  randweelore:{color:'#9155cd',lead:'Что посмотреть вечером или кто ходит первым? Добавьте варианты, запустите колесо и поделитесь результатом в чате.',review:{...reviews['t.me/randweelore_bot'],features:[reviews['t.me/randweelore_bot'].features[0],{Icon:Send,title:'Результат вращения',text:'После остановки колеса можно отправить выпавший вариант в чат или повторить выбор.'}]}},
  xplore:{color:'#405cda',lead:'Практика становится видимой. Пользователь выбирает навык, отмечает выполненные действия и видит, сколько времени посвятил цели за неделю.',review:{...reviews['t.me/xplore_app_bot'],features:[{Icon:Images,title:'Область развития',text:'Пользователь выбирает категорию и даёт своему направлению название.'},{Icon:Palette,title:'Первый навык',text:'Внутри направления можно указать, что именно хочется освоить. Например, в веб-дизайне — типографику.'}]}},
  'motor-pskov':{color:'#ba434d',lead:'Масла, фильтры и автохимия в Пскове. Водитель подбирает товар, уточняет наличие и выбирает удобную точку на карте.',review:{
    goal:'Связать поиск запчастей и расходников с поездкой в магазин или сервис. Одни покупатели знают точное название, другие подбирают товар по характеристикам.',
    path:['Подобрать товар','Найти магазин','Посмотреть услуги СТО'],
    features:[
      {Icon:Search,title:'Поиск по названию',text:'Для повторной покупки можно сразу ввести знакомое название в каталоге.'},
      {Icon:SlidersHorizontal,title:'Фильтры каталога',text:'Когда марка ещё не выбрана, характеристики помогают сузить список подходящих товаров.'},
      {Icon:MapPin,title:'Точки на карте',text:'На одной карте собраны магазины масел, станции обслуживания и автомойки. Можно выбрать точку по задаче и адресу.'},
      {Icon:Send,title:'Услуги СТО',text:'Перед визитом можно посмотреть перечень работ и цены на обслуживание.'},
    ]}},
  'shariki-pskov':{color:'#bd649b',lead:'Витрина шаров и праздничных композиций. Фотографии работ и палитра помогают представить оформление ещё до разговора с декоратором.',review:{
    goal:'Помочь заказчику объяснить идею праздника, даже если он пока знает только повод и любимые цвета.',
    path:['Выбрать оформление','Посмотреть работы','Обсудить идею'],
    features:[
      {Icon:Search,title:'Выбор оформления',text:'Знакомство со студией начинается с выбора между отдельными шарами, композициями и декором для площадки.'},
      {Icon:Images,title:'Галерея работ',text:'По фотографиям проще оценить масштаб композиций и представить их в своём пространстве.'},
      {Icon:Palette,title:'Знакомство со студией',text:'На первом экране можно выбрать оформление или перейти к каталогу.'},
      {Icon:Send,title:'Обсуждение идеи',text:'От понравившегося примера можно перейти к разговору со студией и уточнить детали праздника.'},
    ]}},
};



function Device({slug}:{slug:string}) {
  const shot=tours[slug]?.screens[0];
  if (!shot) return null;
  if (!shot.desktop) return <PortfolioDevice detailed eager index={portfolioFrames.findIndex(f=>f.slug===slug)}/>;
  return <div className="portfolio-device portfolio-photo-device" data-device="laptop" aria-hidden="true">
    <img className="portfolio-photo-body" src={macbook} alt=""/>
    <div className="portfolio-photo-display"><img src={shot.desktop} alt=""/></div>
  </div>;
}

export function CaseStory({project,slug,next,nextArt}:{nextArt:React.ReactNode;project:PortfolioProject;slug:string;next:PortfolioProject}) {
  const {lead,color,review}=storyData[slug];
  const {solution,screens,features,journey}=tours[slug];
  const [index,setIndex]=useState(0);
  const [open,setOpen]=useState(0);
  const touch=useRef<number|null>(null);
  const gallery=useRef<HTMLElement>(null);
  const slide=screens[index];
  const multiple=screens.length>1;
  const Format=slide.desktop?Monitor:Smartphone;
  const move=(by:number)=>setIndex(i=>(i+by+screens.length)%screens.length);
  const show=(i:number)=>{
    setIndex(i);
    gallery.current?.focus({preventScroll:true});
    gallery.current?.scrollIntoView({block:'center'});
  };
  return <article className="story case-tour" style={{'--tint':color} as React.CSSProperties}>
    <header className="story-head">
      <CaseThreads slug={slug}/>
      <div className="interior-wrap">
        <a className="tour-back" href="/portfolio#portfolio-cases"><ArrowLeft size={18}/>Все проекты</a>
        <div className="story-grid">
          <div>
            <h1>{project.title.split(' · ')[0]}</h1><p>{lead}</p>
            <ProjectSiteLink project={project} full textOnly/>
          </div>
          <div className="tour-model"><Device slug={slug}/></div>
        </div>
      </div>
    </header>
    <div className="interior-wrap tour-body">
      <CaseThreads slug={slug} lower/>
      <div className="tour-brief">
        <section><h2>Задача</h2><p>{review.goal}</p></section>
        <section><h2>Решение</h2><p>{solution}</p></section>
        <section><h2>Формат</h2><strong><Format/>{slide.desktop?'Сайт':'Telegram Mini App'}</strong></section>
      </div>
      <section ref={gallery} className="tour-gallery" aria-label="Экраны проекта" tabIndex={multiple?0:-1}
        onKeyDown={e=>{
          if(multiple && ['ArrowLeft','ArrowRight'].includes(e.key)){
            e.preventDefault();move(e.key==='ArrowRight'?1:-1);
          }
        }}
        onTouchStart={e=>{touch.current=e.touches[0].clientX}}
        onTouchEnd={e=>{
          if(touch.current===null)return;
          const dx=e.changedTouches[0].clientX-touch.current;
          if(multiple && Math.abs(dx)>50)move(dx<0?1:-1);
          touch.current=null;
        }}>
        <div className="tour-pair">
          {slide.desktop&&<img className="tour-wide" src={slide.desktop} alt={slide.title+' на компьютере'}/>}
          <img className="tour-mobile" src={slide.mobile} alt={slide.title+' на телефоне'}/>
        </div>
        <h2 aria-live="polite">{slide.title}</h2>
        {multiple&&<div className="tour-controls">
          <button aria-label="Предыдущий экран" onClick={()=>move(-1)}><ArrowLeft/></button>
          {screens.map((s,i)=><button key={s.title} aria-label={s.title} aria-pressed={i===index} onClick={()=>setIndex(i)}/>)}
          <button aria-label="Следующий экран" onClick={()=>move(1)}><ArrowRight/></button>
        </div>}
      </section>
      <div className="tour-features">
        {features.map((n,i)=>{
          const {Icon,title,text}=review.features[i];
          const url=n?screens[n].url:undefined;
          return <section key={title}>
            <h3><button aria-expanded={open===i} onClick={()=>setOpen(open===i?-1:i)}><Icon/>{title}<Plus/></button></h3>
            {open===i&&<div><p>{text}</p>
              {url?<a href={url} target="_blank" rel="noopener noreferrer">Открыть раздел</a>:
                <button onClick={()=>show(n)}>Посмотреть экран</button>}
            </div>}
          </section>;
        })}
      </div>
      <section className="tour-path"><h2>Путь пользователя</h2>
        <ol>{review.path.map((step,i)=>{
          const n=journey[i];
          return <li key={step}>{n==='contact'?<a href="#contacts">{step}</a>:
            n!==undefined?<a href={screens[n].url} target="_blank" rel="noopener noreferrer">{step}</a>:step}</li>;
        })}</ol>
      </section>
      {next!==project&&<a className="tour-next" href={'/portfolio/'+projectSlug(next)}>
        {nextArt}
        <div className="next-caption">Следующий проект<strong>{next.title}</strong></div>
        <span className="next-action">Открыть проект <ArrowRight size={20} aria-hidden="true"/></span>
      </a>}
    </div>
  </article>;
}
const threadPaths:Record<string,string>={
  amoreterno:'M-40 354 C310 560 535 472 689 264 S1035 31 1250 189',
  holodilka:'M-40 420 C330 348 460 570 650 357 S860 80 1250 143',
  'motor-pskov':'M-40 480 C295 356 523 528 690 280 S960 302 1250 58',
  'shariki-pskov':'M-40 351 C210 513 550 530 647 263 C772 -70 1010 485 1250 142',
  'pskovskiy-holod':'M-40 404 Q444 547 641 339 T1250 92',
  'medny-kaper':'M-40 470 C472 292 610 580 783 285 S1105 98 1250 234',
  randweelore:'M-40 412 C655 628 1154 15 796 135 C514 230 765 579 1250 359',
  xplore:'M-40 485 C410 316 452 616 705 303 S943 345 1250 56'
};

function CaseThreads({slug,lower=false}:{slug:string;lower?:boolean}){
  const id='threads-'+slug+(lower?'-lower':'');
  const d=threadPaths[slug];
  return <svg className="case-threads" aria-hidden="true" viewBox="0 0 1200 500" preserveAspectRatio="none" fill="none">
    <defs><linearGradient id={id}>
      <stop stopColor="#9777ff" stopOpacity="0"/><stop offset=".36" stopColor="#9b93ff"/>
      <stop offset=".62" stopColor="#5cffff"/><stop offset=".91" stopColor="var(--tint)"/>
      <stop offset="1" stopColor="#46dbff" stopOpacity=".2"/>
    </linearGradient></defs>
    <g stroke={'url(#'+id+')'}>
      <path d={d} strokeWidth="26" opacity=".55" style={{filter:'blur(13px)'}}/>
      {[-19,-10,-4,0,3,11,22].map(y=><path key={y} d={d} transform={'translate(0 '+y+')'}
        vectorEffect="non-scaling-stroke" strokeWidth={y?0.85:1.6} opacity={1/(1+Math.abs(y)*.18)}/>)}
    </g>
  </svg>
}
