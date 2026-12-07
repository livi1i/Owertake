import {Check} from 'lucide-react';
import {offerPrice,type PriceOverrides,type PublicOffer} from '../lib/public-prices';
import {businessSolutions,solutionQuote} from '../lib/project-packages';
import {Reveal} from './reveal';
import './pricing-page.css';
import sales from '../assets/products/bundle-sales.webp';
import telegram from '../assets/products/bundle-telegram.webp';
import shop from '../assets/products/bundle-shop.webp';
import booking from '../assets/products/bundle-booking.webp';
import knowledge from '../assets/products/bundle-knowledge.webp';
import reporting from '../assets/products/bundle-reporting.webp';
import branding from '../assets/products/bundle-branding.webp';
import reliability from '../assets/products/bundle-reliability.webp';

const bundleArtwork={sales,telegram,shop,booking,knowledge,reporting,branding,reliability};

export function ProductPricing({configure,prices}:{
  configure:(offers:PublicOffer[])=>void;prices:PriceOverrides;
}) {
  return <section className="interior-wrap products-chapter products-packages" id="formats" aria-labelledby="product-packages-title">
      <div className="product-section-heading"><h2 id="product-packages-title">Комплекты для бизнеса</h2>
        <p>У каждого комплекта указан состав работ и итоговая сумма. Лицензии и сторонние сервисы оплачиваются отдельно.</p></div>
      <div className="solutions-grid">
        {businessSolutions.map((bundle,index)=>{
          const {items,total}=solutionQuote(bundle,prices);
          return <Reveal key={bundle.id} delay={(index%4)*65}>
            <article className="solution-bundle">
              <div className="product-art" aria-hidden="true"><img src={bundleArtwork[bundle.id]} loading="lazy" decoding="async" alt=""/></div>
              <div className="solution-top"><span>{bundle.stack}</span><strong>{total}</strong></div>
              <h3>{bundle.name}</h3><p>{bundle.summary}</p>
              <ul>{items.map(item=><li key={item.code}><Check size={16} aria-hidden="true"/><span>{item.name}</span><b>{offerPrice(item)}</b></li>)}</ul>
              <details><summary>Что входит в работы</summary><dl>{items.map(item=><div key={item.code}><dt>{item.name}</dt><dd>{item.scope}</dd></div>)}</dl></details>
              <button className="interior-primary" type="button" onClick={()=>configure(items)}>Рассчитать</button>
            </article>
          </Reveal>;
        })}
      </div>
    </section>;
}
