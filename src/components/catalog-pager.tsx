import {ChevronLeft, ChevronRight} from 'lucide-react';

export function CatalogPager({page, pages, change, label}:{
  page:number; pages:number; change:(page:number)=>void; label:string;
}) {
  if(pages<2) return null;
  return <div className="catalog-pager" role="group" aria-label={label}>
    <button type="button" onClick={()=>change(page-1)} disabled={page===0} aria-label="Предыдущая страница"><ChevronLeft size={22} aria-hidden="true"/></button>
    <span role="status">{page+1} / {pages}</span>
    <button type="button" onClick={()=>change(page+1)} disabled={page>=pages-1} aria-label="Следующая страница"><ChevronRight size={22} aria-hidden="true"/></button>
  </div>;
}
