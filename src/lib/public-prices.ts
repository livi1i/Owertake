import {workbookGroups} from './pricebook-data.ts';

export type PricePeriod = 'once' | 'month' | 'year' | 'hour' | 'km';
export type PublicOffer = { code: string; name: string; scope: string; amount: number; period: PricePeriod; active?:boolean; categoryId?:string };
export type PriceOverrides = Readonly<Record<string, string>>;

const selection: Readonly<Record<string, readonly number[]>> = {
  'extra-work':[110,102,162,41,114,82,97,51,93,33,34,69,22,31],
  landing:[6,7,8,9,10,287],
  corporate:[11,12,13,14,15],
  ecommerce:[16,17,18],
  telegram:[88,89,90,91,92,94,95,96,97,99,100,101],
  automation:[126,127,128,129],
  integrations:[105,106,107,113,114,115],
  'ai-assistants':[130,131,133,134],
  'ui-ux':[155,156,157,19,158],
  branding:[141,142,146,288,147],
  seo:[173,174,177,180,187],
  smm:[192,193,194,196],
  'web-apps':[202,203,204,205],
  mobile:[206,207,208],
  crm:[66,67,68],
  'crm-setup':[59,60,61,62],
  support:[226,227,228,229,230],
  hosting:[237,238,243],
  domains:[239,240,241],
  motion:[169],
  video:[170],
  'onsite-visit':[252,253,254,255,256,257,258],
  'onsite-1c':[260,261,262,263,264,265,266,267,268,269,270,271,272],
  'onsite-equipment':[273,274,275,276,277],
  'onsite-office':[278,279,280,281,282,283,284,285,286],
};

export const offerCode = (row:number) => 'P26-'+row;

export function priceOverride(offer:PublicOffer, prices:PriceOverrides):PublicOffer {
  const raw=prices['meta:'+offer.code];
  if(raw){
    let meta:Partial<PublicOffer>&{groupId?:string}={};
    try{meta=JSON.parse(raw)||{}}catch{meta={}}
    if(typeof meta.name==='string'&&typeof meta.scope==='string'&&meta.period&&['once','month','year','hour','km'].includes(meta.period)){
      offer={...offer,name:meta.name,scope:meta.scope,period:meta.period,active:meta.active!==false,categoryId:meta.groupId};
    }
  }
  const amount = prices[offer.code];
  return typeof amount === 'string' && /^[0-9]{1,8}(?:\.[0-9]{1,2})?$/.test(amount) && Number(amount)>0
    ? {...offer,amount:Number(amount)}
    : offer;
}

const groups = workbookGroups.map(({id,name,offers})=>({
  id,name,offers:offers.map(([row,name,scope,amount,period]):PublicOffer=>({code:offerCode(row),name,scope,amount,period})),
}));
const offersByCode = new Map(groups.flatMap(group=>group.offers.map(offer=>[offer.code,offer] as const)));

export function offerAt(row:number, prices:PriceOverrides = {}):PublicOffer {
  const offer=offersByCode.get(offerCode(row));
  if (!offer) throw new Error('Unknown pricebook row: '+row);
  return priceOverride(offer,prices);
}

export function pricebook(prices:PriceOverrides = {}) {
  const result=groups.map(({id,name})=>({id,name,offers:[] as PublicOffer[]}));
  const buckets=new Map<string,PublicOffer[]>(result.map(row=>[row.id,row.offers]));
  for(const group of groups)for(const base of group.offers){
    const offer=priceOverride(base,prices);
    if(offer.active!==false)(buckets.get(offer.categoryId||group.id)??buckets.get(group.id)!).push(offer);
  }
  return result;
}

export function offersFor(slug:string, prices:PriceOverrides = {}):readonly PublicOffer[] {
  return Object.hasOwn(selection,slug) ? selection[slug].map(row=>offerAt(row,prices)).filter(o=>o.active!==false) : [];
}

const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const periodLabels = {once:'',month:' / мес.',year:' / год',hour:' / ч',km:' / км'};

export function formatPrice(amount:number, period:PricePeriod = 'once') {
  return rubles.format(amount)+'\u00a0₽'+periodLabels[period];
}

export function offerPrice(offer:PublicOffer) {
  return offer.active===false?'временно недоступно':formatPrice(offer.amount,offer.period);
}

export const websitePriceSummary = 'Создание сайтов в Пскове в ENOWAVE. Визитка на шаблоне — {10}, лендинг до 6 блоков — {7}, корпоративный сайт «Старт» — {11}, интернет-магазин без онлайн-оплаты — {16}.';

export function withOfferPrices(text:string,prices:PriceOverrides) {
  return text.replace(/\{(\d+)\}/g,(_,row)=>offerPrice(offerAt(Number(row),prices)));
}

export function startingOffer(slug:string, prices?:PriceOverrides) {
  return offersFor(slug,prices)[0];
}
