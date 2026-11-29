import type {PointerEvent,ReactNode} from 'react';
import {motion,useMotionValue,useReducedMotion,useSpring} from 'framer-motion';
import './pointer-artwork.css';

export function PointerArtwork({children,className,paused=false}:{
  children:ReactNode;className:string;paused?:boolean;
}) {
  const reduced=useReducedMotion();
  const offsetX=useMotionValue(0);
  const offsetY=useMotionValue(0);
  const spring={stiffness:165,damping:23,mass:.65};
  const x=useSpring(offsetX,spring);
  const y=useSpring(offsetY,spring);

  function move(event:PointerEvent<HTMLDivElement>) {
    if(paused||reduced||event.pointerType!=='mouse'||document.documentElement.classList.contains('effects-paused')) return;
    const bounds=event.currentTarget.getBoundingClientRect();
    offsetX.set(((event.clientX-bounds.left)/bounds.width-.5)*30);
    offsetY.set(((event.clientY-bounds.top)/bounds.height-.5)*22);
  }

  function reset() {
    offsetX.set(0);
    offsetY.set(0);
  }

  return <div className={className} aria-hidden="true" onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}>
    <motion.div className="pointer-artwork-layer" style={{x,y}}>{children}</motion.div>
  </div>;
}
