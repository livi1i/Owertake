import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {animate,motion,useInView,useMotionValue,useReducedMotion,type MotionStyle} from 'framer-motion';
import {ClipboardCheck,Handshake,Layers3,Rocket} from 'lucide-react';
import ideaOriginal from '../assets/home-backgrounds/idea-chevron.webp';
import processGlass from '../assets/home-backgrounds/process-glass-ring.webp';
import {ArchiveBackground} from './archive-background';
import {PointerArtwork} from './pointer-artwork';

export function ArchiveIdeaObject({paused}:{paused:boolean}) {
  return <PointerArtwork className="archive-idea-object" paused={paused}>
    <img className="archive-idea-original" src={ideaOriginal} alt="" loading="lazy"/>
  </PointerArtwork>;
}

export function ArchiveFilaments({variant}:{variant:'hero'|'company'|'services'|'process'|'portfolio'|'idea'|'calculator';paused?:boolean}) {
  return <ArchiveBackground variant={variant}/>;
}

const orbits=[
  'M561.122 47.45 A275 112 -43 1 1 158.878 422.55 A275 112 -43 1 1 561.122 47.45Z',
  'M553.078 343.671 A230 109 28 1 1 146.922 127.329 A230 109 28 1 1 553.078 343.671Z',
];
export function ArchiveHeroOrbits({paused}:{paused:boolean}) {
  const id=useId();
  const ref=useRef<SVGSVGElement>(null);
  const visible=useInView(ref);
  return <svg ref={ref} className="archive-hero-art archive-hero-orbits" width="1585" height="992"
    viewBox="0 0 720 451" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id={id+'spark'}>
        <stop stopColor="#d3ffff" stopOpacity=".9"/>
        <stop offset=".2" stopColor="#65fff2" stopOpacity=".65"/>
        <stop offset=".48" stopColor="#18eceb" stopOpacity=".2"/>
        <stop offset="1" stopColor="#18eceb" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id+'tail'} x1="-18" y1="0" x2="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop stopColor="#29f6ed" stopOpacity="0"/>
        <stop offset="1" stopColor="#c6fff9" stopOpacity=".85"/>
      </linearGradient>
    </defs>
    {orbits.map((d,index)=><g key={d}>
      <path className="archive-orbit-curve" d={d}/>
      {visible&&!paused && <motion.g className="archive-orbit-particle"
      style={{offsetPath:`path('${d}')`,offsetRotate:'auto',offsetAnchor:'0px 0px'}}
      initial={{offsetDistance:'0%',opacity:0}}
      animate={{offsetDistance:['0%','100%'],opacity:[0,1,1,0]}}
      transition={{duration:11+index*2,delay:index*1.35,ease:'linear',repeat:Infinity}}>
        <circle r="12" fill={`url(#${id}spark)`}/>
        <path d="M-18 0H0" stroke={`url(#${id}tail)`} strokeWidth="1.4" strokeLinecap="round"/>
        <path className="archive-spark-glint" d="M-5.5 0H5.5M0-5.5V5.5"/>
        <circle className="archive-spark-core" r="1.8"/>
      </motion.g>}
    </g>)}
  </svg>;
}
export function ArchiveClosingLines() {
  return <ArchiveBackground variant="contact"/>;
}

export function ArchiveRibbons({paused,serviceTitles}:{paused:boolean;serviceTitles:readonly string[]}) {
  const reels=[serviceTitles.join("　　"),"Работа по договору　　Поддержка 24/7　　Гарантия на выполнение работ　　Онлайн и офлайн"];
  const ref=useRef<SVGSVGElement>(null);
  const visible=useInView(ref);
  const id=useId();
  const [width,setWidth]=useState(1200);
  const [periods,setPeriods]=useState([780,820]);
  const labels=useRef<(SVGTextElement|null)[]>([]);
  const offsets=useRef<(SVGTextPathElement|null)[]>([]);
  useLayoutEffect(()=>{
    const svg=ref.current;
    if (!svg) return;
    const measure=()=>{
      setWidth(svg.clientWidth||1200);
      setPeriods(labels.current.map(node=>node?.getComputedTextLength()||780));
    };
    const observer=new ResizeObserver(measure);
    observer.observe(svg);
    measure();
    document.fonts.ready.then(measure);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if (paused||!visible) return;
    const controls=offsets.current.map((node,index)=>animate(index?periods[index]:0,index?0:periods[index],{
      duration:index?15:19,repeat:Infinity,ease:'linear',
      onUpdate:value=>node?.setAttribute('startOffset',String(value)),
    }));
    return ()=>controls.forEach(control=>control.stop());
  },[periods,paused,visible]);
  return <svg ref={ref} className="archive-ribbons" aria-hidden="true" viewBox={`0 0 ${width} 160`} preserveAspectRatio="none">
    {reels.map((label,index)=>{
      const period=periods[index];
      const copies=Math.ceil((width+period*2)/period)+2;
      const baseline=index?114:47;
      const shape=(bend:number)=>`M-${period} ${baseline} H0 C${width*.24} ${baseline-bend} ${width*.72} ${baseline+bend} ${width} ${baseline} H${width+period*2}`;
      const pathId=id+index;
      return <g key={label} className="archive-ribbon" data-reel={index}>
        <text visibility="hidden" ref={node=>{labels.current[index]=node;}}>{label+'　　'}</text>
        <defs>
          <motion.path id={pathId} d={shape(index?-27:27)} initial={false}
            animate={{d:visible&&!paused?[shape(index?-27:27),shape(index?-47:47),shape(index?-27:27)]:shape(index?-27:27)}}
            transition={visible&&!paused?{duration:7,repeat:Infinity,ease:'easeInOut'}:{duration:0}}/>
        </defs>
        <use href={`#${pathId}`} className="archive-ribbon-band"/>
        <text dy=".35em">
          <textPath href={`#${pathId}`} startOffset={period*.5} ref={node=>{offsets.current[index]=node;}}>
            {`${label}　　`.repeat(copies)}
          </textPath>
        </text>
      </g>;
    })}
  </svg>;
}
const process=[
  {Icon:Handshake,title:'Знакомимся',text:'Обсуждаем задачи, цели и ожидания.'},
  {Icon:ClipboardCheck,title:'Договариваемся',text:'Фиксируем объём работ, сроки и условия.'},
  {Icon:Layers3,title:'Создаём',text:'Проектируем, разрабатываем и тестируем готовое решение.'},
  {Icon:Rocket,title:'Запускаем',text:'Передаём продукт в работу и сопровождаем его развитие.'},
];
type Point={x:number;y:number};
type Route={d:string;stops:number[]};

function makeProcessRoute(points:Point[],width:number,height:number,desktop:boolean):Route {
  const [first,,,last]=points;
  const start=desktop?{x:width*.021,y:height*.98}:{x:first.x,y:first.y-30};
  const end=desktop?{x:width*.988,y:0}:{x:last.x,y:last.y+64};
  let previous=start;
  let d='M'+start.x+','+start.y;
  let length=0;
  const stops=[0];
  const measure=document.createElementNS('http://www.w3.org/2000/svg','path');
  const anchors=[start,...points,end];
  anchors.slice(1).forEach((point,index)=>{
    const dx=point.x-previous.x,dy=point.y-previous.y;
    let segment='L'+point.x+','+point.y;
    if(desktop) {
      const before=anchors[Math.max(0,index-1)];
      const after=anchors[Math.min(anchors.length-1,index+2)];
      const slopeStart=(point.y-before.y)/(point.x-before.x);
      const slopeEnd=(after.y-previous.y)/(after.x-previous.x);
      const firstX=index===0?previous.x+dx*.08:previous.x+dx*.34;
      const firstY=index===0?previous.y+dy*.78:previous.y+slopeStart*(firstX-previous.x);
      const secondX=point.x-dx*(index===4?.12:.34);
      const secondY=index===4?point.y-dy*.76:point.y+slopeEnd*(secondX-point.x);
      segment='C'+firstX+','+firstY+' '+secondX+','+secondY+' '+point.x+','+point.y;
    }
    measure.setAttribute('d','M'+previous.x+','+previous.y+' '+segment);
    length+=measure.getTotalLength();
    stops.push(length);
    d+=' '+segment;
    previous=point;
  });
  return {d,stops};
}

export function ArchiveProcess({paused}:{paused:boolean}) {
  const map=useRef<HTMLDivElement>(null);
  const list=useRef<HTMLOListElement>(null);
  const path=useRef<SVGPathElement>(null);
  const icons=useRef<(HTMLSpanElement|null)[]>([]);
  const visible=useInView(map,{amount:.32});
  const [route,setRoute]=useState<Route>();
  const [active,setActive]=useState(-1);
  const x=useMotionValue(0);
  const y=useMotionValue(0);
  const opacity=useMotionValue(0);
  const completion=useMotionValue(1);
  const dash=useMotionValue('0 10000');
  const dashOffset=useMotionValue(0);
  const aheadX=useMotionValue(0);
  const aheadY=useMotionValue(0);
  const rotate=useMotionValue(0);
  const chevronOpacity=useMotionValue(0);

  const gradient=useId();
  const light=useId();

  useLayoutEffect(()=>{
    const parent=map.current;
    const steps=list.current;
    if(!parent||!steps)return;
    const measure=()=>{
      const bounds=parent.getBoundingClientRect();
      const points=icons.current.flatMap(icon=>{
        if(!icon)return [];
        const {left,top,width,height}=icon.getBoundingClientRect();
        return [{x:Math.round(left-bounds.left+width/2),y:Math.round(top-bounds.top+height/2)}];
      });
      if(points.length!==4)return;
      const next=makeProcessRoute(points,bounds.width,bounds.height,points[1].x>points[0].x+10);
      setRoute(previous=>previous?.d===next.d?previous:next);
    };
    const observer=new ResizeObserver(measure);
    observer.observe(parent);
    observer.observe(steps);
    icons.current.forEach(icon=>{if(icon)observer.observe(icon);});
    measure();
    return ()=>observer.disconnect();
  },[]);

  useEffect(()=>{
    const line=path.current;
    if(!line||!route||!visible||paused)return;
    const length=line.getTotalLength();
    const circles=icons.current.map((icon,index)=>{
      const center=route.stops[index+1];
      const radius=(icon?.offsetWidth??0)/2;
      const rim=(direction:number)=>{
        const origin=line.getPointAtLength(center);
        let low=0,high=radius*2;
        for(let i=0;i<14;i++){
          const mid=(low+high)/2;
          const point=line.getPointAtLength(center+direction*mid);
          if(Math.hypot(point.x-origin.x,point.y-origin.y)<radius)low=mid;
          else high=mid;
        }
        return center+direction*high;
      };
      return {in:rim(-1),out:rim(1)};
    });
    const legs=[
      {start:0,end:1.35,from:0,to:circles[0].in},
      {start:1.84,end:3.5,from:circles[0].out,to:circles[1].in},
      {start:4,end:5.8,from:circles[1].out,to:circles[2].in},
      {start:6.3,end:8.1,from:circles[2].out,to:circles[3].in},
      {start:8.8,end:9.5,from:circles[3].out,to:length},
    ];
    let current=-2;
    const reset=()=>{opacity.set(0);chevronOpacity.set(0);};
    const controls=animate(0,11.5,{duration:11.5,repeat:Infinity,ease:'linear',onUpdate:time=>{
      const fade=Math.max(0,Math.min(1,(time-9.5)/1.85));
      completion.set(1-fade*fade*(3-2*fade));
      const next=legs.slice(0,4).filter(leg=>time>=leg.end).length-1;
      if(next!==current){current=next;setActive(next);}
      const i=legs.findIndex(leg=>time>=leg.start&&time<leg.end);
      if(i<0){reset();return;}
      const leg=legs[i];
      const phase=(time-leg.start)/(leg.end-leg.start);
      const distance=leg.from+(leg.to-leg.from)*(phase*phase*(3-2*phase));
      const intensity=Math.max(0,Math.min(1,time/.65,(9.5-time)/.45));
      const point=line.getPointAtLength(distance);
      x.set(point.x);y.set(point.y);opacity.set(intensity);
      const tail=Math.min(66,distance-leg.from);
      dash.set(tail+' '+(length+1));
      dashOffset.set(tail-distance);
      const ahead=Math.min(length,distance+26);
      const tip=line.getPointAtLength(ahead);
      const after=line.getPointAtLength(ahead+2);
      aheadX.set(tip.x);aheadY.set(tip.y);
      rotate.set(Math.atan2(after.y-tip.y,after.x-tip.x)*180/Math.PI);
      chevronOpacity.set([1,2,3].includes(i)?intensity*Math.sin(phase*Math.PI)*.68:0);
    }});
    const syncVisibility=()=>{if(document.hidden){controls.pause();reset();}else controls.play();};
    document.addEventListener('visibilitychange',syncVisibility);
    syncVisibility();
    return ()=>{controls.stop();reset();document.removeEventListener('visibilitychange',syncVisibility);};
  },[route,visible,paused,x,y,opacity,completion,dash,dashOffset,aheadX,aheadY,rotate,chevronOpacity]);
  return <section className="archive-process" id="approach" aria-labelledby="archive-process-title">
    <div className="archive-container archive-process-inner">
      <h2 id="archive-process-title">Как мы работаем</h2>
      <img className="archive-process-glass" src={processGlass} alt="" loading="lazy" decoding="async"/>
      <div className="archive-step-map" ref={map}>
        <svg className="archive-step-route" aria-hidden="true">
          <defs><linearGradient id={gradient}><stop stopColor="#79aaf1"/><stop offset=".48" stopColor="#59d3e2"/><stop offset="1" stopColor="#95e5da"/></linearGradient><motion.radialGradient id={light} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={70}><stop stopColor="#ffffff"/><stop offset=".47" stopColor="#a5f8ee"/><stop offset="1" stopColor="#44cbe8" stopOpacity="0"/></motion.radialGradient></defs>
          {route&&<><path className="archive-step-halo" d={route.d}/><path ref={path} d={route.d} style={{stroke:'url(#'+gradient+')'}}/>{!paused&&<motion.path className="archive-step-tail" d={route.d} style={{stroke:'url(#'+light+')',strokeDasharray:dash,strokeDashoffset:dashOffset,opacity}}/>}</>}
        </svg>
        {!paused&&<><motion.span className="archive-step-signal" style={{x,y,opacity}} aria-hidden="true"/><motion.span className="archive-step-chevron" style={{x:aheadX,y:aheadY,rotate,opacity:chevronOpacity}} aria-hidden="true"><i/><i/></motion.span></>}
        <motion.ol className="archive-steps" ref={list} style={{'--process-completion':paused?1:completion} as MotionStyle}>{process.map(({Icon,title,text},index)=>
          <li key={title} data-active={paused||index<=active} data-current={!paused&&index===active}>
            <span className="archive-step-icon" ref={node=>{icons.current[index]=node;}}><span className="archive-step-done" aria-hidden="true"/><Icon aria-hidden="true"/>{[0,1,2].map(ring=><i key={ring} className="archive-ripple" aria-hidden="true"/>)}</span>
            <div className="archive-step-copy"><h3><span aria-hidden="true">0{index+1} </span>{title}</h3><p>{text}</p></div>
          </li>)}</motion.ol>
      </div>
    </div>
  </section>;
}
const config=[
  ['const ', 'проект = {'],
  ['  тип: ', '"Сайт для бизнеса",'],
  ['  функции: ', '["Каталог", "Заявки"],'],
  ['  смета: ', '"По объёму работ"'],
  ['', '}'],
];
const letters=config.reduce((length,line)=>length+line.join('').length,0);
export function ArchiveEstimator({paused}:{paused:boolean}) {
  const ref=useRef<HTMLDivElement>(null);
  const seen=useInView(ref,{once:true,amount:.5});
  const [typed,setTyped]=useState(0);
  const finished=useRef(false);
  useEffect(()=>{
    if (paused || finished.current || !seen) return;
    const controls=animate(0,letters,{duration:4.1,delay:.3,ease:'linear',onUpdate:value=>setTyped(Math.floor(value)),
      onComplete:()=>{finished.current=true;setTyped(letters);}});
    return ()=>controls.stop();
  },[paused,seen]);
  let remaining=paused ? letters : typed;
  return <div className="archive-code" ref={ref} aria-hidden="true">
    <div className="archive-code-title">Конфигурация проекта</div>
    <div className="archive-code-body">{config.map(([label,value],index)=>{
      const count=Math.max(0,remaining);
      remaining-=label.length+value.length;
      return <div key={index}><span>{index+1}</span><code>
        <b>{label.slice(0,count)}</b><em>{value.slice(0,Math.max(0,count-label.length))}</em>
        {seen && !paused && count>0 && remaining<=0 && typed<letters && <i className="archive-cursor"/>}
      </code></div>;
    })}</div>
  </div>;
}

export function useArchivePause(paused:boolean) {
  const reduced=useReducedMotion();
  const [hidden,setHidden]=useState(document.hidden);
  useEffect(()=>{
    const update=()=>setHidden(document.hidden);
    document.addEventListener('visibilitychange',update);
    return ()=>document.removeEventListener('visibilitychange',update);
  },[]);
  return paused || hidden || !!reduced;
}
