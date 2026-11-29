import {AppWindow,ArrowRight,Bot,Code2,Headphones,Layers,Link2,Monitor,MousePointer2,Rocket,Search,Target,Workflow} from 'lucide-react';
import {ArchiveBackground} from './archive-background';
import {InteriorCTA,InteriorHero} from './interior-stage';
import {LeadSection} from './lead-section';
import {Reveal} from './reveal';
import sites from '../assets/redesign-sites.webp';
import crm from '../assets/redesign-crm.webp';
import apps from '../assets/redesign-bots.webp';
import integrations from '../assets/redesign-integrations.webp';

const stages = [
  {Icon:Search, title:'Погружаемся', text:'Изучаем задачи, аудиторию и процессы. Согласовываем ожидаемый результат.'},
  {Icon:MousePointer2, title:'Проектируем', text:'Продумываем структуру, пользовательские сценарии и дизайн.'},
  {Icon:Code2, title:'Разрабатываем', text:'Собираем продукт, подключаем интеграции и проверяем ключевые сценарии.'},
  {Icon:Rocket, title:'Запускаем', text:'Публикуем проект, передаём доступы и помогаем команде освоить продукт.'},
];
const principles = [
  {Icon:Target,title:'Фокус на бизнесе',text:'Сначала определяем, что продукт должен сделать для клиентов и команды.'},
  {Icon:Monitor,title:'Продуманный дизайн',text:'Проектируем интерфейсы, в которых легко найти нужное и выполнить задачу.'},
  {Icon:Layers,title:'Прозрачность',text:'Фиксируем состав работ, сроки и стоимость. Ключевые решения согласовываем по ходу проекта.'},
  {Icon:Headphones,title:'Поддержка после запуска',text:'Помогаем с размещением, обновлениями, исправлениями и развитием продукта.'},
];
const parts = [
  {Icon:AppWindow,title:'Сайт',image:sites},
  {Icon:Workflow,title:'CRM',image:crm},
  {Icon:Bot,title:'Telegram и Mini Apps',image:apps},
  {Icon:Link2,title:'Интеграции',image:integrations},
];

function ProductScene({compact=false}:{compact?:boolean}) {
  return <div className={'company-scene'+(compact?' company-scene-compact':'')} aria-hidden="true">
    {parts.map(({Icon,title,image})=><div className="company-scene-piece" key={title}>
      <span><Icon size={16}/>{title}</span><img src={image} alt="" width={300} height={160} decoding="async" loading={compact?'lazy':'eager'}/>
    </div>)}
  </div>;
}

export function AboutPage({contacts}:{contacts:Record<string,string>}) {
  return <main id="main" className="interior-page company-interior">
    <InteriorHero label="Цифровое агентство OVERTAKE" title="О компании"
      description={<><h2>Создаём цифровые продукты под задачи бизнеса</h2><p>Разрабатываем сайты, CRM-системы, Telegram-боты и Mini Apps. Связываем инструменты между собой, чтобы команда меньше времени тратила на ручную работу.</p></>}
      action={<a className="interior-primary" href="#request">Обсудить проект <ArrowRight size={18} aria-hidden="true"/></a>}
      art={<ProductScene/>}/>
    <Reveal className="interior-wrap">
      <section className="company-process" aria-labelledby="company-process-title">
        <ArchiveBackground variant="contact"/>
        <h2 id="company-process-title">Как мы создаём продукты</h2>
        <ol>{stages.map(({Icon,title,text},index)=><li key={title}><Reveal delay={index*95}>
          <span className="interior-icon"><Icon size={23} aria-hidden="true"/></span>
          <h3>{title}</h3><p>{text}</p>
        </Reveal></li>)}</ol>
      </section>
    </Reveal>
    <section className="interior-wrap company-system" aria-labelledby="company-system-title">
      <Reveal><h2 id="company-system-title">Что объединяем в одном проекте</h2>
        <p>Сайт помогает получить заявку, CRM сохраняет историю общения, а Telegram отправляет уведомления команде. Подбираем состав продукта под ваш процесс.</p>
        <a className="interior-primary" href="/services">Продукты и решения <ArrowRight size={18} aria-hidden="true"/></a></Reveal>
      <Reveal delay={100}><ProductScene compact/></Reveal>
    </section>
    <section className="interior-wrap company-approach" aria-labelledby="company-approach-title">
      <Reveal><h2 id="company-approach-title">Подход OVERTAKE</h2><p>Два основателя и одна команда. Вы обсуждаете задачу с людьми, которые ведут проект.</p></Reveal>
      <div className="company-principle-grid">
        {principles.map(({Icon,title,text},index)=><Reveal key={title} delay={index*60}>
          <article><Icon size={27} aria-hidden="true"/><h3>{title}</h3><p>{text}</p></article>
        </Reveal>)}
      </div>
    </section>
    <InteriorCTA title="Обсудим вашу задачу?" description="Подберём решение и оценим реализацию."/>
    <div className="interior-wrap"><LeadSection contacts={contacts}/></div>
  </main>;
}
