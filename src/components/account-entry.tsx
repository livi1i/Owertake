import type {ReactNode} from 'react';
import {ArrowRight,ClipboardList,FolderKanban,Layers,LifeBuoy,LockKeyhole,MessageSquare} from 'lucide-react';
import {ArchiveBackground} from './archive-background';
import {Logo} from './logo';
import {Reveal} from './reveal';
import sites from '../assets/redesign-sites.webp';
import crm from '../assets/redesign-crm.webp';
import bots from '../assets/redesign-bots.webp';

const shortcuts=[
  {title:'Последние кейсы',description:'Сайты и приложения, которые уже работают.',action:'Открыть портфолио',href:'/portfolio',art:sites},
  {title:'Новый проект',description:'Расскажите о задаче, чтобы мы могли предложить решение.',action:'Оставить заявку',href:'/contacts#request',art:crm},
  {title:'Команда и связь',description:'Задайте вопрос или договоритесь о встрече.',action:'Связаться с нами',href:'/contacts',art:bots},
];

export function AccountEntry({children,register}:{children:ReactNode;register:boolean}) {
  return <main id="main" className="interior-page account-interior">
    <div className="account-stage">
      <ArchiveBackground variant="hero"/>
      <div className="interior-wrap account-stage-grid">
        <section className="account-form-frame" aria-labelledby="account-page-title">
          <p className="interior-kicker">Рабочее пространство</p>
          <h1 id="account-page-title">{register?'Создайте аккаунт':'Войдите в свой кабинет'}</h1>
          <p>Проекты, документы, заявки и переписка с командой в одном месте.</p>
          {children}
          <a className="account-help" href="/contacts"><LifeBuoy size={17} aria-hidden="true"/> Нужна помощь со входом?</a>
        </section>
        <div className="account-art" aria-hidden="true">
          <div className="account-art-back"/>
          <div className="account-art-screen">
            <div className="account-art-brand"><Logo/><LockKeyhole size={19}/></div>
            <div className="account-art-body">
              <div className="account-art-menu"><span><FolderKanban size={15}/>Проекты</span><span><ClipboardList size={15}/>Заявки</span><span><MessageSquare size={15}/>Сообщения</span></div>
              <div className="account-art-work">
                <strong>Рабочее пространство</strong>
                <div className="account-art-modules">
                  <div><img src={sites} alt="" width={150} height={88} decoding="async"/><span>Мои проекты</span></div>
                  <div><img src={bots} alt="" width={150} height={88} decoding="async"/><span>Переписка</span></div>
                </div>
                <div className="account-art-timeline"><Layers size={16}/> Этапы проекта <span/><span/><span/></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <section className="interior-wrap account-shortcuts" aria-label="Быстрые ссылки">
      {shortcuts.map(({title,description,action,href,art},index)=><Reveal key={href} delay={index*85}>
        <a href={href}><div><h2>{title}</h2><p>{description}</p><span>{action}<ArrowRight size={16} aria-hidden="true"/></span></div>
          <img src={art} alt="" width={160} height={110} loading="lazy" decoding="async"/></a>
      </Reveal>)}
    </section>
  </main>;
}
