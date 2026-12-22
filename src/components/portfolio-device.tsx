import amoreterno from '../assets/portfolio-amoreterno-live.webp';
import holodilka from '../assets/portfolio-holodilka-live.webp';
import wheelResult from '../assets/cases/wheel-result.webp';
import wheel from '../assets/cases/wheel.webp';
import xplore from '../assets/portfolio-xplore-direction.webp';
import xploreSkill from '../assets/cases/xplore-skill.png';
import motor from '../assets/portfolio-showcase/motor-pskov.webp';
import shariki from '../assets/portfolio-showcase/shariki-pskov.webp';
import kaper from '../assets/portfolio-showcase/medny-kaper-live.webp';
import holod from '../assets/portfolio-showcase/pskovskiy-holod-live.webp';
import macbook from '../assets/portfolio-showcase/device-macbook.webp';
import iphone from '../assets/portfolio-showcase/device-iphone.svg';
import type {PortfolioProject} from '../lib/portfolio';
import {projectUrl} from '../lib/project-url';
import {BatteryFull,Wifi} from 'lucide-react';
import './portfolio-device.css';

export const portfolioFrames = [
  {slug:'amoreterno', screen:amoreterno, type:'laptop', label:'Сайт свадебных приглашений'},
  {slug:'holodilka', screen:holodilka, type:'laptop', label:'Каталог холодильного оборудования'},
  {slug:'randweelore', screen:wheel, type:'phone', label:'Mini App для случайного выбора'},
  {slug:'xplore', screen:xploreSkill, type:'phone', label:'Mini App для развития навыков'},
  {slug:'xplore', screen:xplore, type:'phone', label:'Создание направления'},
  {slug:'motor-pskov', screen:motor, type:'laptop', label:'Каталог автотоваров'},
  {slug:'shariki-pskov', screen:shariki, type:'laptop', label:'Сайт студии праздничного декора'},
  {slug:'pskovskiy-holod', screen:holod, type:'laptop', label:'Главная страница «Псковского холода»'},
  {slug:'medny-kaper', screen:kaper, type:'laptop', label:'Главная страница «Медного Капера»'},
  {slug:'randweelore', screen:wheelResult, type:'phone', label:'Результат вращения'},
] as const;

export function PortfolioDevice({index,eager=false,project,detailed=false}:{index:number;eager?:boolean;project?:PortfolioProject;detailed?:boolean}) {
  const frame=portfolioFrames[index];
  const type=frame?.type||(projectUrl(project?.url)?.hostname==="t.me"||/приложен|бот/i.test(project?.category||"")?"phone":"laptop");
  const screen=frame?.screen||project?.image;
  const screenContent=screen?<img src={screen} alt="" loading={eager?'eager':'lazy'} decoding="async" draggable={false}/>:<span className="showcase-screen-placeholder">{project?.title}</span>;
  if(detailed) {
    const phone=type==='phone';
    return <div className="portfolio-device portfolio-photo-device" data-device={type} data-frame={index} data-project={frame?.slug} aria-hidden="true">
      <img className="portfolio-photo-body" src={phone?iphone:macbook} alt="" width={phone?814:1439} height={phone?1682:996} loading={eager?'eager':'lazy'} decoding="async" draggable={false}/>
      <div className="portfolio-photo-display">{screenContent}</div>
      {phone&&<div className="portfolio-photo-status"><Wifi/><BatteryFull/></div>}
    </div>;
  }
  return <div className="portfolio-device" data-device={type} data-frame={index} data-project={frame?.slug} aria-hidden="true">
    <div className="portfolio-device-lid">
      <div className="portfolio-device-screen">{type==='phone'&&<div className="device-status"><span><Wifi size={12}/><BatteryFull size={15}/></span></div>}{screenContent}</div>
    </div>
  </div>;
}
