import {useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {offerAt,offerPrice,type PriceOverrides} from '../lib/public-prices';
import {businessSolutions,solutionQuote} from '../lib/project-packages';

export function SolutionCalculator({prices,onRequest}:{prices:PriceOverrides;onRequest:(name:string,description:string)=>void}) {
  const [selected,setSelected]=useState(0);
  const [addons,setAddons]=useState<number[]>([]);
  const solution=businessSolutions[selected];
  const quote=solutionQuote(solution,prices,addons);
  return <div className="solution-calculator">
    <div>
      <h3>Расчёт комплекта</h3>
      <div className="quote-pills" aria-label="Готовые комплекты">{businessSolutions.map((item,index)=>
        <button key={item.id} type="button" aria-pressed={selected===index} onClick={()=>{setSelected(index);setAddons([]);}}>{item.name}</button>)}</div>
      <fieldset><legend>Добавить к комплекту</legend>
        {solution.options.map(row=>{
          const offer=offerAt(row,prices);
          if(offer.period!=='once')return null;
          return <label key={row}><input type="checkbox" checked={addons.includes(row)} onChange={event=>setAddons(event.target.checked?[...addons,row]:addons.filter(item=>item!==row))}/><span>{offer.name}</span><strong>{offerPrice(offer)}</strong></label>;
        })}
      </fieldset>
    </div>
    <div className="solution-calculator-total">
      <p>Разовые работы</p><strong aria-live="polite">{quote.total}</strong>
      <ul>{quote.items.map(item=><li key={item.code}>{item.name}</li>)}</ul>
      <button className="archive-action archive-mint" type="button" onClick={()=>onRequest(solution.name,quote.description)}>Перенести в заявку <ArrowRight size={16} aria-hidden="true"/></button>
    </div>
  </div>;
}
