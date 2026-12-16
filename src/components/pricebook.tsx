import {useMemo,useState} from 'react';
import {LayoutGrid,Printer} from 'lucide-react';
import {pricebook,offerPrice,type PriceOverrides} from '../lib/public-prices';
import {onsitePriceTerms,pricebookTerms} from '../lib/pricebook-data';

const recentOfferCodes = new Set(['P26-287','P26-288','P26-291']);
const priceDirections=[
  {name:'Сайты и магазины',ids:['01','02','03']},
  {name:'CRM-системы',ids:['04','05']},
  {name:'Боты и интеграции',ids:['06','07']},
  {name:'ИИ и автоматизация',ids:['08']},
  {name:'Дизайн и контент',ids:['09','10']},
  {name:'Продвижение',ids:['11','12']},
  {name:'Приложения',ids:['13']},
  {name:'Поддержка',ids:['14','15']},
  {name:'Хостинг и домены',ids:['16']},
  {name:'Выездные IT-услуги',ids:['17','18']},
  {name:'Персональные данные и РКН',ids:['19']},
];
const siteRanges:ReadonlyArray<{id:string;name:string;codes:readonly string[]}>=[
  {id:'landing',name:'Лендинги и сайты-визитки',codes:['P26-6','P26-7','P26-8','P26-9','P26-10','P26-287']},
  {id:'corporate',name:'Корпоративные сайты',codes:['P26-11','P26-12','P26-13','P26-14','P26-15']},
  {id:'ecommerce',name:'Интернет-магазины',codes:['P26-16','P26-17','P26-18']},
  {id:'redesign',name:'Редизайн и перенос',codes:['P26-19','P26-20']},
];
const pageSize=12;

export function Pricebook({prices,requestHref}:{prices:PriceOverrides;requestHref?:string}) {
  const groups=useMemo(()=>pricebook(prices),[prices]);
  const [direction,setDirection]=useState('Все услуги');
  const [activeGroup,setActiveGroup]=useState(location.hash==='#extra-prices'?'02':'');
  const [limit,setLimit]=useState(pageSize);
  const selectedDirection=priceDirections.find(group=>group.name===direction);
  const choices=groups.filter(group=>!selectedDirection||selectedDirection.ids.includes(group.id)).flatMap(group=>
    group.id==='01'&&selectedDirection?siteRanges.map(({id,name,codes})=>({id,name,offers:group.offers.filter(offer=>codes.includes(offer.code))})):[group]);
  const selected=choices.find(group=>group.id===activeGroup) ?? choices[0];
  const offers=selectedDirection?selected.offers:choices.flatMap(group=>group.offers);
  const showOnsiteTerms=!selectedDirection||selectedDirection.ids.includes('17');

  return <section className="pricing-section price-index price-index-full price-first-catalog" id="pricebook" aria-labelledby="pricebook-title">
    <div className="price-index-heading">
      <div><h2 id="pricebook-title">Все услуги</h2><p>{pricebookTerms}</p></div>
      {requestHref&&<a className="interior-primary" href={requestHref}>Обсудить проект</a>}
      <button className="pricing-print secondary-panel" type="button" onClick={()=>window.print()}><Printer size={17}/> Печать / PDF</button>
    </div>
    <div className="product-catalog-layout" id="extra-prices">
      <div className="product-catalog-filters price-direction-filters" role="group" aria-label="Направления прайса">
        {['Все услуги',...priceDirections.map(group=>group.name)].map(name=>
          <button type="button" key={name} aria-pressed={name===direction} onClick={()=>{setDirection(name);setActiveGroup('');setLimit(pageSize);}}>
            <LayoutGrid size={16} aria-hidden="true"/>{name}
          </button>)}
      </div>
      <div className="product-catalog-results">
        {selectedDirection&&<div className="website-catalog-tabs" role="group" aria-label="Разделы направления">
          {choices.map(({id,name})=><button type="button" key={id} aria-pressed={id===selected.id} onClick={()=>{setActiveGroup(id);setLimit(pageSize);}}>{name}</button>)}
        </div>}
        <p className="price-index-count" role="status">Услуг в разделе · {offers.length}</p>
        {showOnsiteTerms&&<p className="price-onsite-terms">{onsitePriceTerms}</p>}
        <ul className="price-index-entries price-offer-grid">
          {offers.map((offer,index)=><li className={index>=limit?'print-only-price':undefined} key={offer.code}>
            <article className="price-list-item" data-recent={recentOfferCodes.has(offer.code) || undefined}>
              <h3>{offer.name}</h3><strong>{offerPrice(offer)}</strong><p>{offer.scope}</p>
            </article>
          </li>)}
        </ul>
        {offers.length>limit&&<button type="button" className="secondary-panel price-index-more" onClick={()=>setLimit(value=>value+pageSize)}>Показать ещё {Math.min(pageSize,offers.length-limit)}</button>}
      </div>
    </div>
  </section>;
}
