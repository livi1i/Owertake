import {useEffect,useLayoutEffect,useRef,useState,type ChangeEvent,type FormEvent,type ReactNode,type Ref} from 'react';
import {CheckCircle2,ClipboardList,MessageSquare,Send,Phone} from 'lucide-react';
import {api} from '../lib/app-shared';
import {contactEmail,contactTelegram} from '../lib/contact-links';
import {publicOnly} from '../lib/public-only';
import {ConsentLabel,LEGAL_VERSION} from './legal-pages';
import {StudioSelect} from './studio-select';
import './home-layout.css';

const projectTypes = ['Лендинг','Корпоративный сайт','Интернет-магазин','Telegram-бот','CRM и автоматизация','Редизайн и доработки','Хостинг и домены','Поддержка','Индивидуальная задача'];
const methods = ['Телефон','Почта','Telegram','ВКонтакте'] as const;
const projectContacts=[
  {name:'Илья',phone:'+79517506700',displayPhone:'+7 (951) 750-67-00',telegram:'helmeroff'},
  {name:'Иван',phone:'+79052950349',displayPhone:'+7 (905) 295-03-49',telegram:'vanyaskaaa'},
];
type Method = typeof methods[number];
export type LeadPrefill = {service:string;description:string};
export const LEAD_HANDOFF_KEY = 'overtake:lead-handoff';

export function ProjectContact({prefill,containerRef}:{
  contacts?:Record<string,string>;prefill?:LeadPrefill;containerRef?:Ref<HTMLDivElement>;
}) {
  return <div className="archive-contact" id="contacts" ref={containerRef}>
    <div className="archive-container">
      {publicOnly?<section id="request" className="lead-section" aria-labelledby="request-title">
        <div className="lead-intro"><h2 id="request-title">Давайте обсудим ваш проект</h2><p>Свяжитесь с нами напрямую.</p></div>
        <div className="lead-contact"><ul>{projectContacts.map(({name,phone,displayPhone,telegram})=><li key={name}>
          <strong>{name}</strong><div><a href={'tel:'+phone}>{displayPhone}</a><a href={'https://t.me/'+telegram} target="_blank" rel="noopener noreferrer">@{telegram}</a></div>
        </li>)}</ul></div>
      </section>:<LeadSection layout="home" heading="Давайте обсудим ваш проект" prefill={prefill}/>}
    </div>
  </div>;
}

function validContact(method:Method,value:string) {
  if (method === 'Телефон') return /^[+()\d .-]+$/.test(value) && /^(?:\d{10,15})$/.test(value.replace(/\D/g,''));
  if (method === 'Почта') return !!contactEmail(value);
  if (method === 'Telegram') return !!contactTelegram(value.startsWith('t.me/') ? 'https://'+value : value);
  return /^(?:(?:https:\/\/)?(?:m\.)?vk\.com\/|@)?[a-z\d_.-]{2,80}\/?$/i.test(value);
}

function formatPhoneInput(event:ChangeEvent<HTMLInputElement>) {
  const input=event.currentTarget;
  const original=input.value;
  let digits=original.replace(/\D/g,'');
  let caretDigits=original.slice(0,input.selectionStart ?? original.length).replace(/\D/g,'').length;
  if(digits.startsWith('9')&&!original.startsWith('+')) {digits='7'+digits;caretDigits++;}
  if(!/^[78]/.test(digits)||(/^\+8/.test(original))) {
    input.value=(original.startsWith('+')?'+':'')+digits.slice(0,15);
    return;
  }
  const national=digits.slice(1,11);
  input.value=(digits[0]==='8'?'8':'+7')+
    (national?' ('+national.slice(0,3):'')+
    (national.length>3?') '+national.slice(3,6):'')+
    (national.length>6?'-'+national.slice(6,8):'')+
    (national.length>8?'-'+national.slice(8,10):'');
  const indexes=[...input.value.matchAll(/\d/g)];
  const caret=caretDigits>0?(indexes[caretDigits-1]?.index ?? input.value.length-1)+1:0;
  input.setSelectionRange(caret,caret);
}

export function LeadSection({prefill,heading='Обсудим ваш проект',introExtra,id='request',layout='standard'}:{
  contacts?:Record<string,string>;prefill?:LeadPrefill;heading?:ReactNode;introExtra?:ReactNode;id?:string;layout?:'standard'|'home'|'compact';
}) {
  const [method,setMethod] = useState<Method>('Телефон');
  const [service,setService] = useState('');
  const [description,setDescription] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [result,setResult] = useState('');
  const sending = useRef(false);
  const lastPrefill = useRef('');
  const status = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!prefill) return;
    setService(prefill.service);
    const previous = lastPrefill.current;
    setDescription(current => {
      const remainder = previous && current.startsWith(previous) ? current.slice(previous.length).trimStart() : current;
      return [prefill.description,remainder].filter(Boolean).join('\n\n').slice(0,4400);
    });
    lastPrefill.current = prefill.description;
  },[prefill]);

  useEffect(() => { if (result) status.current?.focus(); },[result]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    setError('');
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') || '').trim();
    const contact = String(data.get('contact') || '').trim();
    if (!name || !validContact(method,contact)) {
      setError('Проверьте имя и контакт для выбранного способа связи.');
      return;
    }
    if (!service) {
      setError('Выберите услугу или индивидуальную задачу.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Опишите задачу хотя бы в нескольких словах.');
      return;
    }
    sending.current = true;
    setBusy(true);
    try {
      const payload = `Способ связи: ${method}\n\n${description.trim()}`;
      const promo=String(data.get("promo")||"").trim().toLowerCase();
      const referral=promo||new URLSearchParams(location.search).get("ref");
      const response = await api('leads',{name,contact,service,description:payload,promo,...(referral&&/^[a-z0-9][a-z0-9-]{2,39}$/.test(referral)?{referral}:{}),consent:data.has('consent'),consentVersion:LEGAL_VERSION});
      setResult(response.reference || 'EW-'+String(response.id).replaceAll('-','').slice(0,12).toUpperCase().replace(/(.{4})(?=.)/g,'$1-'));
      window.dispatchEvent(new Event('overtake:leads'));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось отправить заявку. Попробуйте ещё раз.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const selectOptions = service && !projectTypes.includes(service) ? [service,...projectTypes] : projectTypes;
  const contactLinks = <div className="lead-contact">
    <p>Удобнее позвонить или написать?</p>
    <ul>{projectContacts.map(({name,phone,displayPhone,telegram})=><li key={name}>
      <strong>{name}</strong>
      <div>
        <a href={'tel:'+phone} aria-label={'Позвонить · '+name+' · '+displayPhone}><Phone size={15} aria-hidden="true"/> {displayPhone}</a>
        <a href={'https://t.me/'+telegram} target="_blank" rel="noopener noreferrer" aria-label={'Telegram · '+name+' · @'+telegram}><Send size={15} aria-hidden="true"/> @{telegram}</a>
      </div>
    </li>)}</ul>
  </div>;
  return <section className={'lead-section'+(layout==='compact'?' lead-section-compact':'')} id={id} aria-labelledby={id+"-title"}>
    <div className="lead-intro">
      <h2 id={id+"-title"}>{heading}</h2>
      <p>{layout==='compact'?'Расскажите о задаче. Мы свяжемся с вами и предложим решение.':<>Расскажите, что хотите реализовать.<br/>Подберём решение и уточним, сколько займёт работа.</>}</p>
      {layout==='standard' && <ol className="lead-steps">
        <li><MessageSquare size={20}/><div><strong>Уточним задачу</strong><span>Свяжемся удобным для вас способом.</span></div></li>
        <li><ClipboardList size={20}/><div><strong>Подготовим предложение</strong><span>Опишем состав работ, стоимость и сроки.</span></div></li>
        <li><CheckCircle2 size={20}/><div><strong>Согласуем старт</strong><span>Зафиксируем договорённости и начнём работу.</span></div></li>
      </ol>}
      {layout==='home' && contactLinks}
      {introExtra}
    </div>
    <div className="lead-surface">
      {result ? <div className="lead-success lead-request-confirmation" ref={status} tabIndex={-1} role="status">
        <CheckCircle2 size={36} aria-hidden="true"/>
        <h3>Заявка принята</h3>
        <p>Мы свяжемся с вами по указанному контакту.</p>
        <div className="lead-request-number"><span>Номер заявки</span><strong>{result}</strong></div>
      </div> :
      <form className="lead-fields" onSubmit={submit}>
        <div className="lead-fields-grid">
          <label>Имя<input name="name" autoComplete="name" maxLength={80} required placeholder={layout==='home'?'Введите ваше имя':'Как к вам обращаться'}/></label>
          <StudioSelect label="Способ связи" value={method} onChange={value => setMethod(value as Method)} groups={[{choices:methods.map(value => ({value,label:value}))}]}/>
        </div>
        <label>{method === 'Почта' ? 'Электронная почта' : method === 'Телефон' ? 'Номер телефона' : 'Логин или ссылка на профиль'}
          <input key={method} name="contact" required maxLength={160} type={method === 'Почта' ? 'email' : method === 'Телефон' ? 'tel' : 'text'}
            onChange={layout==='compact'&&method==='Телефон'?formatPhoneInput:undefined}
            autoComplete={method === 'Почта' ? 'email' : method === 'Телефон' ? 'tel' : 'off'}
            placeholder={{Телефон:'+7 (___) ___-__-__',Почта:'name@example.ru',Telegram:'@имя',ВКонтакте:'vk.com/id'}[method]}/>
        </label>
        <StudioSelect label="Что нужно" value={service} onChange={setService} placeholder="Выберите услугу" groups={[{choices:selectOptions.map(value => ({value,label:value}))}]}/>
        <label>Коротко о задаче<textarea name="description" rows={layout==='home' ? (prefill?.description ? 6 : 3) : (prefill ? 7 : 4)} minLength={10} maxLength={4400} value={description}
          onChange={event => setDescription(event.target.value)} placeholder={layout==='home'?'Опишите задачу, цели и важные детали':'Что должно получиться и когда это нужно?'} required/></label>
        <details><summary>Есть промокод?</summary><label>Промокод партнёра<input name="promo" maxLength={40} autoCapitalize="none" placeholder="Код из приглашения"/></label></details>
        <ConsentLabel purpose="для ответа на обращение"/>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="btn purple" type="submit" disabled={busy}>{busy ? 'Отправляем…' : 'Отправить заявку'}</button>
      </form>}
      {layout!=='home' && contactLinks}
    </div>
  </section>;
}
