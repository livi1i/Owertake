import type {ReactNode} from 'react';
import {ArrowDown,ArrowUpRight,Check,FileText,Layers,MapPin,MessageCircle,Phone,Play,Send} from 'lucide-react';
import {contactEmail,telegramContacts} from '../lib/contact-links';
import {LeadSection} from './lead-section';
import {OfficeMap} from './office-map';
import {InteriorHero} from './interior-stage';
import {PointerArtwork} from './pointer-artwork';
import {Reveal} from './reveal';
import contactArt from '../assets/contacts-showcase/hero.webp';
import officeArt from '../assets/contacts-showcase/office-map.webp';
import './contacts-showcase.css';

const phone='tel:+79517506700';
const questions=[
  ['Когда вы ответите на заявку?','Свяжемся по указанному контакту, чтобы уточнить задачу и согласовать дальнейшие шаги.'],
  ['Обязательно ли заполнять бриф?','Для первого обращения достаточно короткого описания. Бриф можно заполнить позже, после знакомства.'],
  ['Какие материалы подготовить?','Пригодятся ссылки на текущий сайт или примеры, фирменные материалы и список того, что нужно изменить.'],
  ['Можно ли подписать NDA?','Если проект требует конфиденциальности, обсудим NDA до передачи материалов.'],
];
const steps=[
  {Icon:MessageCircle,title:'Знакомимся',text:'Обсуждаем задачу, цели и желаемый результат.'},
  {Icon:Layers,title:'Формируем план',text:'Предлагаем решение, определяем объём работ и сроки.'},
  {Icon:Check,title:'Согласовываем',text:'Фиксируем условия, оформляем договор и при необходимости обсуждаем NDA.'},
  {Icon:Play,title:'Запускаем работу',text:'Собираем команду и начинаем работу по согласованному плану.'},
];

function Channel({kind,title,text,children}:{kind:string;title:string;text:string;children:ReactNode}) {
  return <article className="contact-channel" data-channel={kind}>
    <div><h3>{title}</h3><p>{text}</p><div className="contact-channel-actions">{children}</div></div>
    <span className="contact-channel-art" aria-hidden="true"/>
  </article>;
}

export function ContactsPage({contacts}:{contacts:Record<string,string>}) {
  const email=contactEmail(contacts.email||'');
  const telegram=telegramContacts(contacts);
  const address=contacts.address?.trim() || 'Псков, улица Белинского, 74, офис 12';
  return <main className="interior-page contact-interior contacts-showcase" id="main">
    <InteriorHero title="Контакты"
      description={<><h2>Свяжитесь с командой OVERTAKE</h2><p>Обсудим ваш проект, подберём решение и ответим на вопросы.</p></>}
      action={<a className="interior-primary" href="#request">Расскажите о проекте <ArrowDown size={17} aria-hidden="true"/></a>}
      art={<PointerArtwork className="contact-glass"><img src={contactArt} alt="" width={1774} height={887} fetchPriority="high" decoding="async" draggable={false}/></PointerArtwork>}/>
    <div className="interior-wrap contact-showcase-grid">
      <LeadSection contacts={contacts} heading="Расскажите о проекте" layout="compact"/>
      <section className="contact-channels" aria-labelledby="contact-channels-title">
        <h2 id="contact-channels-title">Наши контакты и каналы</h2>
        <div className="contact-channel-grid">
          <Channel kind="telegram" title="Telegram" text="Быстрая связь и обсуждение проекта.">
            {telegram.length ? telegram.map(item=><a key={item.url} href={item.url}>{item.label}<ArrowUpRight size={15} aria-hidden="true"/></a>) : <a href="#request">Оставить заявку</a>}
          </Channel>
          <Channel kind="email" title="E-mail" text="Подробные запросы, документы и материалы.">
            {email ? <a href={email}>{contacts.email}</a> : <a href="#request">Написать через форму</a>}
          </Channel>
          <Channel kind="phone" title="Телефон" text="Обсудим проект голосом. Поддержка 24/7.">
            <a href={phone}>+7 (951) 750-67-00</a>
          </Channel>
          <Channel kind="office" title="Офис" text={address}>
            <a href="#office-map">Показать карту <ArrowDown size={15} aria-hidden="true"/></a>
          </Channel>
          <Channel kind="brief" title="Бриф" text="Ответьте на несколько вопросов о проекте, чтобы мы быстрее разобрались в задаче.">
            <a className="interior-primary" href="/brief">Заполнить бриф <ArrowUpRight size={15} aria-hidden="true"/></a>
          </Channel>
        </div>
      </section>
    </div>
    <div className="interior-wrap contact-support-grid">
      <section className="contact-showcase-panel" aria-labelledby="contact-quick-title">
        <h2 id="contact-quick-title">Как удобно связаться?</h2>
        <p>Выберите удобный формат.</p>
        <div className="contact-shortcuts">
          <a href={phone}><Phone aria-hidden="true"/>Звонок</a>
          <a href={telegram[0]?.url||'#request'}><Send aria-hidden="true"/>{telegram.length?'Telegram':'Заявка'}</a>
          <a href="#office-map"><MapPin aria-hidden="true"/>Офис</a>
          <a href="/brief"><FileText aria-hidden="true"/>Бриф</a>
        </div>
      </section>
      <section className="contact-showcase-panel contact-faq" aria-labelledby="contact-faq-title">
        <h2 id="contact-faq-title">Частые вопросы</h2>
        {questions.map(([question,answer])=><details className="interior-disclosure" key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      </section>
    </div>
    <section className="interior-wrap contact-showcase-panel contact-start" aria-labelledby="contact-start-title">
      <h2 id="contact-start-title">Как мы начинаем сотрудничество</h2>
      <ol>{steps.map(({Icon,title,text},index)=><li key={title}><Reveal delay={index*90}>
        <span className="interior-icon"><Icon size={22} aria-hidden="true"/></span><h3>{title}</h3><p>{text}</p>
      </Reveal></li>)}</ol>
    </section>
    <section className="interior-wrap contact-office-panel" id="office-map" aria-labelledby="contact-office-title">
      <div>
        <h2 id="contact-office-title">Офис на карте</h2>
        <p>Наш офис в Пскове. Перед визитом свяжитесь с нами.</p>
        {contacts.hours&&<p>Часы приёма · {contacts.hours}</p>}
        <PointerArtwork className="contact-office-art"><img src={officeArt} alt="" width={1150} height={778} loading="lazy" decoding="async" draggable={false}/></PointerArtwork>
      </div>
      <OfficeMap address={address}/>
    </section>
  </main>;
}
