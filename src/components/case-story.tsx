import {useState} from 'react';
import {ArrowLeft,ArrowRight,Plus,MapPin,Search,Palette,Images,Send,SlidersHorizontal} from 'lucide-react';
import {projectSlug,type PortfolioProject} from '../lib/portfolio';
import {portfolioFrames} from './portfolio-device';
import {ProjectSiteLink} from './live-projects';
import {reviews} from './case-review';
import {Reveal} from './reveal';
import './case-story.css';

type Story = {label:string; lead:string; color:string; review:typeof reviews['amoreterno.ru']};
export const storyData:Record<string,Story>={
  amoreterno:{label:'Свадебные приглашения',color:'#b57b87',lead:'От первого знакомства со студией до ответа на приглашение. Пара выбирает дизайн, а гости получают программу свадьбы и маршрут по одной ссылке.',review:reviews['amoreterno.ru']},
  holodilka:{label:'Каталог оборудования',color:'#0087bd',lead:'Холодильное оборудование и комплектующие для бизнеса. Деталь можно найти по артикулу или коду 1С, а совместимость уточнить у специалиста.',review:reviews['holodilka60.ru']},
  randweelore:{label:'Telegram Mini App · RANDWEELORE',color:'#9155cd',lead:'Что посмотреть вечером или кто ходит первым? Добавьте варианты, запустите колесо и поделитесь результатом в чате.',review:reviews['t.me/randweelore_bot']},
  xplore:{label:'Telegram Mini App · Трекер навыков',color:'#405cda',lead:'Практика становится видимой. Пользователь выбирает навык, отмечает выполненные действия и видит, сколько времени посвятил цели за неделю.',review:reviews['t.me/xplore_app_bot']},
  'motor-pskov':{label:'Автотовары и сервис',color:'#ba434d',lead:'Масла, фильтры и автохимия в Пскове. Водитель подбирает товар, уточняет наличие и выбирает удобную точку на карте.',review:{
    goal:'Связать поиск запчастей и расходников с поездкой в магазин или сервис. Одни покупатели знают точное название, другие подбирают товар по характеристикам.',
    path:['Задать параметры','Выбрать товар','Уточнить наличие'],
    features:[
      {Icon:Search,title:'Поиск по названию',text:'Для повторной покупки можно сразу ввести знакомое название в каталоге.'},
      {Icon:SlidersHorizontal,title:'Фильтры каталога',text:'Когда марка ещё не выбрана, характеристики помогают сузить список подходящих товаров.'},
      {Icon:MapPin,title:'Точки на карте',text:'На одной карте собраны магазины масел, станции обслуживания и автомойки. Можно выбрать точку по задаче и адресу.'},
      {Icon:Send,title:'Связь с магазином',text:'Перед поездкой покупатель может написать продавцу и уточнить наличие выбранной позиции.'},
    ]}},
  'shariki-pskov':{label:'Студия праздничного декора',color:'#bd649b',lead:'Витрина шаров и праздничных композиций. Фотографии работ и палитра помогают представить оформление ещё до разговора с декоратором.',review:{
    goal:'Помочь заказчику объяснить идею праздника, даже если он пока знает только повод и любимые цвета.',
    path:['Выбрать оформление','Посмотреть работы','Обсудить идею'],
    features:[
      {Icon:Search,title:'Выбор оформления',text:'Знакомство со студией начинается с выбора между отдельными шарами, композициями и декором для площадки.'},
      {Icon:Images,title:'Галерея работ',text:'По фотографиям проще оценить масштаб композиций и представить их в своём пространстве.'},
      {Icon:Palette,title:'Палитра праздника',text:'Образцы оттенков помогают подобрать сочетание цветов и объяснить свой выбор декоратору.'},
      {Icon:Send,title:'Обсуждение идеи',text:'От понравившегося примера можно перейти к разговору со студией и уточнить детали праздника.'},
    ]}},
};

export function CaseStory({project,slug,next,paused,cover}:{project:PortfolioProject;slug:string;next:PortfolioProject;paused:boolean;cover:string}) {
  const {label,lead,color,review}=storyData[slug];
  const frames=portfolioFrames.filter(frame=>frame.slug===slug);
  const [screen,setScreen]=useState(0);
  const [open,setOpen]=useState(0);
  const frame=frames[screen];
  return <article className="story" data-paused={paused} data-story={slug} style={{'--tint':color} as React.CSSProperties}>
    <header className="story-head">
      <div className="interior-wrap">
        <a href="/portfolio"><ArrowLeft size={18}/>Все проекты</a>
        <div className="story-grid">
          <div><span className="story-label">{label}</span>
            <h1>{project.title.split(' · ')[0]}</h1><p>{lead}</p>
            <ProjectSiteLink project={project} full/>
          </div>
          <img className="story-art" src={cover} alt=""/>
        </div>
      </div>
    </header>
    <div className="interior-wrap story-body">
      <Reveal><section className="story-goal"><h2>Задача</h2><p>{project.task||review.goal}</p></section></Reveal>
      <section className="story-grid story-tour">
        <div className="story-screen" data-device={frame.type}>
          <a href={frame.screen} target="_blank" rel="noopener noreferrer" aria-label="Открыть экран в полном размере в новой вкладке"><img key={frame.screen} src={frame.screen} alt={frame.label}/></a>
          {frames.length>1&&<button onClick={()=>setScreen((screen+1)%frames.length)}>Другой экран <ArrowRight size={17}/></button>}
        </div>
        <div><h2>Как это работает</h2>
          {review.features.map(({Icon,title,text},i)=><div className="story-row" key={title}>
            <button aria-expanded={open===i} aria-controls={'feature-'+i} onClick={()=>setOpen(open===i?-1:i)}>
              <Icon size={22}/>{title}<Plus size={20}/>
            </button>
            <div id={'feature-'+i} aria-hidden={open!==i}><p>{text}</p></div>
          </div>)}
        </div>
      </section>
      <Reveal><section className="story-path"><h2>Путь пользователя</h2>
        <ol>{review.path.map(step=><li key={step}>{step}<ArrowRight/></li>)}</ol>
        {project.result&&<p>{project.result}</p>}
        {project.technologies&&<p>Технологии · {project.technologies}</p>}
      </section></Reveal>
      {next!==project&&<a className="story-next" href={'/portfolio/'+projectSlug(next)}>Следующий проект <strong>{next.title}</strong><ArrowRight/></a>}
    </div>
  </article>;
}
