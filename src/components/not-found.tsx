import glass404 from '../assets/error-404-glass.webp';
import './not-found.css';

export function NotFound() {
  return <main className="interior-page missing-page" id="main" aria-labelledby="missing-title">
    <div className="missing-inner">
      <div className="missing-copy">
        <h1 id="missing-title">Страница не найдена</h1>
        <p>Проверьте адрес или перейдите в каталог, чтобы найти нужную услугу.</p>
        <div className="missing-actions">
          <a className="interior-primary" href="/home">На главную</a>
          <a className="missing-catalog" href="/service">Каталог услуг</a>
        </div>
      </div>
      <img className="missing-art" src={glass404} alt="Ошибка 404" width={1440} height={720} decoding="async" fetchPriority="high"/>
    </div>
  </main>;
}
