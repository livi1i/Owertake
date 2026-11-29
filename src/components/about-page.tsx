import {useState} from 'react';
import {AppWindow,ArrowRight,Bot,Code2,Headphones,Layers,Link2,Monitor,MousePointer2,Rocket,Search,Target,Workflow} from 'lucide-react';
import {InteriorCTA,InteriorHero} from './interior-stage';
import {LeadSection} from './lead-section';
import {Reveal} from './reveal';
import companyArt from '../assets/interior-v2/company.webp';

const stages=[
  {Icon:Search,title:'Погружаемся',text:'Выясняем, кому нужен продукт, какие задачи он должен решать и как проверить результат.'},
  {Icon:MousePointer2,title:'Проектируем',text:'Собираем сценарии, структуру и дизайн. Согласовываем их до начала разработки.'},
  {Icon:Code2,title:'Разрабатываем',text:'Собираем продукт, подключаем интеграции и проверяем ключевые сценарии.'},
  {Icon:Rocket,title:'Запускаем',text:'Публикуем проект, передаём доступы и помогаем команде освоить продукт.'},
];
const principles=[
  {Icon:Target,title:'Фокус на бизнесе',text:'Начинаем с задачи клиента и результата, который он сможет проверить.'},
  {Icon:Monitor,title:'Продуманный дизайн',text:'Помогаем посетителю быстро найти нужное и выполнить действие.'},
  {Icon:Layers,title:'Прозрачность',text:'Согласовываем объём работ, сроки и стоимость до запуска.'},
  {Icon:Headphones,title:'Поддержка после запуска',text:'Помогаем с размещением, обновлениями и развитием продукта.'},
];
const parts=[
  {Icon:AppWindow,title:'Сайт',text:'Принимает обращения, показывает каталог или позволяет оформить заказ.'},
  {Icon:Workflow,title:'CRM',text:'Собирает контакты и переписку, помогает распределять заявки и вести сделки.'},
  {Icon:Bot,title:'Telegram и Mini Apps',text:'Дают клиентам привычный способ связаться, записаться или получить статус заказа.'},
  {Icon:Link2,title:'Интеграции',text:'Связывают сайт, CRM и уведомления, чтобы команда работала с одними и теми же данными.'},
];

export function AboutPage({contacts}:{contacts:Record<string,string>}) {
  const [selected,setSelected]=useState(0);
  const part=parts[selected];
  return <main id="main" className="interior-page company-interior">
    <InteriorHero label="О компании" title="Цифровые продукты под задачи бизнеса"
      description={<p>Проектируем сайты, CRM и Telegram-приложения. Объединяем их там, где это упрощает работу команды или путь клиента.</p>}
      action={<a className="interior-primary" href="#request">Обсудить проект <ArrowRight size={18} aria-hidden="true"/></a>}
      art={<img className="company-hero-image" src={companyArt} alt="" width={1536} height={1024} fetchPriority="high" decoding="async"/>}/>
    <Reveal className="interior-wrap">
      <section className="company-process" aria-labelledby="company-process-title">
        <h2 id="company-process-title">Как мы создаём продукты</h2>
        <ol>{stages.map(({Icon,title,text},index)=><li key={title}><Reveal delay={index*105}>
          <span className="interior-icon"><Icon size={23} aria-hidden="true"/></span>
          <h3>{title}</h3><p>{text}</p>
        </Reveal></li>)}</ol>
      </section>
    </Reveal>
    <section className="interior-wrap company-system" aria-labelledby="company-system-title">
      <Reveal><h2 id="company-system-title">Что объединяем в одном проекте</h2>
        <p>Сайт принимает заявку, CRM сохраняет историю общения, а Telegram уведомляет команду. Выберите часть системы и посмотрите, за что она отвечает.</p>
        <a className="interior-primary" href="/services">Продукты и решения <ArrowRight size={18} aria-hidden="true"/></a></Reveal>
      <Reveal className="company-parts" delay={100}>
        <div className="company-part-controls" role="group" aria-label="Части системы">
          {parts.map(({Icon,title},index)=><button key={title} type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}>
            <Icon size={21} aria-hidden="true"/>{title}
          </button>)}
        </div>
        <div className="company-part-detail" aria-live="polite">
          <div className="company-part-copy" key={part.title}><h3>{part.title}</h3><p>{part.text}</p></div>
        </div>
      </Reveal>
    </section>
    <section className="interior-wrap company-approach" aria-labelledby="company-approach-title">
      <Reveal><h2 id="company-approach-title">Подход OVERTAKE</h2><p>Вы обсуждаете задачу с командой, которая ведёт проект.</p></Reveal>
      <div className="company-principle-grid">
        {principles.map(({Icon,title,text},index)=><Reveal key={title} delay={index*60}>
          <article><Icon size={26} aria-hidden="true"/><h3>{title}</h3><p>{text}</p></article>
        </Reveal>)}
      </div>
    </section>
    <InteriorCTA title="Обсудим вашу задачу?" description="Подберём решение и оценим реализацию."/>
    <div className="interior-wrap"><LeadSection contacts={contacts}/></div>
  </main>;
}
