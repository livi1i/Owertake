import type {ReactNode} from 'react';
import {ArrowRight} from 'lucide-react';
import {Reveal} from './reveal';

export function HeroDiscussLink() {
  return <a className="archive-action archive-mint site-hero-discuss" href="#request">Обсудить проект</a>;
}

export function InteriorHero({label,title,description,action,art,className='',discuss=false}:{
  label?:string;title:string;description:ReactNode;action?:ReactNode;art:ReactNode;className?:string;discuss?:boolean;
}) {
  return <header className={`interior-hero ${className}${discuss?' site-hero-with-discuss':''}`}>
    <div className="interior-hero-grid">
      <div className="interior-hero-copy">
        {label&&<p className="interior-kicker">{label}</p>}
        <h1>{title}</h1>
        {description}
        {action}
      </div>
      <div className="interior-hero-art">{art}</div>
      {discuss&&<HeroDiscussLink/>}
    </div>
  </header>;
}

export function InteriorCTA({title,description,href='#request',action='Обсудить проект',art}:{
  title:string;description:string;href?:string;action?:string;art?:ReactNode;
}) {
  return <Reveal className="interior-wrap">
    <section className="interior-cta">
      {art}
      <h2>{title}</h2>
      <p>{description}</p>
      <a className="interior-primary" href={href}>{action}<ArrowRight size={18} aria-hidden="true"/></a>
    </section>
  </Reveal>;
}
