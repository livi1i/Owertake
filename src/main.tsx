import {mailCode} from './lib/mail-code';
import {bindTypography} from './lib/russian-type';
import React, { useEffect, useId, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { LoadBoundary } from "./components/load-boundary";

import { LazyMotion, MotionConfig, m, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  Plus,
  Minus,
  X,
  Code2,
  Layers,
  Send,
  Workflow,
  MessageSquare,
  Check,
  ChevronDown,
  Command,
  Globe,
  UserRound,
  LockKeyhole,
  LogOut,
  LayoutDashboard,
  FolderOpen,
  FileText,
  Settings,
  Calculator,
  SlidersHorizontal, Database, Sparkles, Zap, Gem,
  Clock,
  CheckCircle2,
  Download,
  LoaderCircle,
  Users,
  Mail,
} from "lucide-react";
import "./style.css";
import "./premium.css";
import "./polish.css";
import "./components/catalog-common.css";
import { PageScrollbar } from "./components/page-scrollbar";
import { LegalPage, legalTitles, ConsentLabel, LEGAL_VERSION } from "./components/legal-pages";
import { PriceMatch } from "./components/price-match";
import { LEAD_HANDOFF_KEY, type LeadPrefill } from "./components/lead-section";
import {publicOnly} from "./lib/public-only";
import { CookiePreferences } from "./components/cookie-preferences";
import {contactTelegram} from "./lib/contact-links";
import "./soft-digital.css";
import "./studio.css";
import "./refinement.css";

const ServiceCatalog = React.lazy(() => import("./components/service-catalog").then(m=>({default:m.ServiceCatalog})));
const ProjectCalculator = React.lazy(() => import("./components/project-calculator").then(m => ({default:m.ProjectCalculator})));
const BriefWizard = React.lazy(() => import("./components/brief-wizard").then(m => ({default:m.BriefWizard})));
const FaqPage = React.lazy(() => import("./components/faq-page").then(m => ({default:m.FaqPage})));
const ContactsPage = React.lazy(() => import("./components/contacts-page").then(m => ({default:m.ContactsPage})));
const PortfolioPage = React.lazy(() => import("./components/portfolio-page").then(m => ({default:m.PortfolioPage})));
const NotFound = React.lazy(() => import("./components/not-found").then(m => ({default:m.NotFound})));
import {serviceCategoryUrl} from "./lib/services";
import {directionArtwork,directions} from "./components/studio-directions";
import {catalogArt} from "./components/catalog-artwork";
import menuEstimateArt from "./assets/products/direction-estimate.webp";
import "./studio-finish.css";
import "./studio-navigation.css";
import "./overtake-design.css";
import "./components/brand-fonts.css";
import {api,services,type User,type Project,type Content} from "./lib/app-shared";
import {Logo} from "./components/logo";
import {AccountEntry} from "./components/account-entry";
import "./interior.css";
import "./components/products-menu.css";
const AboutPage = React.lazy(() => import("./components/about-page").then(m => ({default:m.AboutPage})));
const HomePage = React.lazy(() => import("./components/home-page").then(m=>({default:m.HomePage})));
const Dashboard = React.lazy(() => import("./components/dashboard").then(m=>({default:m.Dashboard})));
const Os5Workspace=React.lazy(()=>import("./components/os5-workspace").then(m=>({default:m.Os5Workspace})));
function PublicBriefRedirect() {
  useEffect(() => { location.replace("/#request"); },[]);
  return <main id="main" className="catalog-page site-route-loading"><a href="/#request">Перейти к контактам</a></main>;
}
function App() {
  const [effectsPaused, setEffectsPaused] = useState(false);
  const [scrolled, setScrolled] = useState(window.scrollY>24);
  useEffect(()=>{
    const update=()=>setScrolled(window.scrollY>24);
    update();
    window.addEventListener("scroll",update,{passive:true});
    return ()=>window.removeEventListener("scroll",update);
  },[]);
  const [os5Enabled,setOs5Enabled]=useState<boolean|null>(null);
  const os5Route=/^\/cabinet(?:\/[a-z-]+)?$/.test(location.pathname);
  useEffect(()=>{if(publicOnly)return;api("os5/status").then(value=>setOs5Enabled(Boolean(value.enabled))).catch(()=>setOs5Enabled(false));},[]);
  useEffect(()=>{if(os5Enabled && location.pathname==="/" && location.hash==="#cabinet") location.replace("/cabinet");},[os5Enabled]);
  const serviceMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event:PointerEvent) => {
      if (serviceMenu.current && !serviceMenu.current.contains(event.target as Node)) serviceMenu.current.open = false;
    };
    document.addEventListener("pointerdown",close);
    return () => document.removeEventListener("pointerdown",close);
  },[]);
  useEffect(() => {
    document.documentElement.classList.toggle("effects-paused", effectsPaused);
    return () => document.documentElement.classList.remove("effects-paused");
  }, [effectsPaused]);
  useEffect(() => {
    const update = () =>
      document.documentElement.classList.toggle("page-hidden", document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      document.documentElement.classList.remove("page-hidden");
    };
  }, []);
  const registerFromCabinet = location.pathname === "/account" && new URLSearchParams(location.search).get("register") === "1";
  const registrationPage = location.pathname === "/register" || registerFromCabinet;
  const accountPage = location.pathname === "/account" || registrationPage;
  const [user, setUser] = useState<User | null>(null),
    [content, setContent] = useState<Content>({
      projects: [],
      prices: {},
      contacts: {},
    }),
    [contentStatus, setContentStatus] = useState<'loading'|'ready'|'error'>('loading'),
    [route, setRoute] = useState(location.hash || "#home"),
    [modal, setModal] = useState(""),
    [selected] = useState(services[0].name),
    [homeLead, setHomeLead] = useState<LeadPrefill>(),
    [toast, setToast] = useState(""),
    [authReady, setAuthReady] = useState(false);
  function loadContent() {
    setContentStatus('loading');
    api("content").then(data=>{setContent({...data,projects:data.projects.map((p:Content['projects'][number])=>p.slug==='motor-pskov'&&p.title==='Мотор'?{...p,title:'Мотор Псков'}:p)});setContentStatus('ready');})
      .catch(()=>setContentStatus('error'));
  }
  useEffect(() => {
    if (publicOnly) setAuthReady(true);
    else api("me")
      .then((j) => setUser(j.user))
      .catch(() => {})
      .finally(() => setAuthReady(true));
    loadContent();
    if (!publicOnly && location.pathname === "/" && location.hash === "#request") {
      try {
        const saved = JSON.parse(sessionStorage.getItem(LEAD_HANDOFF_KEY) || "null");
        sessionStorage.removeItem(LEAD_HANDOFF_KEY);
        if (typeof saved?.service === "string" && typeof saved?.description === "string") setHomeLead(saved);
      } catch {}
    }
    const h = () => {
      setRoute(location.hash || "#home");
    };
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const order = (service = "Обсуждение проекта", context = "") => {
    const prefill = {service:typeof service === "string" ? service : "Обсуждение проекта",description:context};
    if (location.pathname === "/" && !location.hash.startsWith("#cabinet")) {
      setModal("");
      setHomeLead(prefill);
      if (location.hash !== "#request") history.pushState(null,"","#request");
      setRoute("#request");
      return;
    }
    if (!publicOnly) try { sessionStorage.setItem(LEAD_HANDOFF_KEY, JSON.stringify(prefill)); } catch {}
    location.href = "/#request";
  };
  const discussPrice = () => order("Сравнение стоимости", "Есть предложение от другого исполнителя. Хочу сравнить состав работ и обсудить стоимость.");
  const openLogin = () => {
    if (user) location.href = os5Enabled?"/cabinet":"/#cabinet";
    else if (location.pathname !== "/account") location.href="/account";
    else document.querySelector<HTMLInputElement>(".account-form-frame input[name=email]")?.focus();
  };
  const enterAccount = async () => {
    const status = os5Enabled ?? Boolean((await api("os5/status").catch(()=>({enabled:false}))).enabled);
    const next = new URLSearchParams(location.search).get("next") || "";
    const cabinet = /^\/cabinet(?:\/[a-z-]+)?(?:\?[^\\#]*)?$/.test(next) ? next : "/cabinet";
    location.assign(status ? cabinet : "/account");
  };
  const logout = async () => {
    await api("logout", {});
    setUser(null);
    if(os5Route) location.href="/";
    else location.hash = "#home";
  };
  const catalogPath = location.pathname === "/price" || location.pathname === "/service" || location.pathname.startsWith("/service/");
  const dashboard = !publicOnly && (route.startsWith("#cabinet") || accountPage || location.pathname === "/admin");
  const isHome = location.pathname === "/" && !dashboard;
  const integratedNav = location.pathname.startsWith("/portfolio/") || catalogPath || ["/portfolio","/about","/contacts"].includes(location.pathname)
    || accountPage;
  const knownRoute = document.getElementById("root")?.dataset.httpStatus !== "404" && !(publicOnly && /^\/(account|register|admin|cabinet|brief|personal-data-consent|marketing-consent|cookies)(?:\/|$)/.test(location.pathname)) && (os5Route || ["/","/about","/account","/register","/admin","/contacts","/faq","/brief","/calculator","/service","/price","/portfolio",...Object.keys(legalTitles)].includes(location.pathname) || /^\/(service|portfolio)\/[a-z0-9-]+$/.test(location.pathname));
  const legalPath = legalTitles[location.pathname] ? location.pathname : "";
  if(os5Route && !publicOnly) {
    if(!authReady||os5Enabled===null) return <main id="main" className="catalog-page"><p role="status">Загружаем рабочее пространство…</p></main>;
    if(os5Enabled && user) return <React.Suspense fallback={<p role="status">Загружаем CRM…</p>}><Os5Workspace user={user} logout={logout}/></React.Suspense>;
    return <main id="main" className="catalog-page"><a href="/">На сайт ENOWAVE</a><h1>Рабочее пространство ENOWAVE</h1>
      {user?<p>CRM 5.0 пока недоступна. <a href={user.role==="admin"?"/admin":"/account"}>Перейти в существующий кабинет</a></p>:
        <a className="btn purple" href="/account">Войти в кабинет</a>}
      {modal==="auth"&&<Modal effectsPaused={effectsPaused} close={()=>setModal("")} title="Вход"><Auth onSuccess={async()=>{const data=await api("me");setUser(data.user);setModal("");}}/></Modal>}
    </main>;
  }
  return (
    <MotionConfig reducedMotion={effectsPaused ? "always" : "user"}>
      <PageScrollbar />
      <a className="skip" href="#main">
        Перейти к содержимому
      </a>
      <header className={`header archive-nav ${isHome ? "home-nav" : integratedNav || !knownRoute ? "integrated-nav" : "interior-nav"}${scrolled ? " nav-scrolled" : ""}`}>
        <a className="archive-home-link" href="/" aria-label="Главная">
          <Logo/>
        </a>
        <nav className="nav" aria-label="Главное меню">
          <div className="product-nav" data-current={catalogPath || undefined}>
            <a href="/service" aria-current={catalogPath?"page":undefined}>Продукты</a>
            <details className="service-menu" ref={serviceMenu} onKeyDown={event => {
            if (event.key === "Escape" && event.currentTarget.open) {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}>
            <summary aria-label="Меню продуктов"><ChevronDown size={15} aria-hidden="true"/></summary>
            <div className="service-menu-panel" onClick={event=>{
              if ((event.target as HTMLElement).closest("a")) {
                if(serviceMenu.current) serviceMenu.current.open=false;
              }
            }}>
              <div className="service-menu-scroll">
              <div className="service-menu-catalog">
                <div className="service-menu-heading"><strong>Продукты и решения</strong><a className="menu-catalog-link" href="/service#service-products">Весь каталог</a></div>
                <div className="service-menu-grid">{directions.map(({category,name,text,slug}) => <a key={category} href={serviceCategoryUrl(category)+"#service-products"}>
                  <span className="service-menu-icon"><img src={catalogArt(slug) ?? directionArtwork(category,undefined,true).src} alt="" width={42} height={42} loading="lazy"/></span><span><strong>{name}</strong><small>{text}</small></span>
                </a>)}</div>
              </div>
              <div className="menu-calculator">
                <div className="menu-estimate-art" aria-hidden="true"><img src={menuEstimateArt} alt="" loading="lazy"/></div>
                <strong className="menu-estimate-heading"><Calculator aria-hidden="true"/> Калькулятор проекта</strong>
                <p>Подберите объём, функции и сроки под вашу задачу. Смета обновится сразу.</p>
                <ol className="menu-estimate-steps">
                  {([[SlidersHorizontal,"Выберите услуги"],[Clock,"Настройте объём"],[Database,"Получите расчёт"]] as const).map(([StepIcon,label])=>{
                    return <li key={label}><StepIcon size={18} aria-hidden="true"/>{label}</li>;
                  })}
                </ol>
                <a className="menu-estimate-link" href="/service#calculator">Рассчитать стоимость</a>
              </div>
              <div className="menu-recommendations" aria-label="Рекомендуем">
                <strong><Sparkles size={18} aria-hidden="true"/> Рекомендуем</strong>
                <a href="/service#formats"><Zap size={18} aria-hidden="true"/> Готовые комплекты для бизнеса</a>
                <a href="/service#service-products"><Layers size={18} aria-hidden="true"/> Популярные решения</a>
                <a href="/service#request"><Gem size={18} aria-hidden="true"/> Индивидуальная разработка</a>
              </div>
              </div>
            </div>
            </details>
          </div>
          <a href="/portfolio" aria-current={location.pathname.startsWith("/portfolio")?"page":undefined}>
            <span>Портфолио</span>
          </a>
          <a href="/about" aria-current={location.pathname==="/about"?"page":undefined}>
            <span>О компании</span>
          </a>
        </nav>
        <div className="header-actions">
          {!publicOnly && <button className="login-link" aria-label={user ? "Личный кабинет" : "Вход"} onClick={openLogin}>
            <UserRound size={16} aria-hidden="true"/><span className="login-label">{user ? "Кабинет" : "Вход"}</span>
          </button>}
          <a className="archive-header-contact" href="/contacts"><span>Связаться с нами</span></a>
        </div>
      </header>
      {!knownRoute ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Страница не найдена</main>}><NotFound /></React.Suspense> : (location.pathname === "/admin" && user && user.role!=="admin") ? <main className="catalog-page" id="main"><h1>Доступ только для команды</h1><a className="catalog-home-link" href="/account">Открыть свой кабинет →</a></main> : (location.pathname === "/portfolio" || location.pathname.startsWith("/portfolio/")) ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем портфолио…</main>}><PortfolioPage content={content} status={contentStatus} onRetry={loadContent} effectsPaused={effectsPaused} /></React.Suspense> : location.pathname === "/about" ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем страницу…</main>}><AboutPage contacts={content.contacts} /></React.Suspense> : location.pathname === "/contacts" ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем контакты…</main>}><ContactsPage contacts={content.contacts} /></React.Suspense> : location.pathname === "/faq" ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем вопросы…</main>}><FaqPage contacts={content.contacts} /></React.Suspense> : location.pathname === "/brief" ? (!authReady ? <main id="main" className="catalog-page site-route-loading" role="status">Загружаем страницу…</main> : user ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем бриф…</main>}><BriefWizard user={user} /></React.Suspense> : <PublicBriefRedirect/>) : location.pathname === "/calculator" ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем параметры проекта…</main>}><ProjectCalculator prices={content.prices} contacts={content.contacts} /></React.Suspense> : catalogPath ? <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем продукты и решения…</main>}><ServiceCatalog effectsPaused={effectsPaused} path={location.pathname} prices={content.prices} contacts={content.contacts} /></React.Suspense> : legalPath ? <LegalPage path={legalPath} contacts={content.contacts} /> : accountPage && authReady && (!user || registrationPage) ? <AccountEntry register={registrationPage}><Auth initialTab={registrationPage?"register":"login"} standalone onSuccess={enterAccount}/></AccountEntry> : dashboard ? (!authReady ? <main id="main" className="cabinet-entry site-route-loading" role="status">Загружаем личный кабинет…</main> :
        <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем кабинет…</main>}><Dashboard
          user={user}
          content={content}
          setContent={setContent}
          order={order}
          login={() => setModal("auth")}
          logout={logout}
          notify={setToast}
        /></React.Suspense>
      ) : (
        <React.Suspense fallback={<main id="main" className="catalog-page site-route-loading" role="status">Загружаем главную…</main>}><HomePage content={content} openLogin={openLogin} effectsPaused={effectsPaused} prefill={homeLead} onRequest={order}/></React.Suspense>
      )}
      <footer className="studio-footer overtake-footer archive-footer archive-home-footer">

        <div className="studio-footer-main">
          <div className="footer-brand"><a href="/" aria-label="ENOWAVE — главная"><Logo/></a><p>Цифровое агентство</p></div>
          <nav aria-label="Начать проект"><h2>Начать проект</h2><a href="/calculator">Калькулятор</a><a href="/contacts">Контакты</a>{!publicOnly&&<a href={os5Enabled?"/cabinet":"/account"}>Личный кабинет</a>}</nav>
          <nav aria-label="Агентство"><h2>Агентство</h2><a href="/service">Продукты и решения</a><a href="/portfolio">Портфолио</a><a href="/about">О компании</a></nav>
          <div className="footer-connect"><h2>Связаться</h2><a href="tel:+79517506700">+7 (951) 750-67-00</a><a href="tel:+79052950349">+7 (905) 295-03-49</a><a href="/contacts">Контакты</a><a href="/faq">Вопросы и ответы</a><a href="/legal">Реквизиты</a></div>
        </div>
        <div className="studio-footer-legal">
          <span>© {new Date().getFullYear()} ENOWAVE</span>
          <nav aria-label="Документы сайта">
            <a href="/privacy">Политика обработки персональных данных</a>
            {!publicOnly&&<a href="/personal-data-consent">Согласие на обработку данных</a>}
            <a href="/terms">Пользовательское соглашение</a>
            {!publicOnly&&<a href="/cookies">Файлы cookie</a>}
          </nav>
          <button className="motion-control" aria-pressed={effectsPaused} onClick={() => setEffectsPaused(!effectsPaused)}>{effectsPaused ? "Включить анимации" : "Приостановить анимации"}</button>
        </div>
      </footer>
      <div className="notice-dock">
        {!publicOnly&&<CookiePreferences effectsPaused={effectsPaused}/>}
      </div>
      <PriceMatch effectsPaused={effectsPaused} allowed={!publicOnly && !isHome && !dashboard && !modal && !legalPath && location.pathname !== "/brief" && knownRoute} onDiscuss={discussPrice}/>
      {modal && (
        <Modal
          effectsPaused={effectsPaused}
          close={() => setModal("")}
          title={
            modal === "auth"
              ? "Вход"
              : modal === "service"
                  ? selected
                  : modal === "case"
                    ? "Концепция проекта"
                    : modal === "privacy"
                      ? "Обработка персональных данных"
                      : "Официальная информация"
          }
        >
          {modal === "auth" ? (
            <Auth
              initialTab={registerFromCabinet ? "register" : "login"}
              onSuccess={async () => {
                const j = await api("me");
                setUser(j.user);
                setModal("");
                if(!os5Route) location.href = os5Enabled?"/cabinet":"/#cabinet";
              }}
            />
          ) : modal === "service" ? (
            <div className="service-detail">
              <p>{services.find((s) => s.name === selected)?.text}</p>
              <h3>Что входит в работу</h3>
              <ul>
                <li>Обсуждение задачи и согласование требований</li>
                <li>Проектирование и подготовка решения</li>
                <li>Реализация и промежуточные согласования</li>
                <li>Тестирование, передача и запуск</li>
              </ul>
              <p className="muted">
                Стоимость и сроки фиксируются в договоре после обсуждения объёма
                работ.
              </p>
              <button className="btn purple" onClick={() => order(selected)}>
                Обсудить задачу
              </button>
            </div>
          ) : modal === "case" ? (
            <CaseDetail project={JSON.parse(selected)} order={() => order()} />
          ) : modal === "privacy" ? (
            <div className="legal-copy">
              <p>
                Сайт находится на этапе подготовки к запуску. Не отправляйте
                чувствительные данные.
              </p>
              <p>
                При отправке формы сохраняются имя, контакт, описание задачи и
                время обращения. При регистрации также сохраняются адрес почты и
                защищённый хеш пароля. Данные используются для работы с
                обращениями и предоставления доступа к кабинету.
              </p>
              <p>
                Для входа используется необходимый cookie сессии. Рекламные
                cookie не используются.
              </p>
              <p>
                До коммерческого запуска владелец должен указать сведения об
                операторе, сроки хранения, порядок отзыва согласия и контакт для
                обращений. Окончательная редакция политики требует утверждения
                владельцем.
              </p>
            </div>
          ) : (
            <div className="legal-copy">
              <p>
                ENOWAVE готовится к запуску. Работа с клиентами планируется
                через ИП по договору.
              </p>
              <p>
                {content.contacts.legal ||
                  "ФИО индивидуального предпринимателя, ИНН и ОГРНИП ещё не добавлены владельцем."}
              </p>
              <p>
                {content.contacts.address ||
                  "Адрес офиса и график работы будут опубликованы после подтверждения."}
              </p>
              <p>
                Договоры, условия оплаты и реквизиты согласуются до начала
                работ. Онлайн-оплата и электронное подписание пока не
                подключены.
              </p>
            </div>
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={20} />
          {toast}
          <button aria-label="Закрыть уведомление" onClick={() => setToast("")}>
            <X size={17} />
          </button>
        </div>
      )}
    </MotionConfig>
  );
}
function CaseDetail({
  project,
  order,
}: {
  project: Project;
  order: () => void;
}) {
  return (
    <div className="case-detail">
      <span className="eyebrow muted">{project.category}</span>
      <h3>{project.title}</h3>
      <p>{project.description}</p>
      {project.image && <img src={project.image} alt={project.title} />}
      <p>
        Фокус решения: выразительный интерфейс, удобство на мобильных
        устройствах и возможность дальнейшего развития.
      </p>
      {project.url && (
        <a
          className="text-link"
          href={project.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Открыть проект
        </a>
      )}
      <button className="btn purple" onClick={order}>
        Хочу обсудить похожий проект
      </button>
    </div>
  );
}
const loadDialogMotion = () => import("./components/dialog-motion").then(module => module.dialogMotion);

function Modal({
  title,
  close,
  children,
  effectsPaused,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  effectsPaused: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion() || effectsPaused;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const list = ref.current?.querySelectorAll<HTMLElement>(
          'button,a[href],input,select,textarea,[tabindex="0"]',
        );
        if (!list?.length) return;
        const first = list[0],
          last = list[list.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", h);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", h);
      previous?.focus();
    };
  }, []);
  return (
    <LazyMotion features={loadDialogMotion}><m.div
      className="modal-backdrop"
      initial={reduce ? false : {opacity:0}}
      animate={{opacity:1}}
      transition={{duration:.18}}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <m.div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="modal"
        initial={reduce ? false : {y:12,scale:.985}}
        animate={{y:0,scale:1}}
        transition={{duration:.28,ease:[.22,1,.36,1]}}
      >
        <button
          className="modal-close"
          aria-label="Закрыть окно"
          onClick={close}
        >
          <X />
        </button>
        <h2 id="modal-title">{title}</h2>
        {children}
      </m.div>
    </m.div></LazyMotion>
  );
}
function Auth({ onSuccess, initialTab = "login", standalone=false }: {
  onSuccess: () => void | Promise<void>; initialTab?: "login" | "register"; standalone?:boolean;
}) {
  const [tab, setTab] = useState(initialTab),
    [error, setError] = useState(""),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    [passwordVisible, setPasswordVisible] = useState(false),
    [info, setInfo] = useState(standalone && initialTab === "login" && new URLSearchParams(location.search).has("registered") ? "Аккаунт создан. Войдите с вашей почтой и паролем." : "");
  const [verification,setVerification]=useState<{email:string;challenge:string}|null>(null);
  const [verificationError,setVerificationError]=useState('');
  const [resendAt,setResendAt]=useState(0);
  const [seconds,setSeconds]=useState(0);
  useEffect(()=>{
    if(!verification)return;
    const update=()=>setSeconds(Math.max(0,Math.ceil((resendAt-Date.now())/1000)));
    update();
    const timer=window.setInterval(update,1000);
    return ()=>window.clearInterval(timer);
  },[resendAt,verification]);
  function acceptChallenge(next:{email:string;challenge:string;resendAfter:number}){
    setVerification(next);
    setSeconds(next.resendAfter);
    setResendAt(Date.now()+next.resendAfter*1000);
    setVerificationError('');
  }
  const pendingPassword=useRef("");
  function finishRegistration(){
    if (standalone) {
      const query=new URLSearchParams({registered:"1"});
      const next=new URLSearchParams(location.search).get("next");
      if(next)query.set("next",next);
      location.assign("/account?"+query);
      return;
    }
    setVerification(null);
    setTab("login");
    setPasswordVisible(false);
    setInfo("Аккаунт создан. Теперь войдите с вашей почтой и паролем.");
  }
  const errorId = useId();
  const passwordId = useId();
  const errorProps = (name: string) => ({
    "aria-invalid": fieldErrors[name] ? true : undefined,
    "aria-describedby": fieldErrors[name] ? `${errorId}-${name}` : undefined,
  });
  const feedback = (name: string) => fieldErrors[name] && (
    <p className="auth-feedback auth-field-feedback" id={`${errorId}-${name}`} role="alert">
      <CircleAlert size={16} aria-hidden="true" />
      <span>{fieldErrors[name]}</span>
    </p>
  );
  if(verification) return <form className="auth-form verify-email" onSubmit={async event=>{
    event.preventDefault();
    if(busy)return;
    const code=new FormData(event.currentTarget).get('code');
    setBusy(true);
    setVerificationError('');
    try{
      await api("register/confirm",{...verification,code});
      try {
        await api("login",{email:verification.email,password:pendingPassword.current,remember:false});
        await onSuccess();
      } catch {
        finishRegistration();
      } finally {
        pendingPassword.current="";
      }
    }catch(error){setVerificationError((error as Error).message);}
    finally{setBusy(false);}
  }}>
    <h2>Подтвердите почту</h2>
    <p>Отправили четырёхзначный код на <strong>{verification.email}</strong>. Код действует 10 минут.</p>
    <label>Код подтверждения<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4}" maxLength={4} required autoFocus key={verification.challenge}/></label>
    {verificationError&&<p className="auth-feedback" role="alert">{verificationError}</p>}
    <button className="btn account-submit" disabled={busy}>Подтвердить и создать аккаунт</button>
    <button type="button" className="btn resend-code" disabled={busy||seconds>0} onClick={async()=>{
      setBusy(true);setVerificationError('');
      try{acceptChallenge(await api("register/resend",verification));}
      catch(error){setVerificationError((error as Error).message);}
      finally{setBusy(false);}
    }}>{seconds>0?`Отправить новый код через ${seconds} с`:'Отправить новый код'}</button>
    <button type="button" className="btn change-email" disabled={busy} onClick={()=>{pendingPassword.current="";setVerification(null)}}>Изменить почту</button>
  </form>;
  return (
    <>
      {!standalone&&<div className="auth-tabs">
        <button
          type="button"
          aria-pressed={tab === "login"}
          className={tab === "login" ? "active" : ""}
          onClick={() => {
            setTab("login");
            setPasswordVisible(false);
            setError("");
            setFieldErrors({});
          }}
        >
          Войти
        </button>
        <button
          type="button"
          aria-pressed={tab === "register"}
          className={tab === "register" ? "active" : ""}
          onClick={() => {
            setTab("register");
            setPasswordVisible(false);
            setError("");
            setFieldErrors({});
          }}
        >
          Создать аккаунт
        </button>
      </div>}
      <form
        className="auth-form"
        noValidate
        onChange={({ target }) => {
          if (!(target instanceof HTMLInputElement)) return;
          if (error) setError("");
          if (fieldErrors[target.name]) {
            setFieldErrors((previous) => ({ ...previous, [target.name]: "" }));
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setError("");
          const form = e.currentTarget;
          const messages: Record<string, string> = {
            name: "Укажите ваше имя.",
            email: "Введите электронную почту.",
            password: "Введите пароль.",
            confirmation: "Повторите пароль.",
            consent: "Подтвердите согласие на обработку данных.",
          };
          const errors: Record<string, string> = {};
          let firstInvalid: HTMLInputElement | undefined;
          for (const name of Object.keys(messages)) {
            const field = form.elements.namedItem(name);
            if (!(field instanceof HTMLInputElement) || field.validity.valid) continue;
            errors[name] = field.validity.typeMismatch ? "Проверьте формат почты, например name@example.com."
              : field.validity.tooShort ? "Введите пароль из 10 символов или больше."
              : messages[name];
            firstInvalid ??= field;
          }
          const confirmation=form.elements.namedItem("confirmation");
          const password=form.elements.namedItem("password");
          if(confirmation instanceof HTMLInputElement && password instanceof HTMLInputElement && confirmation.value && confirmation.value!==password.value) {
            errors.confirmation="Пароли не совпадают.";
            firstInvalid ??= confirmation;
          }
          setFieldErrors(errors);
          if (firstInvalid) {
            firstInvalid.focus();
            return;
          }
          setBusy(true);
          const f = Object.fromEntries(new FormData(form));
          delete f.confirmation;
          try {
            if (tab === "register") {
              pendingPassword.current=String(f.password);
              acceptChallenge(await api("register", { ...f, consent: !!f.consent, consentVersion: LEGAL_VERSION }));
            } else {
              await api("login", standalone ? {...f,remember:f.remember==="on"} : f);
              await onSuccess();
            }
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {tab === "register" && (
          <div>
            <label className={standalone?"account-email-field":undefined}><span className={standalone?"account-field-label":undefined}>Ваше имя</span>{standalone&&<UserRound size={18} aria-hidden="true"/>}<input name="name" autoComplete="name" placeholder={standalone?"Имя":undefined} required maxLength={80} {...errorProps("name")} /></label>
            {feedback("name")}
          </div>
        )}
        <div>
          <label className={standalone?"account-email-field":undefined}>
            <span className={standalone?"account-field-label":undefined}>Электронная почта</span>
            {standalone&&<Mail size={18} aria-hidden="true"/>}
            <input name="email" type="email" autoComplete="email" placeholder={standalone?"Email":undefined} required spellCheck={false} {...errorProps("email")} />
          </label>
          {feedback("email")}
        </div>
        <div>
          <label className={standalone?"account-field-label":undefined} htmlFor={passwordId}>Пароль</label>
          <div className="auth-password">
            {standalone&&<LockKeyhole className="account-password-icon" size={18} aria-hidden="true"/>}
            <input
              id={passwordId}
              name="password"
              type={passwordVisible ? "text" : "password"}
              spellCheck={false}
              autoCapitalize="none"
              autoComplete={tab === "login" ? "current-password" : "new-password"}
              required
              minLength={tab === "register" ? 10 : 1}
              maxLength={128}
              placeholder={standalone?"Пароль":undefined}
              {...errorProps("password")}
            />
            <button
              className="auth-password-toggle"
              type="button"
              aria-label={passwordVisible ? "Скрыть пароль" : "Показать пароль"}
              aria-controls={passwordId}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
            </button>
          </div>
          {feedback("password")}
        </div>
        {tab === "register" && (
          <>
            {standalone&&<div><label className="account-email-field"><span className="account-field-label">Повторите пароль</span><LockKeyhole size={18} aria-hidden="true"/>
              <input name="confirmation" placeholder="Повторите пароль" type={passwordVisible?"text":"password"} autoComplete="new-password" required maxLength={128} {...errorProps("confirmation")}/>
            </label>{feedback("confirmation")}</div>}
            <small className="muted">Не менее 10 символов.</small>
            <ConsentLabel purpose="для создания аккаунта" {...errorProps("consent")} />
            {feedback("consent")}
          </>
        )}
        {standalone&&tab==="login"&&<div className="account-options">
          <label><input type="checkbox" name="remember"/> Запомнить меня</label>
          <a href="/contacts">Не удаётся войти?</a>
        </div>}
        {info && (
          <p className="success" role="status">
            {info}
          </p>
        )}
        {error && (
          <p className="auth-feedback auth-server-feedback" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        <button className={standalone?"btn account-submit":"btn purple full"} disabled={busy}>
          {busy ? (
            <LoaderCircle className="spin" size={18} />
          ) : tab === "login" ? (
            standalone ? "Войти" : "Войти в кабинет"
          ) : (
            standalone ? "Создать аккаунт" : "Зарегистрироваться"
          )}
          {!standalone && <ArrowRight size={17} aria-hidden="true" />}
        </button>
        {!standalone&&<p className="form-note">
          <LockKeyhole size={14} /> Доступ только к вашим проектам и переписке.
        </p>}
        {tab==="login"&&<p className="account-mode-link"><a href="/account?recover=1">Забыли пароль?</a></p>}
        {standalone&&<p className="account-mode-link">{tab==="login"?"Нет аккаунта? ":"Уже есть аккаунт? "}
          <a href={(tab==="login"?"/register":"/account") + (new URLSearchParams(location.search).has("next") ? "?" + new URLSearchParams({next:new URLSearchParams(location.search).get("next") || ""}) : "")}>{tab==="login"?"Зарегистрироваться":"Войти"}</a>
        </p>}
      </form>
    </>
  );
}
if (location.pathname === "/" && location.hash === "#home") {
  history.replaceState(history.state, "", location.pathname + location.search);
}

const recovering=location.pathname==='/account'&&new URLSearchParams(location.search).has('recover');
const token=recovering?location.hash.slice(1):'';
if(token)history.replaceState(null,'','/account?recover=1');
function Recover(){
  const [msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
  return <main className="mail-copy"><section><strong>ENOWAVE</strong>
    <h1>{token?'Новый пароль':'Восстановление доступа'}</h1>
    {!done&&<form onSubmit={async e=>{
      e.preventDefault();
      if(busy)return;
      const data=new FormData(e.currentTarget),password=data.get('password');
      if(token&&password!==data.get('repeat'))return setMsg('Пароли не совпадают');
      setBusy(true);
      try{
        await api('recovery',token?{token,password}:{email:data.get('email')});
        setDone(true);
        setMsg(token?'Пароль изменён. Войдите с новым паролем.':'Если адрес зарегистрирован, на него придёт ссылка. Она действует 15 минут. Проверьте также спам.');
      }catch(err){setMsg(err instanceof Error?err.message:'Повторите попытку позже')}
      finally{setBusy(false)}
    }}>
      {token?<><label>Новый пароль от 12 символов<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
        <label>Повторите пароль<input name="repeat" type="password" autoComplete="new-password" required/></label></>:<label>Почта аккаунта<input name="email" type="email" required autoComplete="email"/></label>}
      <button disabled={busy}>{busy?'Подождите…':token?'Сохранить пароль':'Получить ссылку'}</button>
    </form>}
    <p role="status">{msg}</p><a style={{color:'inherit'}} href="/account">Вернуться ко входу</a>
  </section></main>
}
function CopyMailCode(){
  const [status,setStatus]=useState('');
  const field=useRef<HTMLInputElement>(null);
  async function copy(){
    try {
      await navigator.clipboard.writeText(mailCode);
      setStatus('Код скопирован. Вернитесь во вкладку регистрации.');
    } catch {
      field.current?.select();
      setStatus('Выберите «Скопировать» в меню выделенного текста.');
    }
  }
  return <main className="mail-copy"><section>
    <strong>ENOWAVE</strong><h1>Код подтверждения</h1>
    <input aria-label="Код" ref={field} readOnly value={mailCode} onFocus={e=>e.target.select()}/>
    <button type="button" onClick={copy}>Скопировать код</button>
    <p role="status">{status || 'Скопируйте код и вставьте его в открытой форме регистрации.'}</p>
  </section></main>
}

if(!location.pathname.startsWith('/cabinet')) bindTypography(document.getElementById('root')!);
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LoadBoundary>{recovering?<Recover/>:mailCode?<CopyMailCode/>:<App />}</LoadBoundary>
  </React.StrictMode>,
);
