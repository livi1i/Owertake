import {ArrowRight,FileCheck2,Gem,Layers,Layers3,MapPin,PenTool,Repeat2,Target,Video,Workflow} from 'lucide-react';
import {InteriorHero} from './interior-stage';
import {ProjectContact} from './lead-section';
import {PointerArtwork} from './pointer-artwork';
import {Reveal} from './reveal';
import termsArt from '../assets/about-showcase/terms-enowave-light.webp';
import heroArt from '../assets/about-showcase/scene-hero-detail.webp';
import introArt from '../assets/about-showcase/scene-intro-detail.webp';
import principlesArt from '../assets/about-showcase/scene-principles-detail.webp';
import ctaArt from '../assets/about-showcase/scene-cta-detail.webp';
import planArt from '../assets/about-showcase/scene-plan.webp';
import designArt from '../assets/about-showcase/scene-design.webp';
import buildArt from '../assets/about-showcase/scene-build-enowave.webp';
import './about-showcase.css';
import './about-filaments.css';

const request='#request';
const artwork={
  hero:[heroArt,1220,925],intro:[introArt,1146,763],principles:[principlesArt,1007,1266],cta:[ctaArt,1579,799],
  plan:[planArt,481,467],design:[designArt,575,441],build:[buildArt,1200,690],terms:[termsArt,1300,861],
} as const;

const competencies=[
  {id:'plan',Icon:Layers3,title:'Проектирование',text:'Анализируем задачи, продумываем структуру и сценарии, проектируем удобные цифровые решения.',href:'/service/ui-ux#service-products'},
  {id:'design',Icon:PenTool,title:'Дизайн',text:'Создаём современный и понятный интерфейс с акцентом на удобство и бизнес-результат.',href:'/service?category='+encodeURIComponent('Дизайн')+'#service-products'},
  {id:'build',Icon:Workflow,title:'Разработка и интеграции',text:'Реализуем надёжные и масштабируемые решения, интегрируем их с нужными сервисами и системами.',href:'/service/integrations#service-products'},
] as const;
const principles=[
  {Icon:Target,title:'Фокус на задаче',text:'Глубоко погружаемся в цели и контекст бизнеса.'},
  {Icon:Layers,title:'Прозрачность',text:'Согласуем решения на всех этапах от планирования до запуска.'},
  {Icon:Gem,title:'Внимание к деталям',text:'Продумываем интерфейс, логику и реализацию.'},
  {Icon:Repeat2,title:'Развитие после запуска',text:'Поддерживаем проект и помогаем ему расти дальше.'},
];
const terms=[
  {Icon:MapPin,title:'Встречи в Пскове',text:'Обсудим проект лично по предварительной договорённости.',note:'Улица Белинского, 74, офис 12.'},
  {Icon:Video,title:'Онлайн-встречи',text:'Обсудим задачу и согласуем детали в Zoom или Яндекс Телемосте.'},
  {Icon:FileCheck2,title:'Работаем по договору',text:'Фиксируем объём работ, сроки и условия сотрудничества.',note:'Выставляем счета и предоставляем акты выполненных работ.'},
];

function AboutArtwork({name,eager=false}:{name:keyof typeof artwork;eager?:boolean}) {
  const [image,width,height]=artwork[name];
  return <PointerArtwork className={`company-scene company-scene-${name}`}>
    <img src={image} width={width} height={height} alt="" draggable={false} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':undefined} decoding="async"/>
  </PointerArtwork>;
}

export function AboutPage({contacts}:{contacts:Record<string,string>}) {
  return <main id="main" className="interior-page company-interior about-showcase">
    <InteriorHero title="О компании"
      description={<><h2>Создаём цифровые продукты под задачи бизнеса</h2><p>Мы современное независимое цифровое агентство ENOWAVE. Проектируем, дизайним и разрабатываем веб-сервисы, Mini Apps и интеграции, которые помогают бизнесу развиваться.</p></>}
      discuss
      art={<AboutArtwork name="hero" eager/>}/>
    <section className="interior-wrap company-intro company-split" aria-labelledby="company-intro-title">
      <div><h2 id="company-intro-title">Больше, чем<br/>разработка</h2>
      <p>Мы решаем бизнес-задачи через цифровые продукты. Объединяем аналитику, дизайн и технологии, чтобы запускать эффективные и удобные решения.</p></div>
      <AboutArtwork name="intro"/>
    </section>
    <section className="interior-wrap company-competencies" aria-labelledby="company-competencies-title">
      <h2 id="company-competencies-title">Компетенции ENOWAVE</h2>
      <div className="company-competency-grid">{competencies.map(({id,Icon,title,text,href},index)=><Reveal key={id} delay={index*75} className={`competency-${id}`}>
        <a className="company-competency" href={href}>
          <div className="company-competency-copy"><span className="company-tile-icon"><Icon size={24} aria-hidden="true"/></span>
            <h3>{title}</h3><p>{text}</p><span className="company-tile-arrow interior-case-arrow" aria-hidden="true"><ArrowRight size={21}/></span></div>
          <AboutArtwork name={id}/>
        </a>
      </Reveal>)}</div>
    </section>
    <section className="interior-wrap company-principles company-split company-night" aria-labelledby="company-principles-title">
      <AboutArtwork name="principles"/>
      <div><h2 id="company-principles-title">Принципы<br/>нашей работы</h2>
        <div className="company-principles-grid">{principles.map(({Icon,title,text},index)=><article key={title}>
          <span className="company-tile-icon company-principle-mark" data-mark={index} aria-hidden="true"><Icon strokeWidth={2} /></span><div><h3>{title}</h3><p>{text}</p></div>
        </article>)}</div>
      </div>
    </section>
    <section className="interior-wrap company-terms company-split" aria-labelledby="company-terms-title">
      <div><h2 id="company-terms-title">Условия работы</h2>
        <div className="company-terms-list">{terms.map(({Icon,title,text,note})=><article key={title}>
          <span className="company-tile-icon"><Icon size={25} aria-hidden="true"/></span><div><h3>{title}</h3><p>{text} {note}</p></div>
        </article>)}</div>
      </div>
      <AboutArtwork name="terms"/>
    </section>
    <section className="interior-wrap company-introduce company-split company-night" aria-labelledby="company-introduce-title">
      <div><h2 id="company-introduce-title">Давайте<br/>познакомимся</h2>
        <p>Расскажите о своей задаче, а мы подберём оптимальное решение и реализуем его.</p>
        <a className="interior-primary" href={request}>Обсудить проект <ArrowRight size={18} aria-hidden="true"/></a>
      </div>
      <AboutArtwork name="cta"/>
    </section>
    <ProjectContact contacts={contacts}/>
  </main>;
}
