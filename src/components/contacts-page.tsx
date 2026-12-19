import {useRef,useState} from 'react';
import {ArrowRight,CalendarDays,Layers,MapPin,Mail,Phone,Send,X,Plus,Video,Wallet,Workflow} from 'lucide-react';
import {agencyEmail} from '../lib/public-legal';
import {ProjectContact} from './lead-section';
import {publicOnly} from '../lib/public-only';
import {OfficeMap} from './office-map';
import {InteriorHero} from './interior-stage';
import {PointerArtwork} from './pointer-artwork';
import telegramArt from '../assets/contacts-showcase/scene-telegram.webp';
import emailArt from '../assets/contacts-showcase/scene-email.webp';
import phoneArt from '../assets/contacts-showcase/scene-phone.webp';
import meetingArt from '../assets/contacts-showcase/scene-people.webp';
import heroArt from '../assets/contacts-showcase/scene-hero.webp';
import stepsArt from '../assets/contacts-showcase/scene-steps.webp';
import officeArt from '../assets/contacts-showcase/scene-meeting.webp';
import faqArt from '../assets/contacts-showcase/scene-faq.webp';
import './contacts-showcase.css';
import './contacts-filaments.css';

const people=[
  {name:'Илья',handle:'Helmer_off',phone:'+79517506700',displayPhone:'+7 (951) 750-67-00'},
  {name:'Иван',handle:'vanyaskaaa',phone:'+79052950349',displayPhone:'+7 (905) 295-03-49'},
];
const scenes={hero:[heroArt,1046,1033],steps:[stepsArt,481,415],meeting:[officeArt,860,511],faq:[faqArt,550,399]} as const;
const questions=[
  {Icon:Layers,title:'С какими проектами вы работаете?',answer:'Разрабатываем сайты и веб-сервисы, Telegram-ботов, Mini Apps, CRM-системы и интеграции.'},
  {Icon:Workflow,title:'Как проходит сотрудничество?',answer:'Знакомимся, уточняем задачу, предлагаем план и согласуем объём работ, сроки и условия в договоре.'},
  {Icon:CalendarDays,title:'Сколько времени занимает разработка?',answer:'Срок зависит от объёма работ, готовности материалов и количества интеграций. Предварительную оценку дадим после обсуждения задачи.'},
  {Icon:Wallet,title:'Как формируется стоимость?',answer:'Учитываем состав работ, сложность интерфейса и интеграций. Согласуем смету перед началом проекта.'},
];
const steps=[
  ['Знакомимся','Свяжемся с вами и обсудим вашу идею или задачу.'],
  ['Уточняем задачу','Разберём детали, цели и ожидания от проекта.'],
  ['Предлагаем решение','Подготовим подход, план и условия сотрудничества.'],
];

function ContactArtwork({name,eager=false}:{name:keyof typeof scenes;eager?:boolean}) {
  const [src,width,height]=scenes[name];
  return <PointerArtwork className={`contact-scene contact-scene-${name}`}>
    <img src={src} width={width} height={height} alt="" draggable={false} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':undefined} decoding="async"/>
  </PointerArtwork>;
}

export function ContactsPage({contacts}:{contacts:Record<string,string>}) {
  const [mapOpen,setMapOpen]=useState(false);
  const [selected,setSelected]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const webmailCompose=new URL("https://e.mail.ru/compose/");
  webmailCompose.searchParams.set("to",agencyEmail);
  const address=contacts.address?.trim() || 'Псков, улица Белинского, 74, офис 12';
  const channels=[
    {title:'Telegram',text:'Быстрая связь и обсуждение деталей',art:telegramArt},
    {title:'E-mail',text:'Подходит для подробных запросов',art:emailArt},
    {title:'Телефон',text:'Оперативное обсуждение проекта',art:phoneArt},
    {title:'Личная встреча',text:'Обсудим проект в Пскове по договорённости',art:meetingArt},
  ];
  const showChannel=(index:number)=>{
    setSelected(index);
    dialog.current?.showModal();
  };
  return <main className="interior-page contact-interior contacts-showcase" id="main">
    <InteriorHero title="Контакты"
      description={<><h2>Давайте обсудим вашу задачу</h2><p>Расскажите о проекте, идее или задаче — мы свяжемся с вами, уточним детали и предложим подходящее решение.</p></>}
      discuss
      art={<ContactArtwork name="hero" eager/>}/>
    <section className="interior-wrap contact-channels" aria-labelledby="contact-channels-title">
      <div className="contact-channel-heading"><h2 id="contact-channels-title">Выберите удобный<br/>способ связи</h2>
      </div>
      <div className="contact-channel-grid">{channels.map(({title,text,art},index)=><button type="button" className="contact-channel" aria-haspopup="dialog" onClick={()=>showChannel(index)} key={title}>
        <img src={art} alt="" width={136} height={110} loading="lazy" decoding="async"/>
        <h3>{title}</h3><p>{text}</p><span className="contact-round-arrow interior-case-arrow" aria-hidden="true"><ArrowRight size={20}/></span>
      </button>)}</div>
      <dialog className="contact-picker" ref={dialog} aria-labelledby="contact-picker-title"
        onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close();}}>
        <div className="contact-picker-content">
          <div className="contact-picker-header">
            <h2 id="contact-picker-title">{channels[selected].title}</h2>
            <button type="button" autoFocus aria-label="Закрыть окно" onClick={()=>dialog.current?.close()}><X size={20}/></button>
          </div>
          {selected===3&&<p>Напишите или позвоните нам. Договоримся о времени личной встречи в Пскове.</p>}
          {selected===1 ? <div className="contact-email-actions">
            <a className="contact-picker-link" href={webmailCompose.href} target="_blank" rel="noopener noreferrer"><Mail size={19} aria-hidden="true"/>{agencyEmail}</a>
            <p>Откроется черновик в Почте Mail. Может потребоваться вход.</p>
          </div> :
            people.map(person=><div className="contact-picker-person" key={person.name}>
              <strong>{person.name}</strong>
              {(selected===0||selected===3)&&<a className="contact-picker-link" href={'https://t.me/'+person.handle} target="_blank" rel="noopener noreferrer"><Send size={18} aria-hidden="true"/>@{person.handle}</a>}
              {(selected===2||selected===3)&&<a className="contact-picker-link" href={'tel:'+person.phone}><Phone size={18} aria-hidden="true"/>{person.displayPhone}</a>}
            </div>)}
        </div>
      </dialog>
    </section>
    <ProjectContact contacts={contacts}/>
    <div className="interior-wrap contact-request-grid contact-next-only">
      <section className="contact-next" aria-labelledby="contact-next-title">
        <h2 id="contact-next-title">Что будет дальше?</h2>
        <ol>{steps.map(([title,text],i)=><li key={title}><span className="contact-step">0{i+1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
        <ContactArtwork name="steps"/>
      </section>
    </div>
    <section className="interior-wrap contact-meetings" id="meetings" aria-labelledby="contact-meetings-title">
      <div><h2 id="contact-meetings-title">Встречаемся<br/>лично и онлайн</h2>
        <p>Проводим встречи в Пскове по предварительной договорённости и в онлайн-формате в удобное для вас время.</p>
        <div className="contact-meeting-actions"><a href={publicOnly?"#request":"#office-map"} onClick={()=>{if(!publicOnly)setMapOpen(true);}}><span><MapPin size={22} aria-hidden="true"/></span>Встречи<br/>в Пскове</a>
        <a href="#request"><span><Video size={22} aria-hidden="true"/></span>Онлайн-<br/>конференции</a></div>
      </div>
      <ContactArtwork name="meeting"/>
      {!publicOnly&&<details className="contact-map-details" id="office-map" open={mapOpen} onToggle={event=>setMapOpen(event.currentTarget.open)}>
        <summary><MapPin size={22} aria-hidden="true"/><span>Офис на карте</span><Plus size={19} aria-hidden="true"/></summary>
        {contacts.hours&&<p>Часы приёма · {contacts.hours}</p>}
        {mapOpen && <OfficeMap address={address}/>}
      </details>}
    </section>
    <section className="contact-faq" aria-labelledby="contact-faq-title">
      <div className="interior-wrap contact-faq-grid">
        <div><h2 id="contact-faq-title">Частые<br/>вопросы</h2>
          <p>Ответы на популярные вопросы о сотрудничестве, процессе работы и запуске проектов.</p>
          <ContactArtwork name="faq"/>
        </div>
        <div className="contact-faq-items">{questions.map(({Icon,title,answer})=><details key={title}>
          <summary><span className="contact-faq-icon"><Icon size={23} aria-hidden="true"/></span><span>{title}</span><Plus size={23} className="contact-faq-plus" aria-hidden="true"/></summary><p>{answer}</p>
        </details>)}</div>
      </div>
    </section>
  </main>;
}
