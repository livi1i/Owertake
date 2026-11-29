import {useState} from 'react';
import {AppWindow,ArrowRight,Bot,Code2,FileCheck2,Headphones,Layers,Link2,MapPin,Monitor,MousePointer2,Rocket,Search,Target,Video,Workflow} from 'lucide-react';
import {InteriorCTA,InteriorHero} from './interior-stage';
import {PointerArtwork} from './pointer-artwork';
import {Reveal} from './reveal';
import companyArt from '../assets/about-showcase/hero.webp';
import systemArt from '../assets/about-showcase/system.webp';
import approachArt from '../assets/about-showcase/approach.webp';
import termsArt from '../assets/about-showcase/terms.webp';
import './about-showcase.css';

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

const request='/contacts#request';

export function AboutPage() {
  const [selected,setSelected]=useState(0);
  const part=parts[selected];
  return <main id="main" className="interior-page company-interior about-showcase">
    <InteriorHero title="О компании"
      description={<><h2>Создаём цифровые продукты под задачи бизнеса</h2><p>OVERTAKE — цифровое агентство полного цикла. Проектируем сайты, CRM-системы, Telegram-ботов и интеграции, которые упрощают работу команды и путь клиента.</p></>}
      action={<a className="interior-primary" href={request}>Обсудить проект <ArrowRight size={18} aria-hidden="true"/></a>}
      art={<PointerArtwork className="about-hero-art"><img className="company-hero-image" src={companyArt} alt="" width={1759} height={894} fetchPriority="high" decoding="async" draggable={false}/></PointerArtwork>}/>
    <div className="interior-wrap">
      <section className="company-process" aria-labelledby="company-process-title">
        <h2 id="company-process-title">Как мы создаём продукты</h2>
        <ol>{stages.map(({Icon,title,text},index)=><li key={title}><Reveal className="about-stage-card" delay={index*145}>
          <span className="interior-icon"><Icon size={23} aria-hidden="true"/></span>
          <h3>{title}</h3><p>{text}</p>
        </Reveal></li>)}</ol>
      </section>
    </div>
    <section className="interior-wrap company-system about-chapter" aria-labelledby="company-system-title">
      <div className="about-system-copy"><h2 id="company-system-title">Как связаны сайт, CRM и Telegram</h2>
        <p>Клиент оставляет заявку на сайте, команда видит её в CRM и получает уведомление в Telegram. Проектируем и подключаем эту связку под ключ.</p>
        <div className="company-part-controls" role="group" aria-label="Части системы в проекте">
          {parts.map(({Icon,title},index)=><button key={title} type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}>
            <Icon size={21} aria-hidden="true"/>{title}
          </button>)}
        </div>
        <div className="company-part-detail" aria-live="polite">
          <div className="company-part-copy" key={part.title}><h3>{part.title}</h3><p>{part.text}</p></div>
        </div>
        <a className="interior-primary" href="/services">Продукты и решения <ArrowRight size={18} aria-hidden="true"/></a>
      </div>
      <PointerArtwork className="about-system-art"><img src={systemArt} alt="" width={1450} height={725} loading="lazy" decoding="async" draggable={false}/></PointerArtwork>
    </section>
    <aside className="interior-wrap about-price" aria-labelledby="about-price-title">
      <h2 id="about-price-title">Нашли дешевле?</h2>
      <p>Пришлите предложение. Сравним объём работ и условия. Если сможем, предложим цену ниже.</p>
      <a className="interior-primary" href={request}>Обсудить стоимость <ArrowRight size={18} aria-hidden="true"/></a>
    </aside>
    <section className="interior-wrap company-approach about-chapter" aria-labelledby="company-approach-title">
      <div className="about-section-art">
        <h2 id="company-approach-title">Подход OVERTAKE</h2>
        <p>Согласуем решения с вами по ходу работы и остаёмся на связи после запуска.</p>
        <PointerArtwork className="about-approach-art"><img src={approachArt} alt="" width={1298} height={950} loading="lazy" decoding="async" draggable={false}/></PointerArtwork>
      </div>
      <div className="company-principle-grid">
        {principles.map(({Icon,title,text},index)=><Reveal className="about-principle-card" key={title} delay={index*100}>
          <article><Icon size={26} aria-hidden="true"/><h3>{title}</h3><p>{text}</p></article>
        </Reveal>)}
      </div>
    </section>
    <section className="interior-wrap about-practical about-chapter" aria-labelledby="about-practical-title">
      <div>
        <h2 id="about-practical-title">Условия работы</h2>
        <div className="about-practical-grid">
          <article><MapPin aria-hidden="true"/><h3>Встречи в Пскове</h3><p>Наш офис — Псков, улица Белинского, 74, офис 12. Договоримся о времени встречи заранее.</p></article>
          <article><Video aria-hidden="true"/><h3>Онлайн-встречи</h3><p>Обсуждаем задачи и показываем результаты в Zoom или Яндекс Телемосте.</p></article>
          <article><FileCheck2 aria-hidden="true"/><h3>Работаем по договору</h3><p>Фиксируем объём, сроки и стоимость в договоре, выставляем счета и предоставляем акты выполненных работ.</p></article>
        </div>
      </div>
      <PointerArtwork className="about-terms-art"><img src={termsArt} alt="" width={1300} height={861} loading="lazy" decoding="async" draggable={false}/></PointerArtwork>
    </section>
    <InteriorCTA title="Обсудим вашу задачу?" description="Расскажите о проекте. Подберём решение и оценим объём работ." href={request}/>
  </main>;
}
