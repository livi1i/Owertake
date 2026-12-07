import {useEffect,useState,type RefObject,type CSSProperties} from 'react';
import hero from '../assets/home-backgrounds/optical/hero.webp';
import company from '../assets/home-backgrounds/optical/company.webp';
import services from '../assets/home-backgrounds/optical/services.webp';
import idea from '../assets/home-backgrounds/optical/idea.webp';
import process from '../assets/home-backgrounds/optical/process.webp';
import calculator from '../assets/home-backgrounds/optical/calculator.webp';
import portfolio from '../assets/home-backgrounds/optical/portfolio.webp';
import contact from '../assets/home-backgrounds/optical/contact.webp';
import transitions from '../assets/home-backgrounds/optical/transitions.webp';
import './home-optical.css';

const sections=[
  ['home',hero,.48,true],['about',company,.50,false],['services',services,.44,false],
  ['project-idea',idea,.38,true],['approach',process,.48,false],['calculator',calculator,.37,true],
  ['work',portfolio,.46,false],['contacts',contact,.59,true],
] as const;
type SectionId=(typeof sections)[number][0];
type Bounds=Record<SectionId,{top:number;bottom:number}>;
type Strip={top:number;height:number;source:string;strength:number;row?:number;flip?:boolean};

export function HomeOptical({root}:{root:RefObject<HTMLElement|null>}) {
  const [bounds,setBounds]=useState<Bounds>();
  useEffect(()=>{
    const home=root.current;
    if(!home)return;
    const nodes=sections.map(([id])=>({id,node:home.querySelector<HTMLElement>('#'+id)}));
    const measure=()=>{
      const origin=home.getBoundingClientRect().top;
      const next={} as Bounds;
      for(const {id,node} of nodes) {
        if(!node)return;
        const {top,bottom}=node.getBoundingClientRect();
        next[id]={top:top-origin,bottom:bottom-origin};
      }
      setBounds(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
    };
    const observer=new ResizeObserver(measure);
    observer.observe(home);
    nodes.forEach(({node})=>{if(node)observer.observe(node);});
    measure();
    return ()=>observer.disconnect();
  },[root]);

  if(!bounds)return null;
  const strips:Strip[]=[
    {top:90,height:200,source:transitions,row:0,strength:.16},
    {top:bounds.home.bottom-115,height:215,source:transitions,row:1,strength:.38},
    {top:bounds.services.bottom-92,height:178,source:transitions,row:4,flip:true,strength:.24},
    {top:bounds['project-idea'].bottom-83,height:166,source:transitions,row:3,strength:.30},
    {top:bounds.calculator.bottom-95,height:178,source:transitions,row:1,flip:true,strength:.29},
    {top:bounds.contacts.top-90,height:174,source:transitions,row:3,strength:.30},
    {top:bounds.contacts.bottom-214,height:190,source:transitions,row:4,strength:.55},
    ...sections.map(([id,source,strength])=>({top:bounds[id].top,height:bounds[id].bottom-bounds[id].top,source,strength})),
  ];
  const dark=sections.filter(([, , ,night])=>night).map(([id])=>bounds[id]);
  return <div className="home-optical" aria-hidden="true">{strips.flatMap((strip,index)=>{
    const {top,height,source,strength,row,flip}=strip;
    const cuts=[0,height,...dark.flatMap(({top:start,bottom:end})=>[start-top,end-top])]
      .filter(cut=>cut>=0 && cut<=height).sort((a,b)=>a-b);
    const atlas=row!==undefined;
    return cuts.slice(1).map((end,part)=>{
      const start=cuts[part];
      if(end-start<1)return null;
      const midpoint=top+(start+end)/2;
      const night=dark.some(({top,bottom})=>midpoint>=top && midpoint<bottom);
      const style={
        top,height,clipPath:`inset(${start}px 0 ${height-end}px)`,
        opacity:Math.min(.86,strength*(atlas?1:1.53))*(night?1:.85),
        transform:flip?'scaleX(-1)':undefined,
        '--optical-source':`url("${source}")`,
        '--optical-size':atlas?'100% 500%':'100% 100%',
        '--optical-position':atlas?`center ${row*25}%`:'center',
        '--optical-brightness':atlas?1:1.28,
      } as CSSProperties;
      return <div className={`home-optical-strip ${night?'is-dark':'is-light'}`} key={`${index}-${part}`} style={style}/>;
    });
  }).reverse()}</div>;
}
