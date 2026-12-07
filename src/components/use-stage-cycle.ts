import {useEffect,useRef,useState} from 'react';
import {useInView} from 'framer-motion';

export function useStageCycle(count:number,paused:boolean) {
  const track=useRef<HTMLOListElement>(null);
  const inView=useInView(track,{amount:.22});
  const [active,setActive]=useState(-1);

  useEffect(()=>{
    setActive(-1);
    if(paused||!inView) return;
    const stepDuration=1550;
    const resetAt=stepDuration*(count-1)+2400;
    let timers:number[]=[];
    const startCycle=()=>{
      timers=Array.from({length:count},(_,index)=>
        window.setTimeout(()=>setActive(index),220+index*stepDuration));
      timers.push(window.setTimeout(()=>setActive(-1),resetAt));
    };
    startCycle();
    const cycle=window.setInterval(startCycle,resetAt+1000);
    return ()=>{window.clearInterval(cycle);timers.forEach(window.clearTimeout);};
  },[count,inView,paused]);

  return {track,active};
}
