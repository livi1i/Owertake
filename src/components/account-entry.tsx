import tasksArt from '../assets/account-showcase/tasks.webp';
import chatArt from '../assets/account-showcase/chat.webp';
import galleryArt from '../assets/account-showcase/gallery.webp';
import filesArt from '../assets/contacts-showcase/brief.webp';
const featureArt = {projects:galleryArt, requests:tasksArt, messages:chatArt, documents:filesArt};
import {useRef, useState, type ReactNode} from 'react';
import {ArrowRight, Bell, Check, ChevronRight, CircleHelp, FileText, Folder, House, Inbox, Layers3, MessageSquare, UserRound} from 'lucide-react';

import './account-showcase.css';
import './account-filaments.css';

const sections = [
  {id:'overview', title:'Обзор', icon:House},
  {id:'projects', title:'Проекты', icon:Folder},
  {id:'requests', title:'Заявки', icon:Inbox},
  {id:'messages', title:'Сообщения', icon:MessageSquare},
  {id:'documents', title:'Документы', icon:FileText},
  {id:'help', title:'Помощь', icon:CircleHelp},
] as const;
type Section = typeof sections[number]['id'];

const folders = [
  {title:'Договоры', file:'Договор сотрудничества', type:'PDF', description:'Предмет договора, сроки работы и порядок согласования этапов.'},
  {title:'Сметы', file:'Смета проекта', type:'XLS', description:'Оценка по этапам: аналитика, дизайн, разработка и тестирование.'},
  {title:'Материалы', file:'Прототип главной страницы', type:'FIG', description:'Структура главной страницы и сценарии взаимодействия с формой.'},
];
const stages = ['Аналитика','Дизайн','Разработка','Тестирование','Запуск'];
const requests = [
  {title:'Обновить форму заявки', status:'В работе', description:'Добавить выбор удобного способа связи. Изменение включено в текущий этап разработки.'},
  {title:'Подключить аналитику', status:'Согласовано', description:'Отслеживать отправку формы и переходы по кнопкам контактов.'},
];
const features = [
  {id:'projects', title:'Проекты', text:'Отслеживайте этапы и прогресс работы.', icon:Layers3},
  {id:'requests', title:'Заявки', text:'Создавайте запросы и получайте обновления.', icon:Inbox},
  {id:'messages', title:'Коммуникация', text:'Обсуждайте детали с командой.', icon:MessageSquare},
  {id:'documents', title:'Документы', text:'Храните договоры, сметы и материалы.', icon:Folder},
] as const;

export function AccountEntry({children, register}:{children:ReactNode;register:boolean}) {
  const [section, setSection] = useState<Section>(register?'documents':'projects');
  const [folder, setFolder] = useState<number|null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function navigate(next:Section, focus=false) {
    setSection(next);
    setFolder(null);
    if (focus) titleRef.current?.focus();
  }

  return <main id="main" className="interior-page account-interior account-showcase" data-account-mode={register?'register':'login'}>
    <section className="account-stage" aria-labelledby="account-page-title">
      <div className="account-inner">
        <div className="account-stage-grid">
          <div className="account-form-shell">
          <section className="account-form-frame">
            <h1 id="account-page-title">{register?'Создайте аккаунт':'Войдите в свой кабинет'}</h1>
            {children}
          </section>
          </div>
          <section className="account-demo" aria-label="Демонстрационный кабинет клиента">
            <div className="demo-toolbar"><span className="demo-badge">Демо-кабинет</span><button type="button" className="demo-alert" aria-label="Открыть сообщения" onClick={()=>navigate('messages')}><Bell size={17}/></button><span className="demo-profile"><UserRound size={16}/> Демо-клиент</span></div>
            <div className="demo-layout">
              <nav className="demo-nav" aria-label="Разделы демо-кабинета">{sections.map(({id,title,icon:Icon})=><button type="button" key={id} aria-current={section===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={17} aria-hidden="true"/>{title}</button>)}</nav>
              <div className="demo-content">
                <h2 tabIndex={-1} ref={titleRef}>{sections.find(item=>item.id===section)?.title}</h2>
                <div className="demo-details" key={section}>
                  {section==='overview'&&<div className="demo-panel"><strong>Ваше рабочее пространство</strong><p>Один активный проект, две заявки и три документа.</p><button className="demo-action" onClick={()=>navigate('projects')}>Открыть проект <ArrowRight size={15}/></button></div>}
                  {section==='projects'&&<>
                    <div className="demo-panel demo-project">
                      <div className="demo-project-title"><div className="demo-project-art"><Layers3 size={27}/></div><div><strong>Редизайн корпоративного сайта</strong><p><span className="demo-tag">В разработке</span> Веб-дизайн · UX/UI</p><div className="demo-progress"><progress value={72} max={100} aria-label="Готовность проекта"/> <b>72%</b></div></div></div>
                      <ol className="demo-stages">{stages.map((stage,index)=><li key={stage} data-state={index<2?'done':index===2?'current':'next'}><span>{index<2?<Check size={12}/>:index+1}</span>{stage}</li>)}</ol>
                    </div>
                    <div className="demo-shortcuts"><button onClick={()=>navigate('messages')}><MessageSquare size={16}/> Последние сообщения <ChevronRight size={13}/></button><button onClick={()=>navigate('documents')}><Folder size={16}/> Файлы проекта <ChevronRight size={13}/></button></div>
                  </>}
                  {section==='requests'&&requests.map(request=><details className="demo-panel demo-disclosure" key={request.title}><summary>{request.title}<span className="demo-tag">{request.status}</span></summary><p>{request.description}</p></details>)}
                  {section==='messages'&&<div className="demo-panel"><strong>Команда ENOWAVE</strong><p>Привет! Макеты главной страницы согласованы. Начинаем разработку и сообщим, когда будет готова тестовая версия.</p><small>Сегодня, 14:27 · Редизайн корпоративного сайта</small></div>}
                  {section==='documents'&&<>
                    <div className="demo-filters" aria-label="Папки документов"><button type="button" aria-pressed={folder===null} onClick={()=>setFolder(null)}>Все документы</button>{folders.map((item,index)=><button type="button" key={item.title} aria-pressed={folder===index} onClick={()=>setFolder(index)}>{item.title}</button>)}</div>
                    <div className="demo-panel demo-files">{folders.filter((_,index)=>folder===null||folder===index).map(item=><details key={item.title} className="demo-disclosure"><summary><FileText size={16}/> {item.file}<span className="demo-tag">{item.type}</span></summary><p>{item.description}</p></details>)}</div>
                  </>}
                  {section==='help'&&<div className="demo-panel"><strong>Как пользоваться кабинетом</strong><p>В «Проектах» видны этапы, в «Заявках» — ход дополнительных работ, а в «Документах» — материалы по проекту.</p></div>}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
    <section className="account-features" aria-labelledby="account-feature-title">
      <div className="account-inner">
        <div className="account-feature-grid">
          <h2 id="account-feature-title">{register?'Ваши проекты в одном пространстве':'Познакомьтесь с кабинетом до регистрации'}</h2>
          {features.filter(feature=>feature.id!==(register?'requests':'documents')).map(({id,title,text})=><button type="button" key={id} onClick={()=>navigate(id,true)}><img src={featureArt[id]} alt="" loading="lazy"/><div><strong>{title}<ArrowRight size={20}/></strong><p>{text}</p></div></button>)}
        </div>
        <p className="account-demo-note"><button type="button" className="demo-action" onClick={()=>navigate(register?'documents':'projects',true)}>Попробовать без регистрации <ArrowRight size={16}/></button> Переключайте разделы. Все данные в демо вымышлены.</p>
      </div>
    </section>
  </main>;
}
