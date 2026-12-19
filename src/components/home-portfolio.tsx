import {animate,motion,useMotionValue,useTransform,type MotionValue} from 'framer-motion';
import './portfolio-showcase-home.css';
const wrap=(index:number,count:number)=>(index%count+count)%count;
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';
import {projectSlug,type PortfolioProject} from '../lib/portfolio';
import {PortfolioDevice,portfolioFrames} from './portfolio-device';
import {withNewPortfolioCases} from '../lib/new-portfolio-cases';
import {projectUrl} from '../lib/project-url';

import glassUpper from '../assets/about-showcase/scene-intro-detail.webp';
import glassLower from '../assets/about-showcase/scene-cta-detail.webp';

type OpenCase={project:PortfolioProject;index:number;button:HTMLButtonElement};
const order=['amoreterno','xplore','holodilka','randweelore'];
const caseNotes:Record<string,{task:string;result:string}>={
  amoreterno:{task:'Помочь парам выбрать оформление свадебного приглашения и связаться со студией.',result:'На сайте собраны коллекция дизайнов, примеры приглашений и форма обращения.'},
  holodilka:{task:'Помочь покупателям найти оборудование и комплектующие для холодильных систем.',result:'Каталог позволяет смотреть ассортимент по категориям и искать нужные позиции.'},
  randweelore:{task:'Помочь сделать случайный выбор из нескольких вариантов.',result:'В Telegram Mini App варианты можно добавить на колесо и запустить розыгрыш.'},
  xplore:{task:'Помочь пользователю разбить развитие навыка на посильные шаги.',result:'В Mini App можно создать направление, выбрать цель и добавить конкретные действия для практики.'},
};

type Slide={slug:string;project:PortfolioProject;frame:number};

export function HomePortfolio({projects,paused}:{projects:PortfolioProject[];paused:boolean}) {
  const rank=(slug:string)=>order.includes(slug)?order.indexOf(slug):order.length;
  const slides=withNewPortfolioCases(projects).filter(project=>project.confirmed===true).map(project=>{
    const slug=projectSlug(project);
    return {slug,project,frame:portfolioFrames.findIndex(item=>item.slug===slug)};
  }).sort((a,b)=>rank(a.slug)-rank(b.slug));
  return <section className="archive-portfolio home-showcase" id="work" aria-labelledby="home-portfolio-title">
    <div className="home-showcase-head"><h2 id="home-portfolio-title">Портфолио</h2><a className="archive-action archive-mint" href="/portfolio">Все проекты</a></div>
    {slides.length>0&&<Carousel key={slides.map(item=>item.slug).join('|')} slides={slides} paused={paused}/>}
  </section>;
}

function Carousel({slides,paused}:{slides:Slide[];paused:boolean}) {
  const count=slides.length;
  const initial=Math.max(0,slides.findIndex(item=>item.slug==='holodilka'));
  const position=useMotionValue(initial);
  const target=useRef(initial);
  const thumb=useTransform(position,value=>{
    if(count<2)return '0%';
    const current=wrap(value,count);
    return String(Math.min(1,current/(count-1))*100)+'%';
  });
  const thumbOpacity=useTransform(position,value=>{
    const current=wrap(value,count);
    return current<=count-1?1:Math.abs((current-count+1)*2-1);
  });
  const [active,setActive]=useState(initial);
  const [sliderValue,setSliderValue]=useState<number|null>(null);
  const sliderDrag=useRef<{base:number;value:number}|null>(null);
  const [selected,setSelected]=useState<OpenCase|null>(null);
  const stage=useRef<HTMLDivElement>(null);
  const playback=useRef<ReturnType<typeof animate>|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const gesture=useRef<{id:number;x:number;y:number;start:number;drag:boolean}|null>(null);
  const ignoreClick=useRef(false);
  const settleRef=useRef<(value:number)=>void>(()=>{});

  function settle(value:number) {
    playback.current?.stop();
    if(timer.current) clearTimeout(timer.current);
    target.current=Math.round(value);
    setActive(wrap(target.current,count));
    if(paused) position.set(target.current);
    else playback.current=animate(position,target.current,{duration:.64,ease:[.22,.75,.22,1]});
  }
  settleRef.current=settle;
  function choose(index:number) {
    let delta=index-wrap(target.current,count);
    if(Math.abs(delta)>count/2)delta-=Math.sign(delta)*count;
    settle(target.current+delta);
  }
  useEffect(()=>{
    const releaseSlider=()=>{
      const drag=sliderDrag.current;
      if(!drag)return;
      sliderDrag.current=null;
      setSliderValue(null);
      settleRef.current(drag.base+Math.round(drag.value));
    };
    window.addEventListener('pointerup',releaseSlider);
    window.addEventListener('pointercancel',releaseSlider);
    return ()=>{
      window.removeEventListener('pointerup',releaseSlider);
      window.removeEventListener('pointercancel',releaseSlider);
    };
  },[]);

  useEffect(()=>{
    const element=stage.current;
    if(!element||count<2)return;
    const onWheel=(event:WheelEvent)=>{
      if(event.ctrlKey||Math.abs(event.deltaX)<=Math.abs(event.deltaY)||!event.cancelable)return;
      event.preventDefault();
      playback.current?.stop();
      const unit=event.deltaMode===1?16:event.deltaMode===2?element.clientWidth:1;
      position.set(position.get()+event.deltaX*unit/(element.clientWidth*.55));
      if(timer.current)clearTimeout(timer.current);
      timer.current=setTimeout(()=>settleRef.current(position.get()),125);
    };
    element.addEventListener('wheel',onWheel,{passive:false});
    return ()=>{
      element.removeEventListener('wheel',onWheel);
      if(timer.current) clearTimeout(timer.current);
      playback.current?.stop();
    };
  },[count,position]);

  function pointerDown(event:PointerEvent<HTMLDivElement>) {
    if(count<2||event.button!==0||!event.isPrimary)return;
    ignoreClick.current=false;
    gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,start:position.get(),drag:false};
  }
  function pointerMove(event:PointerEvent<HTMLDivElement>) {
    const start=gesture.current;
    if(!start||start.id!==event.pointerId)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;
    if(!start.drag){
      if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){gesture.current=null;return;}
      if(Math.abs(dx)<9)return;
      start.drag=true;
      ignoreClick.current=true;
      playback.current?.stop();
      if(timer.current)clearTimeout(timer.current);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    position.set(start.start-dx/(event.currentTarget.clientWidth*.48));
  }
  function pointerEnd(event:PointerEvent<HTMLDivElement>) {
    const start=gesture.current;
    if(!start||start.id!==event.pointerId)return;
    gesture.current=null;
    if(!start.drag)return;
    const dx=event.clientX-start.x;
    const shortSwipe=event.type==='pointerup'&&Math.abs(dx)>42&&Math.abs(position.get()-start.start)<.5;
    settle(shortSwipe?Math.round(start.start)-Math.sign(dx):position.get());
    window.setTimeout(()=>{ignoreClick.current=false;},0);
  }

  return <div className="home-showcase-carousel" role="region" aria-roledescription="карусель" aria-label="Проекты ENOWAVE"
    onKeyDown={event=>{
      if(event.target instanceof HTMLInputElement||event.target instanceof HTMLElement&&event.target.closest('dialog')||count<2)return;
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
        event.preventDefault();
        settle(target.current+(event.key==='ArrowRight'?1:-1));
      }
    }}>
    <div ref={stage} className="home-showcase-stage" onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={event=>{if(event.target===event.currentTarget)pointerEnd(event);}}>
      {slides.map((slide,index)=><ShowcaseSlide key={slide.slug} item={slide} index={index} count={count} active={active} position={position}
        onChoose={button=>{
          if(ignoreClick.current)return;
          if(index!==active){choose(index);return;}
          if(Math.abs(position.get()-target.current)<.1)setSelected({project:slide.project,index:slide.frame,button});
        }}/>)}
    </div>
    {count>1&&<>
      <button type="button" className="showcase-step showcase-prev" aria-label="Предыдущий проект" onClick={()=>settle(target.current-1)}><ChevronLeft aria-hidden="true"/></button>
      <button type="button" className="showcase-step showcase-next" aria-label="Следующий проект" onClick={()=>settle(target.current+1)}><ChevronRight aria-hidden="true"/></button>
      <div className="showcase-progress-wrap">
        <div className="showcase-progress-track" aria-hidden="true"><motion.span style={{left:thumb,opacity:thumbOpacity}}/></div>
        <input className="showcase-progress" type="range" min={0} max={count-1} step={0.001} value={sliderValue??active}
                  aria-label="Позиция в портфолио" aria-valuetext={slides[active].project.title}
          onPointerDown={event=>{
            if(event.button!==0||!event.isPrimary)return;
            playback.current?.stop();
            if(timer.current)clearTimeout(timer.current);
            sliderDrag.current={base:target.current-wrap(target.current,count),value:active};
          }}
          onChange={event=>{
            const value=Number(event.currentTarget.value);
            const drag=sliderDrag.current;
            if(!drag){choose(Math.round(value));return;}
            drag.value=value;
            setSliderValue(value);
            setActive(Math.round(value));
            position.set(drag.base+value);
          }}
          onKeyDown={event=>{
            const offsets:Record<string,number>={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-1,PageUp:1};
            const next=event.key==='Home'?0:event.key==='End'?count-1:active+(offsets[event.key]??0);
            if(next===active&&!Object.hasOwn(offsets,event.key)&&event.key!=='Home'&&event.key!=='End')return;
            event.preventDefault();
            choose(Math.max(0,Math.min(count-1,next)));
          }}/>
      </div>
    </>}
    <span className="showcase-status" aria-live="polite">{slides[active].project.title}</span>
    {selected&&<HomeCase selected={selected} paused={paused} onClose={()=>setSelected(null)}/>}
  </div>;
}

function ShowcaseSlide({item,index,count,active,position,onChoose}:{
  item:Slide;index:number;count:number;active:number;position:MotionValue<number>;onChoose:(button:HTMLButtonElement)=>void;
}) {
  const offset=useTransform(position,value=>{
    if(count===1)return 0;
    const raw=index-value;
    return wrap(raw+count/2,count)-count/2;
  });
  const x=useTransform(offset,value=>'calc('+value+' * var(--slide-distance))');
  const y=useTransform(offset,value=>String(Math.min(1,Math.abs(value))*68)+'px');
  const scale=useTransform(offset,value=>1-Math.min(1.7,Math.abs(value))*.44);
  const opacity=useTransform(offset,[-1.49,-1,0,1,1.49],[0,.89,1,.89,0]);
  const zIndex=useTransform(offset,value=>Math.abs(value)<.5?2:1);
  const visible=index===active||wrap(index-active,count)===1||wrap(active-index,count)===1;
  const frame=portfolioFrames[item.frame];
  return <motion.article className="home-showcase-slide" data-active={index===active||undefined} aria-hidden={!visible}
    style={{x,y,scale,opacity,zIndex}}>
    <button type="button" tabIndex={visible?0:-1} aria-current={index===active?'true':undefined}
      aria-haspopup={index===active?'dialog':undefined} aria-label={(index===active?'Открыть проект ':'Показать проект ')+item.project.title}
      onClick={event=>onChoose(event.currentTarget)} className="home-showcase-project">
      <span className="showcase-project-copy"><strong>{item.project.title}</strong><span>{frame?.label||item.project.category}</span></span>
      <PortfolioDevice index={item.frame} project={item.project} detailed eager={visible}/>
    </button>
  </motion.article>;
}
function HomeCase({selected,paused,onClose}:{selected:OpenCase;paused:boolean;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const {project,index,button}=selected;
  const [preview,setPreview]=useState(index);
  const screens=portfolioFrames.flatMap((frame,i)=>frame.slug===projectSlug(project)?[{label:frame.label,index:i}]:[]);
  const notes=caseNotes[projectSlug(project)];
  const url=projectUrl(project.url);
  const task=project.task||notes?.task;
  const result=project.result||notes?.result;

  useLayoutEffect(()=>{
    const modal=dialog.current!;
    const source=button.querySelector<HTMLElement>('.portfolio-device');
    const target=modal.querySelector<HTMLElement>('.portfolio-device');
    const start=source?.getBoundingClientRect();
    if(!modal.open) modal.showModal();
    if(paused||!source||!target||!start?.width||!start.height||!target.animate) return;
    const end=target.getBoundingClientRect();
    if(!end.width||!end.height) return;

    const flight=source.cloneNode(true) as HTMLElement;
    flight.classList.add('home-case-flight');
    Object.assign(flight.style,{left:`${start.left}px`,top:`${start.top}px`,width:`${start.width}px`});
    modal.append(flight);
    source.style.visibility='hidden';
    target.style.visibility='hidden';
    const animation=flight.animate([
      {transform:'translate(0,0) scale(1)'},
      {transform:`translate(${end.left-start.left}px,${end.top-start.top}px) scale(${end.width/start.width},${end.height/start.height})`}
    ],{duration:900,easing:'cubic-bezier(.24,.76,.24,1)',fill:'forwards'});
    const finish=()=>{
      flight.remove();
      source.style.removeProperty('visibility');
      target.style.removeProperty('visibility');
    };
    animation.addEventListener('finish',finish,{once:true});
    return ()=>{animation.cancel();finish();};
  },[button,paused]);

  return <dialog ref={dialog} className="home-case-dialog" data-motion={paused ? "off" : "on"} aria-labelledby="home-case-title"
    onClick={event=>{if(event.target===event.currentTarget) event.currentTarget.close();}}
    onClose={()=>{button.focus({preventScroll:true});onClose();}}>
    <div className="home-case-inner">
      <img className="home-case-glass home-case-glass-upper" src={glassUpper} alt="" decoding="async"/>
      <img className="home-case-glass home-case-glass-lower" src={glassLower} alt="" decoding="async"/>
      <button type="button" autoFocus className="home-case-close" onClick={()=>dialog.current?.close()} aria-label="Закрыть кейс"><X size={24}/></button>
      <div className="home-case-device"><PortfolioDevice index={preview} project={project} detailed eager/>
        {screens.length>1&&<div className="showcase-case-screens" aria-label="Экраны приложения">{screens.map(screen=><button type="button" key={screen.index} aria-pressed={screen.index===preview} onClick={()=>setPreview(screen.index)}>{screen.label}</button>)}</div>}
      </div>
      <div className="home-case-copy">
        <div className="home-case-intro"><h2 id="home-case-title">{project.title}</h2><p>{project.description}</p></div>
        {task&&<section><h3>Задача</h3><p>{task}</p></section>}
        {result&&<section><h3>Что сделали</h3><p>{result}</p></section>}
        {url&&<a className="archive-action archive-mint" href={url.href} target="_blank" rel="noopener noreferrer">{url.hostname==='t.me'?'Открыть в Telegram':'Открыть сайт'}</a>}
      </div>
    </div>
  </dialog>;
}
