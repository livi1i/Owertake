import {CalendarDays,ChartNoAxesColumn,FileCheck2,History,LayoutGrid,MailCheck,MapPinned,PackageCheck,Search,Send,SlidersHorizontal,Timer,Workflow} from 'lucide-react';
import {projectUrl} from '../lib/project-url';
import {Reveal} from './reveal';

export const reviews = {
  'amoreterno.ru': {
    goal:'Показать, чем персональное свадебное приглашение отличается от обычной открытки, и помочь паре представить, как гости будут им пользоваться.',
    path:['Посмотреть коллекцию','Открыть пример приглашения','Обсудить свой дизайн'],
    features:[
      {Icon:LayoutGrid,title:'Коллекция и примеры',text:'Работы собраны в галерею. Можно выбрать настроение, открыть пример и оценить оформление целиком.'},
      {Icon:CalendarDays,title:'Программа дня',text:'Пример приглашения показывает, как собрать дату, таймер, расписание и дресс-код в одной последовательности.'},
      {Icon:MapPinned,title:'Маршрут для гостей',text:'Адрес и карта размещаются рядом с программой. Гость получает всю информацию о месте встречи по одной ссылке.'},
      {Icon:MailCheck,title:'Ответы и приватность',text:'На сайте показаны сценарии подтверждения участия и приватного доступа для приглашённых.'},
    ],
  },
  'holodilka60.ru': {
    goal:'Помочь покупателю быстро найти конкретную запчасть или подобрать совместимый аналог, а клиенту с задачей по сервису дать прямой путь к обращению.',
    path:['Найти по названию или коду 1С','Сверить карточку товара','Уточнить наличие или подбор'],
    features:[
      {Icon:Search,title:'Поиск по товару и коду 1С',text:'Поиск вынесен на первый экран каталога. Можно начать с названия, артикула или кода из учётной системы.'},
      {Icon:LayoutGrid,title:'Структура каталога',text:'Оборудование и комплектующие разнесены по направлениям. Карточки раскрывают сведения о конкретном товаре.'},
      {Icon:PackageCheck,title:'Снова в наличии',text:'Вернувшиеся позиции собраны отдельно, чтобы их можно было заметить без повторного обхода всего каталога.'},
      {Icon:SlidersHorizontal,title:'Подбор и сервис',text:'Есть отдельный сценарий для замены и совместимости, а услуги для бизнеса вынесены в самостоятельный раздел.'},
    ],
  },
  't.me/randweelore_bot':{
    goal:'Сделать случайный выбор простым: вставить свои варианты, покрутить колесо и при желании отправить итог друзьям.',
    path:['Добавить варианты','Выбрать обычный режим или выбывание','Получить и отправить результат'],
    features:[
      {Icon:LayoutGrid,title:'Своё колесо',text:'Добавляйте тексты и числа по одному или вставляйте готовый список. Колесо поддерживает от 2 до 60 вариантов.'},
      {Icon:Timer,title:'Настройки вращения',text:'Задайте время от 2 до 20 секунд. В приложении есть светлая и тёмная темы, звук вращения и мелодия результата.'},
      {Icon:History,title:'Выбывание и история',text:'В обычном режиме колесо сразу выбирает вариант. В режиме выбывания после каждого вращения один вариант исключается, а последний оставшийся побеждает.'},
      {Icon:Send,title:'Колесо и итог по ссылке',text:'Можно поделиться подготовленным колесом или отправить результат вращения в Telegram.'},
    ],
  },
  't.me/xplore_app_bot':{
    goal:'Помочь превратить большую цель в конкретные действия и видеть прогресс по времени, которое действительно ушло на практику.',
    path:['Создать направление','Добавить навык и действие','Выполнить действие и увидеть прогресс'],
    features:[
      {Icon:LayoutGrid,title:'Свои направления',text:'Работу, учёбу, спорт, творчество и другие области можно разложить по направлениям. В каждом направлении собираются навыки и действия.'},
      {Icon:Workflow,title:'Конкретные действия',text:'Выберите направление и навык, затем сформулируйте новый шаг или повторите уже знакомое действие.'},
      {Icon:Timer,title:'Практика и XP',text:'Одна минута выполненной практики даёт 1 XP. Прогресс учитывается после выполнения действия.'},
      {Icon:ChartNoAxesColumn,title:'Цели и ритм недели',text:'Цели задают ориентиры, а обзор показывает XP за последние семь дней, время практики и выполненные действия.'},
    ],
  },
};

export function CaseReview({url}:{url?:string}) {
  const address=projectUrl(url);
  const key=address?.hostname==='t.me'?address.hostname+address.pathname.replace(/\/$/,''):address?.hostname;
  const review=reviews[key as keyof typeof reviews];
  if (!review) return null;
  return <div className="case-review">
    <Reveal><section className="case-review-goal"><span className="studio-glyph"><FileCheck2 size={22}/></span><div><h2>Задача проекта</h2><p>{review.goal}</p></div></section></Reveal>
    <section aria-label="Что проработано">
      <h2>Что проработано</h2>
      <div className="case-review-features">{review.features.map(({Icon,title,text},index)=><Reveal key={title} delay={index*100}>
        <article><span className="studio-glyph"><Icon size={23}/></span><h3>{title}</h3><p>{text}</p></article>
      </Reveal>)}</div>
    </section>
    <Reveal><section className="case-review-path"><h2>Путь посетителя</h2><ol>{review.path.map((step,index)=><li key={step}><b>{index+1}</b>{step}</li>)}</ol></section></Reveal>
  </div>;
}
