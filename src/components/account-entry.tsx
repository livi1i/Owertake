import type {ReactNode} from 'react';
import {ArrowRight} from 'lucide-react';
import {PointerArtwork} from './pointer-artwork';
import loginArt from '../assets/account-showcase/login.webp';
import registerArt from '../assets/account-showcase/register.webp';
import galleryArt from '../assets/account-showcase/gallery.webp';
import tasksArt from '../assets/account-showcase/tasks.webp';
import chatArt from '../assets/account-showcase/chat.webp';
import './account-showcase.css';

export function AccountEntry({children,register,cabinetEnabled}:{children:ReactNode;register:boolean;cabinetEnabled:boolean}) {
  const cabinetLink=(view:string)=>cabinetEnabled?'/cabinet?view='+view:'/account';
  const cards=[
    register
      ? {title:'Ваши проекты',description:'Следите за этапами работы над проектом.',action:'Открыть проекты',href:cabinetLink('projects'),art:galleryArt}
      : {title:'Последние кейсы',description:'Посмотрите свежие проекты нашей команды.',action:'Открыть кейсы',href:'/portfolio',art:galleryArt},
    register
      ? {title:'Документы в одном месте',description:'Открывайте документы по вашим проектам в кабинете.',action:'Открыть документы',href:cabinetLink('documents'),art:tasksArt}
      : {title:'Управление заявками',description:'Оставляйте заявки и следите за их статусом.',action:'Перейти к заявкам',href:cabinetLink('client-requests'),art:tasksArt},
    {title:register?'Прямая связь с командой':'Команда и коммуникация',description:'Обсуждайте задачи и узнавайте о ходе работ.',action:'Открыть обращения',href:cabinetLink('support'),art:chatArt},
  ];

  return <main id="main" className="interior-page account-interior account-showcase" data-account-mode={register?'register':'login'}>
    <section className="account-stage" aria-labelledby="account-page-title">
      <div className="interior-wrap account-stage-grid">
        <section className="account-form-frame">
          <h1 id="account-page-title">{register?<>Создайте свой<br/>аккаунт</>:<>Войдите в свой<br/>кабинет</>}</h1>
          <p>{register?'Получите доступ к проектам, заявкам и переписке с командой OVERTAKE.':'Доступ к вашим проектам, заявкам и общению с командой OVERTAKE.'}</p>
          {children}
        </section>
        <PointerArtwork className="account-workspace-art">
          <img key={String(register)} src={register?registerArt:loginArt} alt="" width={register?1536:1398} height={register?864:1081} decoding="async" fetchPriority="high" draggable={false}/>
        </PointerArtwork>
      </div>
    </section>
    <section className="interior-wrap account-feature-grid" aria-label="Возможности кабинета">
      {cards.map(({title,description,href,action,art})=><article key={title}>
        <div><h2>{title}</h2><p>{description}</p><a className="interior-primary" href={href}>{action}<ArrowRight size={16} aria-hidden="true"/></a></div>
        <img src={art} alt="" width={520} height={art===tasksArt?426:art===galleryArt?342:326} loading="lazy" decoding="async"/>
      </article>)}
    </section>
  </main>;
}
