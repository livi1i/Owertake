import type {ReactNode} from 'react';
import {ArrowUpRight,FolderKanban,LifeBuoy,LockKeyhole,MessageSquare} from 'lucide-react';
import {Reveal} from './reveal';
import workspaceArt from '../assets/interior-v2/account.webp';

const shortcuts=[
  {title:'Последние кейсы',action:'Открыть портфолио',href:'/portfolio',Icon:FolderKanban},
  {title:'Новый проект',action:'Оставить заявку',href:'/contacts#request',Icon:ArrowUpRight},
  {title:'Помощь команды',action:'Связаться с нами',href:'/contacts',Icon:MessageSquare},
];

export function AccountEntry({children,register}:{children:ReactNode;register:boolean}) {
  return <main id="main" className="interior-page account-interior">
    <section className="account-stage" aria-labelledby="account-page-title">
      <div className="interior-wrap account-stage-grid">
        <section className="account-form-frame">
          <p className="interior-kicker">Рабочее пространство</p>
          <h1 id="account-page-title">{register?'Создайте аккаунт':'Войдите в свой кабинет'}</h1>
          <p>Проекты, документы и переписка с командой OVERTAKE.</p>
          {children}
          <a className="account-help" href="/contacts"><LifeBuoy size={17} aria-hidden="true"/> Нужна помощь со входом?</a>
        </section>
        <figure className="account-art">
          <div className="account-art-light" aria-hidden="true"/>
          <img src={workspaceArt} alt="" width={1536} height={1024} decoding="async" fetchPriority="high"/>
          <figcaption><LockKeyhole size={17} aria-hidden="true"/> Рабочее пространство команды и клиента</figcaption>
        </figure>
      </div>
    </section>
    <section className="interior-wrap account-shortcuts" aria-label="Быстрые ссылки">
      {shortcuts.map(({title,action,href,Icon},index)=><Reveal key={href} delay={index*65}>
        <a href={href}><span className="interior-icon"><Icon size={21} aria-hidden="true"/></span>
          <span><strong>{title}</strong><small>{action}</small></span>
          <ArrowUpRight size={19} aria-hidden="true"/></a>
      </Reveal>)}
    </section>
  </main>;
}
