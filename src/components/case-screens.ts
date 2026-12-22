import {portfolioFrames} from './portfolio-device';

const images = import.meta.glob<string>('../assets/cases/*.webp', {eager:true, import:'default'});
export type Screen = {title:string; mobile:string; desktop?:string; url?:string};
function site(slug:string, host:string, pages:[string,string][]): Screen[] {
  return [['Главная страница',''],...pages].map(([title,path],i)=>({
    title, url:'https://'+host+'/'+path,
    desktop:images[`../assets/cases/${slug}-${i}-1360.webp`],
    mobile:images[`../assets/cases/${slug}-${i}-390.webp`],
  }));
}
function app(slug:string, titles:string[]): Screen[] {
  return portfolioFrames.filter(f=>f.slug===slug).map((f,i)=>({title:titles[i],mobile:f.screen}));
}
const invitation='portfolio/aleksandr-valeriya';
type Tour = {solution:string; screens:Screen[]; features:number[]; journey:(number|'contact')[]};
export const tours:Record<string,Tour>={
  amoreterno:{
    solution:'Собрали коллекцию дизайнов и показали приглашение глазами гостя — от программы дня до ответа паре.',
    screens:site('amoreterno','amoreterno.ru',[
      ['Коллекция приглашений','templates'],['Программа дня',invitation+'#program'],
      ['Место проведения',invitation+'#venue'],['Ответ на приглашение',invitation+'#rsvp']
    ]),
    features:[1,2,3,4],journey:[1,2,'contact']
  },
  holodilka:{
    solution:'Связали поиск по каталогу с карточкой детали и формой подбора. Если нужна помощь, можно описать задачу специалисту.',
    screens:site('holodilka','holodilka60.ru',[
      ['Каталог и поиск','#catalog'],['Карточка товара','product/9f78544e-60fe-11ee-ac78-10bf4821d00a'],
      ['Заявка на подбор','contact?topic=selection&product=&q=#question'],['Услуги для бизнеса','#services']
    ]),
    features:[1,2,3,4],journey:[1,2,3]
  },
  randweelore:{
    solution:'Собрали колесо, список вариантов и настройки на одной странице. Для нескольких раундов есть режим выбывания.',
    screens:app('randweelore',['Колесо выбора','Результат вращения']),features:[0,1],journey:[]
  },
  xplore:{
    solution:'Разделили практику на направления, навыки и конкретные действия. По отметкам о выполнении можно следить за прогрессом.',
    screens:app('xplore',['Первый навык','Создание направления']),features:[1,0],journey:[]
  },
  'motor-pskov':{
    solution:'Объединили каталог с поиском и фильтрами, карту точек и список услуг автосервиса.',
    screens:site('motor-pskov','motor-pskov.ru',[['Каталог автотоваров','avtotovary/'],['Магазины на карте','contacts/'],['Услуги и цены','sto/']]),
    features:[1,1,2,3],journey:[1,2,3]
  },
  'shariki-pskov':{
    solution:'Собрали каталог композиций, палитру и фотографии оформленных праздников. Выбор можно обсудить со студией.',
    screens:site('shariki-pskov','shariki-pskov.ru',[['Каталог композиций','catalog'],['Примеры оформления','works'],['Связь со студией','contacts']]),
    features:[1,2,0,3],journey:[1,2,3]
  },
  'pskovskiy-holod':{
    solution:'Разделили продукцию по типам, описали услуги центра и добавили форму для запроса на подбор.',
    screens:site('pskovskiy-holod','holod60.ru',[['Виды оборудования','produkciya'],['Сервисный центр','o-kompanii'],['Запрос на подбор','#request']]),
    features:[1,2,3],journey:[1,2,3]
  },
  'medny-kaper':{
    solution:'Собрали описание работ, ответы на вопросы владельцев кофеен и контакты мастера на одной странице.',
    screens:site('medny-kaper','kapercoffeeservice.ru',[['Диагностика и ремонт','#service'],['Частые вопросы','#faq'],['Контакты мастера','#contact']]),
    features:[1,2,3],journey:[1,2,3]
  }
};
