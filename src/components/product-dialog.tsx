import {useEffect,useRef} from 'react';
import {motion,useReducedMotion} from 'framer-motion';
import {MessageCircle,X} from 'lucide-react';
import {offerPrice,type PublicOffer} from '../lib/public-prices';

export type ProductDetails={
  title:string;description:string;slug?:string;art?:string;offers:readonly PublicOffer[];available?:boolean;
};

export function ProductDialog({product,close,order,addToEstimate}:{
  product:ProductDetails;close:()=>void;order:(name:string,description?:string)=>void;addToEstimate?:(offer?:PublicOffer)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const reduce=useReducedMotion() || document.documentElement.classList.contains('effects-paused');
  useEffect(()=>{dialog.current?.showModal();},[]);
  const quote=product.offers.length===1?product.offers[0]:undefined;
  function add(offer?:PublicOffer) {
    dialog.current?.close();
    addToEstimate?.(offer);
  }
  return <dialog ref={dialog} className="product-dialog" aria-labelledby="product-dialog-title" onClose={close}
    onClick={event=>{if(event.currentTarget===event.target) event.currentTarget.close();}}>
    <motion.div className="product-dialog-content" initial={reduce?false:{opacity:0,y:10}} animate={{opacity:1,y:0}}
      transition={{duration:.26,ease:[.22,1,.36,1]}}>
      <header className={product.art?"product-dialog-hero":undefined}>{product.art&&<img src={product.art} alt="" decoding="async"/>}<h2 id="product-dialog-title">{product.title}</h2><button type="button" aria-label="Закрыть описание" onClick={()=>dialog.current?.close()} autoFocus><X size={20}/></button></header>
      <p>{product.description}</p>
      {quote ? <>{quote.scope!==product.description && <p>{quote.scope}</p>}<strong className="product-dialog-price">{offerPrice(quote)}</strong></> :
        product.offers.length>0 && <ul className="public-offers">{product.offers.map(offer=><li key={offer.code}>
          <div><strong>{offer.name}</strong><p>{offer.scope}</p>
            {addToEstimate && product.available!==false && <button className="secondary-panel" type="button" onClick={()=>add(offer)}>Добавить в расчёт</button>}</div><b>{offerPrice(offer)}</b>
        </li>)}</ul>}
      <div className="product-dialog-actions">
        {addToEstimate && product.available!==false && product.offers.length<=1 && <button className="secondary-panel" type="button" onClick={()=>add(quote)}>Добавить в расчёт</button>}
        {product.available!==false && <button type="button" className="btn purple" onClick={()=>{
          dialog.current?.close();
          order(product.title,quote?`Работа «${quote.name}» · ${offerPrice(quote)}. ${quote.scope}`:undefined);
        }}><MessageCircle size={17}/> Связаться</button>}
        {product.available===false && <p>Приём заказов временно приостановлен.</p>}
      </div>
    </motion.div>
  </dialog>;
}
