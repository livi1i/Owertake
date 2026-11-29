import {ArrowDown,ArrowUpRight,CalendarDays,Clock3,Mail,MapPin,Phone,Send} from 'lucide-react';
import {OperatorDetails} from './legal-pages';
import {contactEmail,telegramContacts} from '../lib/contact-links';
import {LeadSection} from './lead-section';
import {OfficeMap} from './office-map';
import {MeetingForm} from './meeting-form';
import {InteriorHero} from './interior-stage';
import {Reveal} from './reveal';
import contactArt from '../assets/interior-v2/contacts.webp';

export function ContactsPage({contacts}:{contacts:Record<string,string>}) {
  const email=contactEmail(contacts.email||'');
  const telegram=telegramContacts(contacts);
  const address=contacts.address?.trim()??'Псков, улица Белинского, 74, офис 12';
  return <main className="interior-page contact-interior" id="main">
    <InteriorHero label="Связь с нами" title="Контакты"
      description={<p>Оставьте заявку, напишите нам или договоритесь о встрече в Пскове. На связи круглосуточно.</p>}
      action={<a className="interior-primary" href="#request">Оставить заявку <ArrowDown size={18} aria-hidden="true"/></a>}
      art={<img className="contact-pin-art" src={contactArt} alt="" width={1536} height={1024} fetchPriority="high" decoding="async"/>}/>
    <div className="interior-wrap contact-interior-grid">
      <div className="contact-interior-channels">
        <Reveal>
          <section className="contact-direct" aria-labelledby="direct-contact-title">
            <h2 id="direct-contact-title">Свяжитесь напрямую</h2>
            <a href="tel:+79517506700"><Phone size={20} aria-hidden="true"/>+7 (951) 750-67-00</a>
            {email&&<a href={email}><Mail size={20} aria-hidden="true"/>{contacts.email}</a>}
            {address&&<p><MapPin size={20} aria-hidden="true"/>{address}</p>}
            <p><Clock3 size={20} aria-hidden="true"/>Поддержка 24/7</p>
            {contacts.hours&&<p>Часы приёма · {contacts.hours}</p>}
          </section>
        </Reveal>
        {address&&<Reveal delay={85}><OfficeMap address={address}/></Reveal>}
        {telegram.length>0&&<Reveal className="contact-quick" delay={90}>
          <h2>Напишите в Telegram</h2>
          <div>{telegram.map(item=><a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">
            <Send size={21} aria-hidden="true"/><span>{item.label}</span><ArrowUpRight size={17} aria-hidden="true"/>
          </a>)}</div>
        </Reveal>}
      </div>
      <Reveal className="contact-interior-form" delay={110}><LeadSection contacts={contacts} layout="compact"/></Reveal>
    </div>
    <div className="interior-wrap contact-detail-grid">
      <details className="interior-disclosure">
        <summary><CalendarDays size={21} aria-hidden="true"/> Договориться о встрече</summary>
        <MeetingForm/>
      </details>
      <details className="interior-disclosure">
        <summary>Реквизиты исполнителя</summary>
        <OperatorDetails showPhone={false}/>
        <a className="secondary-panel" href="/legal">Документы</a>
      </details>
    </div>
  </main>;
}
