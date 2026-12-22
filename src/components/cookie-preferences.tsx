import {useEffect,useState} from 'react';
import {AnimatePresence} from 'framer-motion';
import {NoticeMotion} from './notice-motion';
import cookieGlass from '../assets/cookie-glass.svg';
import {COOKIE_ACCEPTED_EVENT,COOKIE_KEY,necessaryChoice,parseCookieChoice,type CookieChoice} from '../lib/cookie-preferences';
import './cookie-preferences.css';

function readChoice() {
  try { return parseCookieChoice(localStorage.getItem(COOKIE_KEY)); } catch { return null; }
}

export function CookiePreferences({effectsPaused}:{effectsPaused:boolean}) {
  const [choice,setChoice] = useState<CookieChoice | null>(readChoice);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === COOKIE_KEY || event.key === null) setChoice(readChoice());
    };
    window.addEventListener('storage',sync);
    return () => window.removeEventListener('storage',sync);
  },[]);

  function accept() {
    const next = necessaryChoice();
    try { localStorage.setItem(COOKIE_KEY,JSON.stringify(next)); } catch {}
    setChoice(next);
    window.dispatchEvent(new Event(COOKIE_ACCEPTED_EVENT));
  }

  return <AnimatePresence>{!choice && <NoticeMotion effectsPaused={effectsPaused} className="cookie-banner small-notice" aria-label="Файлы cookie">
    <img className="cookie-glass" src={cookieGlass} width="52" height="52" alt=""/>
    <p>Используем <a href="/cookies">необходимые cookie</a> для работы сайта.</p>
    <button className="notice-accept" type="button" onClick={accept}>Согласиться</button>
  </NoticeMotion>}</AnimatePresence>;
}
