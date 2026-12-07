import {formatPrice,offerAt,offerPrice,type PriceOverrides} from './public-prices';

export const businessSolutions = [
  {
    id:'sales',
    name:'Единая воронка',
    stack:'Сайт + CRM',
    summary:'Запустите корпоративный сайт и принимайте заявки с UTM-метками в одной воронке продаж.',
    rows:[11,59,82],
    options:[22,173],
  },
  {
    id:'telegram',
    name:'Диалог в сделку',
    stack:'CRM + Telegram-бот',
    summary:'Бот собирает данные клиента в Telegram, а интеграция передаёт заявку в CRM для работы менеджера.',
    rows:[59,97],
    options:[93,69],
  },
  {
    id:'shop',
    name:'Витрина на связи',
    stack:'Магазин + Telegram',
    summary:'Покупатели выбирают товары на сайте, а менеджер получает заявку в Telegram и может сразу связаться с клиентом.',
    rows:[16,110],
    options:[22,114],
  },
  {
    id:'booking',
    name:'Запись рядом',
    stack:'Сайт + локальное SEO',
    summary:'Клиенты находят компанию в поиске и на Яндекс Картах, знакомятся с услугами и выбирают время на сайте.',
    rows:[15,179,183],
    options:[29,184],
  },
  {
    id:'knowledge',
    name:'Ответ под рукой',
    stack:'ИИ-ассистент + Telegram-бот',
    summary:'Веб-чат отвечает на вопросы по вашим документам, а Telegram-бот собирает обращения и отправляет их менеджеру.',
    rows:[133,89],
    options:[29,110],
  },
  {
    id:'reporting',
    name:'Пульс продаж',
    stack:'CRM + отчётность',
    summary:'Подключите почту к действующей CRM и соберите на одном экране показатели, выручку и статусы сделок.',
    rows:[83,85,86],
    options:[84,81],
  },
  {
    id:'branding',
    name:'Бренд на старте',
    stack:'Логотип + фирменный стиль',
    summary:'Готовый визуальный стиль для запуска компании и её первых рекламных материалов.',
    rows:[142,146,149],
    options:[148,151],
  },
  {
    id:'reliability',
    name:'Сайт под защитой',
    stack:'Безопасность + бэкап',
    summary:'Проверим настройки сайта, настроим HTTPS и убедимся, что данные можно восстановить из копии.',
    rows:[233,234,242],
    options:[225,226],
  },
] as const;
export type BusinessSolution=(typeof businessSolutions)[number];

export function solutionQuote(solution:BusinessSolution,prices:PriceOverrides,extras:readonly number[]=[]){
  const items=[...new Set([...solution.rows,...extras])].map(row=>offerAt(row,prices));
  const total=formatPrice(items.reduce((sum,item)=>sum+item.amount,0));
  const description=[`Комплект «${solution.name}» · ${total}`,...items.map(item=>`• ${item.name} — ${offerPrice(item)}. ${item.scope}`)].join('\n');
  return {items,total,description};
}
