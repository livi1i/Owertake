<?php
function seo_escape($v):string{return htmlspecialchars((string)($v??''),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function seo_slug(array $p):string{if(!empty($p['slug']))return $p['slug'];$hash=2166136261;foreach(mb_str_split($p['title']) as $c){$units=unpack('n*',mb_convert_encoding($c,'UTF-16BE','UTF-8'));$hash^=$units[1];$hash=($hash*16777619)&0xffffffff;}return 'project-'.dechex($hash);}
function seo_data(array $defaults):array{
 $rows=many("SELECT id,data FROM content WHERE id='public' OR id LIKE 'service:%' OR id LIKE 'faq:%' OR id LIKE 'seo:%'");$public=['projects'=>[],'contacts'=>[]];$services=[];$faq=[];$overrides=[];
 foreach($defaults['services'] as $s)$services[$s['slug']]=$s;foreach($defaults['faq'] as $f)$faq[$f['id']]=$f;
 foreach($rows as $r){$v=json_decode($r['data'],true);if($r['id']==='public')$public=$v;elseif(str_starts_with($r['id'],'service:'))$services[$v['slug']]=array_merge($services[$v['slug']]??[],$v);elseif(str_starts_with($r['id'],'faq:'))$faq[$v['id']]=array_merge($faq[$v['id']]??[],$v);elseif(str_starts_with($r['id'],'seo:'))$overrides[substr($r['id'],4)]=$v;}
 return ['websitePriceSummary'=>$defaults['websitePriceSummary']??null,'priceGroups'=>$defaults['priceGroups']??[],'pricebookTerms'=>$defaults['pricebookTerms']??'','onsitePriceTerms'=>$defaults['onsitePriceTerms']??'','prices'=>$public['prices']??[],'servicePages'=>$defaults['servicePages']??[],'contacts'=>$public['contacts']??[],'projects'=>array_merge(array_values(array_filter($public['projects']??[],fn($p)=>($p['confirmed']??false)===true)),$defaults['projects']),'services'=>array_values(array_filter($services,fn($s)=>$s['status']!=='Скрыта')),'faq'=>array_values(array_filter($faq,fn($f)=>$f['published'])),'overrides'=>$overrides];
}
function seo_blocks(array $blocks):string{$out='';foreach($blocks as [$h,$p])$out.='<section><h2>'.seo_escape($h).'</h2><p>'.seo_escape($p).'</p></section>';return $out;}
function seo_amount(array $offer,array $prices):float{
 $raw=$prices[$offer['code']]??null;
 return is_string($raw)&&preg_match('/^[0-9]{1,8}(?:\.[0-9]{1,2})?$/D',$raw)&&(float)$raw>0?(float)$raw:$offer['amount'];
}
function seo_rubles(float $price):string{
 return rtrim(rtrim(number_format($price,2,',',"\u{00a0}"),'0'),',').' ₽';
}
function seo_price_list(array $data):string{
 $suffix=['once'=>'','month'=>' / мес.','year'=>' / год','km'=>' / км','hour'=>' / ч'];
 $out='<p>'.seo_escape($data['pricebookTerms']??'').'</p>';
 foreach($data['priceGroups']??[] as $group){
  $out.='<section><h2>'.seo_escape($group['name']).'</h2>';
  foreach($group['offers'] as $o){
   $out.='<article><h3>'.seo_escape($o['name']).'</h3><strong>'.seo_rubles(seo_amount($o,$data['prices']??[])).$suffix[$o['period']].'</strong><p>'.seo_escape($o['scope']).'</p></article>';
  }
  $out.='</section>';
 }
 return $out.'<p>'.seo_escape($data['onsitePriceTerms']??'').'</p>';
}
function seo_page(string $path,array $data,string $query=''):array{
 $normalized=preg_match('~^/(?:[a-z0-9-]+/)+$~D',$path)?substr($path,0,-1):$path;
 if($normalized!==$path)return ['status'=>301,'redirect'=>$normalized.($query!==''?'?'.$query:''),'index'=>false];
 parse_str($query,$params);
 $product=$params['product']??null;
 if($path==='/service'&&is_string($product)){foreach($data['services'] as $item)if($item['slug']===$product){unset($params['product']);$rest=http_build_query($params);return ['status'=>301,'redirect'=>'/service/'.$product.($rest!==''?'?'.$rest:''),'index'=>false];}}
 $aliases=['/home'=>'/','/services'=>'/service','/pricing'=>'/price'];
 if(isset($aliases[$path]))return ['status'=>301,'redirect'=>$aliases[$path].($query!==''?'?'.$query:''),'index'=>false];
 $offers=[];$title='';$description='';$body='';$status=200;$index=true;
 if($path==='/'){$title='Создание сайтов в Пскове под ключ, CRM и Telegram-боты — ENOWAVE';$description='Закажите разработку сайта, интернет-магазина, CRM или Telegram-бота в Пскове. ENOWAVE — цифровое агентство: прайс, реальные проекты, договор и сопровождение.';$body=seo_blocks([['Цифровые решения для бизнеса',$description],['Официальное сотрудничество','ИП Игнатенко Илья Анатольевич. ИНН 511007182150. ОГРНИП 325600000016430. Стоимость и сроки согласуются в договоре.']]);}
 elseif($path==='/price'){$title='Цены на создание сайтов, CRM и Telegram-ботов в Пскове — ENOWAVE';
  $description=$data['websitePriceSummary']??'Полный прайс на сайты, CRM, дизайн, интеграции и поддержку. Состав работ и стоимость.';
  foreach($data['priceGroups']??[] as $group)if($group['id']==='01'){
   foreach($group['offers'] as $offer)$description=str_replace('{'.substr($offer['code'],4).'}',seo_rubles(seo_amount($offer,$data['prices']??[])),$description);
  }
  $body=seo_blocks([['Как читать прайс','Прайс охватывает разовые работы, абонентские услуги и работы с почасовой оплатой. Итоговый объём и стоимость согласуются перед заказом.']]).seo_price_list($data).'<ul>';foreach($data['services'] as $s)$body.='<li><a href="/service/'.seo_escape($s['slug']).'">'.seo_escape($s['name']).'</a></li>';$body.='</ul>';}
 elseif($path==='/service'){$title='Создание сайтов, CRM и автоматизация бизнеса в Пскове — ENOWAVE';$description='Разработка сайтов и интернет-магазинов, создание CRM под процессы компании и внедрение автоматизации. Сравните решения, цены и варианты поддержки.';foreach($data['services'] as $s)$body.='<section><h2><a href="/service/'.seo_escape($s['slug']).'">'.seo_escape($s['name']).'</a></h2><p>'.seo_escape($s['description']).'</p><p>'.seo_escape($s['status']).'</p></section>';}
 elseif(preg_match('~^/(?:service|services)/([a-z0-9-]+)$~D',$path,$match)){$status=404;foreach($data['services'] as $item){if($item['slug']!==$match[1])continue;if(str_starts_with($path,'/services/'))return ['status'=>301,'redirect'=>'/service/'.$item['slug'].($query!==''?'?'.$query:''),'index'=>false];$status=200;$details=$data['servicePages'][$item['slug']]??[];$title=($details['title']??$item['name'].' в Пскове').' — ENOWAVE';$description=$details['description']??$item['description'];
  $priceBlocks=[];
  foreach($details['offers']??[] as $offer){
   $price=seo_amount($offer,$data['prices']??[]);
   $offers[]=['@type'=>'Offer','name'=>$offer['name'],'description'=>$offer['scope'],'price'=>$price,'priceCurrency'=>'RUB'];
   $description=str_replace('{'.substr($offer['code'],4).'}',seo_rubles($price),$description);
   $priceBlocks[]=[$offer['name'].' — '.seo_rubles($price),$offer['scope']];
  }
  $body=seo_blocks([...$priceBlocks,...($details['sections']??[]),['Для кого',$item['audience']],['Что входит',str_replace(';',', ',$item['includes'])],['Дополнительные возможности',str_replace(';',', ',$item['options'])]]).'<a href="/price">Посмотреть цены</a> · <a href="/contacts">Обсудить задачу</a>';
  foreach($details['examples']??[] as $slug=>$label){
   foreach($data['projects'] as $p)if(($p['slug']??null)===$slug&&empty($p['concept'])){
    $body.='<p><a href="/portfolio/'.seo_escape($slug).'">'.seo_escape($label).'</a></p>';break;
   }
  }
  break;}}
 elseif($path==='/about'){$title='О компании — цифровое агентство ENOWAVE';$description='Разработка и дизайн из Пскова. Два основателя ведут проекты от первой встречи до запуска и поддержки.';$body=seo_blocks([['Как мы работаем','Согласовываем бриф, объём, бюджет и сроки в договоре. Проектируем, показываем результат по этапам, тестируем и передаём доступы.']]);}
 elseif($path==='/contacts'){$title='Контакты цифрового агентства в Пскове — ENOWAVE';$description='Связаться с ENOWAVE по телефону +7 (951) 750-67-00, обсудить проект онлайн или согласовать личную встречу в Пскове.';$blocks=[['Телефон','+7 (951) 750-67-00']];foreach(['address'=>'Адрес офиса','email'=>'Email','telegram'=>'Telegram','telegram2'=>'Telegram','hours'=>'Часы приёма'] as $key=>$label)if(!empty($data['contacts'][$key]))$blocks[]=[$label,$data['contacts'][$key]];$blocks[]=['Исполнитель','ИП Игнатенко Илья Анатольевич. ИНН 511007182150. ОГРНИП 325600000016430.'];$body=seo_blocks($blocks);}
 elseif($path==='/faq'){$title='Вопросы и ответы — ENOWAVE';$description='Ответы на вопросы о стоимости, сроках, договорах, правках, поддержке и передаче исходного кода.';$body=seo_blocks(array_map(fn($f)=>[$f['question'],$f['answer']],$data['faq']));}
 elseif($path==='/portfolio'){$title='Портфолио веб-разработки и цифровых проектов в Пскове — ENOWAVE';$description='Реальные клиентские проекты ENOWAVE. Состав решений, задачи и технологии.';foreach($data['projects'] as $p)$body.='<section><h2><a href="/portfolio/'.seo_escape(seo_slug($p)).'">'.seo_escape($p['title']).'</a></h2><p>'.seo_escape($p['description']).'</p><p>'.(!empty($p['concept'])?'Дизайн-концепция':'Клиентский проект').'</p></section>';}
 elseif(str_starts_with($path,'/portfolio/')){$p=null;foreach($data['projects'] as $item)if('/portfolio/'.seo_slug($item)===$path)$p=$item;if($p){if(!empty($p['concept']))$index=false;$title=$p['title'].' — ENOWAVE';$description=$p['description'];$blocks=[[!empty($p['concept'])?'Дизайн-концепция':'Клиентский проект',$p['description']]];foreach(['task'=>'Задача','result'=>'Результат','technologies'=>'Технологии'] as $key=>$label)if(!empty($p[$key]))$blocks[]=[$label,$p[$key]];$body=seo_blocks($blocks);}else $status=404;}
 elseif(preg_match('~^/cabinet(?:/[a-z-]+)?$~D',$path)){$index=false;$title='Рабочая система — ENOWAVE';$description='Рабочая система агентства и кабинет заказчика.';$body='<p>Для просмотра данных войдите в свой аккаунт.</p>';}
 else{$labels=['/brief'=>'Бриф проекта','/calculator'=>'Параметры проекта','/account'=>'Личный кабинет','/register'=>'Регистрация','/admin'=>'Кабинет команды','/legal'=>'Реквизиты и документы','/privacy'=>'Политика обработки персональных данных','/personal-data-consent'=>'Согласие на обработку данных','/cookies'=>'Политика cookie','/terms'=>'Пользовательское соглашение','/offer'=>'Условия заказа услуг','/service-agreement'=>'Договор оказания услуг','/marketing-consent'=>'Рекламные рассылки'];if(isset($labels[$path])){$index=false;$title=$labels[$path].' — ENOWAVE';$description='ENOWAVE — информация и взаимодействие по проектам.';$body='<p>Раздел доступен в интерактивном интерфейсе сайта.</p>';}else $status=404;}
 if($status===404){$title='Страница не найдена — ENOWAVE';$description='Проверьте адрес или откройте каталог услуг ENOWAVE.';$body='<p>Эта страница не существует или больше не опубликована.</p><a href="/service">Открыть услуги</a>';$index=false;}
 $legacyPath=match($path){'/'=>'/home','/service'=>'/services',default=>$path};
 $override=$data['overrides'][$path]??$data['overrides'][$legacyPath]??null;
 if($index&&$status===200&&$override){$title=$override['title']?:$title;$description=$override['description']?:$description;}
 return compact('offers','title','description','body','status','index');
}
function seo_schema(string $path,array $page,array $contacts,string $origin):array{
 $canonical=$origin.$path;
 $organization=['@type'=>'ProfessionalService','@id'=>$origin.'/#organization','name'=>'ENOWAVE','url'=>$origin.'/','logo'=>$origin.'/assets/enowave-glass-mark.png','telephone'=>'+7 951 750 67 00','address'=>['@type'=>'PostalAddress','addressLocality'=>'Псков','addressRegion'=>'Псковская область','addressCountry'=>'RU','streetAddress'=>$contacts['address']??'улица Белинского, 74, офис 12'],'areaServed'=>[['@type'=>'City','name'=>'Псков'],['@type'=>'Country','name'=>'Россия']]];
 if(!empty($contacts['email']))$organization['email']=$contacts['email'];
 $website=['@type'=>'WebSite','@id'=>$origin.'/#website','name'=>'ENOWAVE','url'=>$origin.'/','inLanguage'=>'ru','publisher'=>['@id'=>$organization['@id']]];
 $webPage=['@type'=>'WebPage','@id'=>$canonical.'#webpage','name'=>$page['title'],'description'=>$page['description'],'url'=>$canonical,'inLanguage'=>'ru','isPartOf'=>['@id'=>$website['@id']],'publisher'=>['@id'=>$organization['@id']]];
 $service=null;
 if(preg_match('~^/service/[a-z0-9-]+$~D',$path)){
  $service=['@type'=>'Service','@id'=>$canonical.'#service','name'=>preg_replace('/ — ENOWAVE$/u','',$page['title']),'description'=>$page['description'],'url'=>$canonical,'provider'=>['@id'=>$organization['@id']],'areaServed'=>$organization['areaServed']];
  if(!empty($page['offers']))$service['offers']=$page['offers'];
  $webPage['mainEntity']=['@id'=>$service['@id']];
 }
 $graph=[$organization,$website,$webPage];if($service)$graph[]=$service;
 return ['@context'=>'https://schema.org','@graph'=>$graph];
}
function render_seo(string $path):never{
 global $config,$release;$defaults=json_decode(file_get_contents($release.'/client/assets/seo-data.js'),true,512,JSON_THROW_ON_ERROR);$data=seo_data($defaults);$configuredOrigin=rtrim($config['origin'],'/');$production=in_array($configuredOrigin,['https://enowave.ru','https://helmerzy.tw1.ru'],true);$origin=$production?'https://enowave.ru':$configuredOrigin;header('Cache-Control: no-cache');if(!$production)header('X-Robots-Tag: noindex, nofollow');
 if($path==='/robots.txt'){header('Content-Type: text/plain; charset=utf-8');if($_SERVER['REQUEST_METHOD']!=='HEAD')echo $production?"User-agent: *\nAllow: /\nDisallow: /api/\nAllow: /api/content$\nAllow: /api/services$\nAllow: /api/faq$\nDisallow: /admin\nDisallow: /account\nDisallow: /register\nDisallow: /cabinet\nSitemap: $origin/sitemap.xml\n":"User-agent: *\nDisallow: /\n";exit;}
 if($path==='/sitemap.xml'){header('Content-Type: application/xml; charset=utf-8');if($_SERVER['REQUEST_METHOD']!=='HEAD'){$paths=['/','/service','/price','/about','/contacts','/faq','/portfolio'];foreach($data['services'] as $item)$paths[]='/service/'.$item['slug'];foreach($data['projects'] as $p)if(empty($p['concept']))$paths[]='/portfolio/'.seo_slug($p);echo '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';foreach($paths as $url)echo '<url><loc>'.seo_escape($origin.$url).'</loc></url>';echo '</urlset>';}exit;}
 $query=parse_url($_SERVER['REQUEST_URI'],PHP_URL_QUERY)??'';
 $page=seo_page($path,$data,preg_match('/[\x00-\x20\x7f]/',$query)?'':$query);if(isset($page['redirect'])){header('Location: '.$page['redirect'],true,301);exit;}http_response_code($page['status']);header('Content-Type: text/html; charset=utf-8');$canonical=$origin.$path;$robots=$production&&$page['index']?'index,follow':'noindex,nofollow';$head='<title>'.seo_escape($page['title']).'</title><meta name="description" content="'.seo_escape($page['description']).'"><meta name="robots" content="'.$robots.'"><link rel="canonical" href="'.seo_escape($canonical).'">';foreach(['title'=>$page['title'],'description'=>$page['description'],'url'=>$canonical,'type'=>'website','locale'=>'ru_RU','site_name'=>'ENOWAVE','image'=>$origin.'/assets/enowave-glass-mark.png'] as $key=>$value)$head.='<meta property="og:'.$key.'" content="'.seo_escape($value).'">';
 if($page['status']===200&&$page['index'])$head.='<script type="application/ld+json">'.json_encode(seo_schema($path,$page,$data['contacts'],$origin),JSON_UNESCAPED_UNICODE|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT).'</script>';
 $html=file_get_contents($release.'/client/index.html');$html=preg_replace('~<title>.*?</title>~s','',$html);$html=preg_replace('~<meta\s+name="description"[^>]*>~i','',$html);$html=str_replace('</head>',$head.'</head>',$html);$nav='<a href="/">ENOWAVE</a> · <a href="/service">Продукты и решения</a> · <a href="/price">Цены</a> · <a href="/portfolio">Портфолио</a> · <a href="/about">О компании</a> · <a href="/contacts">Контакты</a> · <a href="/faq">FAQ</a>';$html=str_replace('<div id="root"></div>','<div id="root"'.($page['status']===404?' data-http-status="404"':'').'><main class="seo-fallback"><nav>'.$nav.'</nav><h1>'.seo_escape($page['title']).'</h1><p>'.seo_escape($page['description']).'</p>'.$page['body'].'</main></div>',$html);if($_SERVER['REQUEST_METHOD']!=='HEAD')echo $html;exit;
}
