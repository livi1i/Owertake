import {motion,useIsPresent,useReducedMotion,type HTMLMotionProps} from 'framer-motion';

export function NoticeMotion({effectsPaused,...props}:HTMLMotionProps<'aside'> & {effectsPaused:boolean}) {
  const present=useIsPresent();
  const reduced=useReducedMotion() || effectsPaused;
  return <motion.aside {...props} inert={!present} aria-hidden={present ? undefined : true}
    initial={reduced ? false : {opacity:0,y:8,scale:.985}}
    animate={{opacity:1,y:0,scale:1}}
    exit={{opacity:0,y:5,scale:.99,transition:{duration:reduced ? 0 : .18,ease:'easeIn'}}}
    transition={{duration:reduced ? 0 : .28,ease:[.22,1,.36,1]}}/>;
}
