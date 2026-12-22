import tasksArt from '../assets/account-showcase/tasks.webp';
import chatArt from '../assets/account-showcase/chat.webp';
import galleryArt from '../assets/account-showcase/gallery.webp';
import filesArt from '../assets/contacts-showcase/brief.webp';
const featureArt = {projects:galleryArt, requests:tasksArt, messages:chatArt, documents:filesArt};
import {useRef, useState, type ReactNode} from 'react';
import {ArrowRight, Bell, Check, ChevronRight, FileText, Folder, House, Inbox, Layers3, MessageSquare, UserRound, Globe, Settings} from 'lucide-react';

import './account-showcase.css';
import './account-filaments.css';
import './account-glass.css';

const sections = [
  {id:'overview', title:'Кабинет', icon:House},
  {id:'projects', title:'Мои проекты', icon:Folder},
  {id:'requests', title:'Согласования', icon:Inbox},
  {id:'messages', title:'Сообщения и правки', icon:MessageSquare},
  {id:'documents', title:'Документы', icon:FileText},
  {id:'domain', title:'Домен и хостинг', icon:Globe},
  {id:'settings', title:'Настройки', icon:Settings},
] as const;
type Section = typeof sections[number]['id'];

const folders = [
  {title:'Договоры', file:'Договор сотрудничества', type:'PDF', description:'Предмет договора, сроки работы и порядок согласования этапов.'},
  {title:'Сметы', file:'Смета проекта', type:'XLS', description:'Оценка по этапам: аналитика, дизайн, разработка и тестирование.'},
  {title:'Материалы', file:'Прототип главной страницы', type:'FIG', description:'Структура главной страницы и сценарии взаимодействия с формой.'},
];
const stages = ['Аналитика','Дизайн','Разработка','Тестирование','Запуск'];

const features = [
  {id:'projects', title:'Проекты', text:'Отслеживайте этапы и прогресс работы.', icon:Layers3},
  {id:'requests', title:'Согласования', text:'Проверяйте и согласовывайте этапы работы.', icon:Inbox},
  {id:'messages', title:'Коммуникация', text:'Обсуждайте детали с командой.', icon:MessageSquare},
  {id:'documents', title:'Документы', text:'Храните договоры, сметы и материалы.', icon:Folder},
] as const;

function AccountRibbon({bottom=false}:{bottom?:boolean}) {
  const name=bottom?'lower':'upper';
  const d=bottom
    ? 'M-65 210 C125 198 263 39 547 67 S958 245 1340 -58'
    : 'M-80 126 C225 4 397 2 521 105 S784 187 1018 127 Q1200 83 1376 254';
  return <svg className={'account-ribbon '+name} viewBox="0 0 1314 240" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={name+'-light'}>
        <stop stopColor="#ad8aff" stopOpacity="0"/>
        <stop offset=".18" stopColor={bottom?'#baacff':'#55ddff'}/>
        <stop offset=".46" stopColor="#c1ffff"/>
        <stop offset=".7" stopColor="#55fdf4"/>
        <stop offset=".9" stopColor={bottom?'#85ffef':'#8cb0ff'}/>
        <stop offset="1" stopColor="#70eaff" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke={'url(#'+name+'-light)'}>
      <path d={d} strokeWidth="38" opacity=".42" style={{filter:'blur(18px)'}}/>
      <path d={d} strokeWidth="10" opacity=".6" style={{filter:'blur(5px)'}}/>
      {[-28,-18,-9,-4,0,4,10,19,30].map(y=><path key={y} d={d} transform={'translate(0 '+y+')'}
        vectorEffect="non-scaling-stroke" strokeWidth={y ? 1 : 2.3} opacity={1/(1+Math.abs(y)*.13)}/>)}
    </g>
  </svg>;
}

export function AccountEntry({children, register}:{children:ReactNode;register:boolean}) {
  const [section, setSection] = useState<Section>('overview');
  const [folder, setFolder] = useState<number|null>(null);
  const [approved,setApproved]=useState(false);
  const [notify,setNotify]=useState(true);
  const contentRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function navigate(next:Section, focus=false) {
    contentRef.current?.scrollTo(0, 0);
    setSection(next);
    setFolder(null);
    if (focus) titleRef.current?.focus();
  }

  return <main id="main" className="interior-page account-interior account-showcase" data-account-mode={register?'register':'login'}>
    <section className="account-stage" aria-labelledby="account-page-title">
      <AccountRibbon/><AccountRibbon bottom/>
      <div className="account-inner">
        <div className="account-stage-grid">
          <div className="account-form-shell">
          <section className="account-form-frame">
            <h1 id="account-page-title">{register?'Создайте аккаунт':'Войдите в свой кабинет'}</h1>
            {children}
          </section>
          </div>
          <div className="glass-stage">
            <div className="glass-back" aria-hidden="true"/>
            <section className="account-demo" aria-label="Демонстрационный кабинет клиента">
            <div className="demo-layout">
              <nav className="demo-nav" aria-label="Разделы демо-кабинета"><span className="glass-logo" title="Демо-режим"><img src="/assets/enowave-glass-mark.png" alt=""/>ENOWAVE</span>{sections.map(({id,title,icon:Icon})=><button type="button" key={id} aria-current={section===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={17} aria-hidden="true"/>{title}</button>)}</nav>
              <div ref={contentRef} className="demo-content">
                <div className="glass-heading">
                  <h2 tabIndex={-1} ref={titleRef}>{section==='overview'?<>Добро пожаловать<br/>в рабочее пространство</>:sections.find(item=>item.id===section)?.title}</h2>
                  <button type="button" aria-label="Сообщения и правки" onClick={()=>navigate('messages')}><Bell size={19}/></button>
                  <button type="button" aria-label="Настройки профиля" onClick={()=>navigate('settings')}><UserRound size={20}/></button>
                </div>
                <span className="glass-hint" data-overview={section==="overview"}>Демо-режим · Выберите раздел</span>
                <div className="demo-details" key={section}>
                  {section==='overview'&&<div className="glass-home">
                    {(['projects','messages'] as const).map(id=><button key={id} onClick={()=>navigate(id)}>
                      <strong>{id==='projects'?'Проекты':'Сообщения'}<ArrowRight size={16}/></strong>
                      {id==='projects'?<span className="glass-folders" aria-hidden="true"><i/><i/><i/><i/></span>:<img src={chatArt} alt=""/>}
                      <span><b>1</b>{id==='projects'?'в работе':'новое'}</span>
                    </button>)}
                    <button className="glass-progress" onClick={()=>navigate('projects')}>
                      <strong>Прогресс проекта</strong><b>72%</b><span>Разработка</span>
                      <svg aria-hidden="true" viewBox="0 0 240 110" preserveAspectRatio="none">
                        <defs><linearGradient id="demo-chart" x2="0" y2="1"><stop stopColor="#65ffda"/><stop offset="1" stopColor="#006bff" stopOpacity=".15"/></linearGradient></defs>
                        <path d="M0 98 C30 101 36 63 63 77S96 44 117 54S147 24 171 38S205 1 240 7V110H0" fill="url(#demo-chart)"/>
                        <path d="M0 98 C30 101 36 63 63 77S96 44 117 54S147 24 171 38S205 1 240 7" fill="none" stroke="#a2fff5" strokeWidth="2"/>
                      </svg>
                    </button>
                  </div>}
                  {section==='projects'&&<>
                    <div className="demo-panel demo-project">
                      <div className="demo-project-title"><div className="demo-project-art"><Layers3 size={27}/></div><div><strong>Редизайн корпоративного сайта</strong><p><span className="demo-tag">В разработке</span> Веб-дизайн · UX/UI</p><div className="demo-progress"><progress value={72} max={100} aria-label="Готовность проекта"/> <b>72%</b></div></div></div>
                      <ol className="demo-stages">{stages.map((stage,index)=><li key={stage} data-state={index<2?'done':index===2?'current':'next'}><span>{index<2?<Check size={12}/>:index+1}</span>{stage}</li>)}</ol>
                    </div>
                    <div className="demo-shortcuts"><button onClick={()=>navigate('messages')}><MessageSquare size={16}/> Последние сообщения <ChevronRight size={13}/></button><button onClick={()=>navigate('documents')}><Folder size={16}/> Файлы проекта <ChevronRight size={13}/></button></div>
                  </>}
                  {section==='requests'&&<div className="demo-panel"><strong>Макет главной страницы</strong><p>{approved?'Макет согласован в демо-режиме.':'Проверьте макет перед началом разработки.'}</p><button className="demo-action" onClick={()=>setApproved(!approved)}>{approved?'Отменить согласование':'Согласовать этап'}</button></div>}
                  {section==='messages'&&<div className="demo-panel"><strong>Команда ENOWAVE</strong><p>Привет! Макеты главной страницы согласованы. Начинаем разработку и сообщим, когда будет готова тестовая версия.</p><small>Сегодня, 14:27 · Редизайн корпоративного сайта</small></div>}
                  {section==='documents'&&<>
                    <div className="demo-filters" aria-label="Папки документов"><button type="button" aria-pressed={folder===null} onClick={()=>setFolder(null)}>Все документы</button>{folders.map((item,index)=><button type="button" key={item.title} aria-pressed={folder===index} onClick={()=>setFolder(index)}>{item.title}</button>)}</div>
                    <div className="demo-panel demo-files">{folders.filter((_,index)=>folder===null||folder===index).map(item=><details key={item.title} className="demo-disclosure"><summary><FileText size={16}/> {item.file}<span className="demo-tag">{item.type}</span></summary><p>{item.description}</p></details>)}</div>
                  </>}
                  {section==='domain'&&<div className="demo-panel"><strong>example.org</strong><p>Домен и хостинг активны</p><details className="demo-disclosure"><summary>Сроки продления</summary><p>Домен — 12 мая 2028 г.<br/>Хостинг — 1 июня 2028 г.</p></details></div>}
                  {section==='settings'&&<div className="demo-panel"><strong>Демо-клиент</strong><p>client@example.org</p><label><input type="checkbox" checked={notify} onChange={()=>setNotify(!notify)}/> Уведомления о сообщениях</label></div>}
                </div>
              </div>
            </div>
          </section>
          </div>
        </div>
      </div>
    </section>
    <section className="account-features" aria-labelledby="account-feature-title">
      <div className="account-inner">
        <div className="account-feature-grid">
          <h2 id="account-feature-title">{register?'Ваши проекты в одном пространстве':'Познакомьтесь с кабинетом до регистрации'}</h2>
          {features.filter(feature=>feature.id!==(register?'requests':'documents')).map(({id,title,text})=><button type="button" key={id} onClick={()=>navigate(id,true)}><img src={featureArt[id]} alt="" loading="lazy"/><div><strong>{title}<ArrowRight size={20}/></strong><p>{text}</p></div></button>)}
        </div>
        <p className="account-demo-note"><button type="button" className="demo-action" onClick={()=>navigate(register?'documents':'projects',true)}>Попробовать без регистрации <ArrowRight size={16}/></button> Переключайте разделы. Все данные в демо вымышлены.</p>
      </div>
    </section>
  </main>;
}

