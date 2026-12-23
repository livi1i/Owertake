<?php
declare(strict_types=1);
/*office-schema*/
function reply($data,int $status=200):never{http_response_code($status);header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
function bad(string $message,int $status=400):never{throw new RuntimeException($message,$status);}
function txt($v,int $max=3000):string{return is_string($v)?mb_substr(trim($v),0,$max):'';}
function uid():string{return bin2hex(random_bytes(16));}
function lead_reference(string $id):string{
 return 'EW-'.implode('-',str_split(strtoupper(substr(str_replace('-','',$id),0,12)),4));
}
function send_enowave_email(string $recipient,string $subject,string $text,string $html,?string $replyTo=null):bool{
 $from='site@enowave.ru';
 $boundary='enowave-'.uid();
 $headers=['From'=>'ENOWAVE <'.$from.'>','MIME-Version'=>'1.0','Content-Type'=>'multipart/alternative; boundary="'.$boundary.'"'];
 if($replyTo!==null)$headers['Reply-To']=$replyTo;
 $message='';
 foreach(['plain'=>$text,'html'=>$html] as $type=>$part){
  $message.='--'.$boundary."\r\nContent-Type: text/".$type."; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($part));
 }
 return mail($recipient,'=?UTF-8?B?'.base64_encode($subject).'?=',$message.'--'.$boundary."--\r\n",$headers,'-f'.$from);
}
function notify_new_lead(string $reference,string $name,string $contact,string $service,string $description):void{
 $fields=['Имя'=>$name,'Контакт'=>$contact,'Услуга'=>$service,'Описание задачи'=>$description];
 if(preg_match('/\AСпособ связи: (Телефон|Почта|Telegram|ВКонтакте)\R\R/u',$description,$match)){
  $fields=['Имя'=>$name,'Способ связи'=>$match[1],'Контакт'=>$contact,'Услуга'=>$service,
   'Описание задачи'=>substr($description,strlen($match[0]))];
 }
 $text="Новая заявка ENOWAVE $reference\r\n\r\n";
 $rows='';
 foreach($fields as $label=>$value){
  $text.=$label.":\r\n".$value."\r\n\r\n";
  $safeValue=nl2br(htmlspecialchars($value,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8'),false);
  $rows.='<tr><td style="padding:12px 0;border-bottom:1px solid #e0eaf3">'
   .'<div style="color:#3a566d;font-size:13px;font-weight:bold">'.$label.'</div>'
   .'<div style="padding-top:4px;color:#0b2841;font-size:16px;line-height:1.55;overflow-wrap:anywhere;word-break:break-word">'.$safeValue.'</div></td></tr>';
 }
 $text.="Открыть CRM: https://enowave.ru/cabinet\r\n";
 $html=<<<HTML
<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Новая заявка ENOWAVE</title></head>
<body style="margin:0;background:#e7edf7;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;table-layout:fixed">
<tr><td style="padding:24px;background:#021b3e;background-image:linear-gradient(145deg,#021b3e,#03476c);border-radius:18px 18px 0 0;color:#f1fcff">
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="padding-right:10px"><img width="32" height="32" src="https://enowave.ru/assets/enowave-glass-mark.png" alt="" style="display:block;border:0"></td><td style="font-size:18px;font-weight:bold;color:#f1fcff">ENOWAVE</td></tr></table>
<h1 style="margin:18px 0 8px;font-size:26px;line-height:1.2;color:#f1fcff">Новая заявка с сайта</h1>
<div style="font-size:15px;color:#a4ffe1;font-weight:bold">{$reference}</div>
</td></tr>
<tr><td style="padding:10px 24px 24px;background:#fff;border-radius:0 0 18px 18px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed">{$rows}</table>
<a href="https://enowave.ru/cabinet" style="display:inline-block;margin-top:20px;padding:12px 18px;background:#a4ffe1;border-radius:10px;color:#08293b;font-weight:bold;text-decoration:none">Открыть CRM</a>
</td></tr></table></td></tr></table>
</body></html>
HTML;
 try {
  if(send_enowave_email('info@enowave.ru','Новая заявка ENOWAVE '.$reference,$text,$html))return;
 } catch(Throwable $error) {
  // The request is already saved. Keep the success response independent of mail transport.
 }
 error_log('ENOWAVE lead email submission failed: '.$reference);
}
function nowms():int{return (int)floor(microtime(true)*1000);}
function stamp():string{return gmdate('Y-m-d\TH:i:s.000\Z');}
function query(string $sql,array $p=[]):PDOStatement{global $db;$s=$db->prepare($sql);$s->execute($p);return $s;}
function one(string $sql,array $p=[]){return query($sql,$p)->fetch(PDO::FETCH_ASSOC)?:null;}
function many(string $sql,array $p=[]):array{return query($sql,$p)->fetchAll(PDO::FETCH_ASSOC);}
function record_consent(string $id,string $purpose):void{global $body;query('INSERT INTO content(id,data) VALUES (?,?)',['consent:'.$id,json_encode(['recordId'=>$id,'purpose'=>$purpose,'version'=>in_array($body['consentVersion']??'',['2026-11-16.1','2026-12-04.1','2026-12-08.1','2026-12-11.1'],true)?$body['consentVersion']:'legacy-unspecified','accepted'=>true,'created'=>stamp()],JSON_UNESCAPED_UNICODE)]);}
function signedin():void{global $user;if(!$user)bad('Войдите в аккаунт',401);}
function admin():void{global $user;signedin();if($user['role']!=='admin')bad('Доступ только для команды',403);}
function rate(string $type,int $limit):void{$key=$type.':'.($_SERVER['REMOTE_ADDR']??'local');$t=nowms();query('INSERT INTO attempts(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END',[$key,$t+900000,$t,$t]);if(one('SELECT count FROM attempts WHERE key=?',[$key])['count']>$limit)bad('Слишком много попыток. Попробуйте через 15 минут',429);}
function office_html(string $subject,string $message,?string $name=null):string{
 $shell=<<<'SHELL'
<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{{title}}</title></head>
<body style="margin:0;background:#edf5fb;font:16px Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">{{preview}}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#edf5fb"><tr><td align="center" style="padding:26px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:568px;table-layout:fixed;background:white;border-radius:24px;font:16px Arial,sans-serif;color:#062744">
<tr><td bgcolor="#042646" style="padding:30px 6%;border-radius:24px 24px 0 0;background-image:linear-gradient(120deg,#021939,#005879);color:#f1fcff">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img width="36" height="36" src="https://enowave.ru/assets/enowave-glass-mark.png" alt="" style="display:block;border:0"></td><td style="padding-left:9px;font:bold 22px Arial,sans-serif;color:#f1fcff;letter-spacing:-.6px">ENOWAVE</td></tr></table>
<p style="margin:32px 0 10px;color:#a7ffe2;font-size:12px;font-weight:700;letter-spacing:1.6px">{{label}}</p>
<h1 style="margin:0;font:bold 30px/1.14 Arial,sans-serif;letter-spacing:-.9px;overflow-wrap:anywhere;color:#f1fcff">{{title}}</h1>
</td></tr>
<tr><td style="padding:28px 6% 30px;line-height:1.55;word-break:break-word;overflow-wrap:anywhere">{{content}}
<p style="margin:24px 0 0"><a href="{{url}}" style="display:inline-block;padding:14px 24px;background:#a4ffdf;border-radius:40px;font:bold 16px/1.3 Arial,sans-serif;color:#03223f;text-decoration:none">{{cta}}</a></p>
</td></tr>
<tr><td style="padding:22px 6%;border-top:1px solid #d9eaf4;border-radius:0 0 24px 24px;background:#f8fcff;color:#3d5e73;font:14px/1.8 Arial,sans-serif">
<b style="color:#042646">Команда ENOWAVE</b> · Псков<br>
<a href="tel:+79517506700" style="color:#045e82;text-decoration:none;white-space:nowrap">+7 (951) 750-67-00</a> &nbsp; <a href="mailto:info@enowave.ru" style="color:#045e82">info@enowave.ru</a><br>
<a href="https://enowave.ru/" style="color:#045e82">enowave.ru</a>
</td></tr></table></td></tr></table></body></html>
SHELL;
 $welcome=<<<'WELCOME'
<p style="margin:0 0 18px">Здравствуйте, {{name}}!</p>
<p style="margin:0 0 22px">Спасибо за регистрацию в ENOWAVE. Почта подтверждена. В личном кабинете можно обсудить задачу, следить за ходом проекта и получать документы.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#e5f9fa;border-radius:18px;padding:22px">
<b style="font-size:12px;letter-spacing:1.3px;color:#056963">ВАШ БОНУС</b>
<h2 style="margin:8px 0 12px;font:bold 23px/1.2 Arial,sans-serif;color:#052947">Бесплатная консультация</h2>
Расскажите, что хотите запустить или улучшить. Обсудим задачу и подскажем, с чего начать.
</td></tr></table>
<p style="margin:20px 0 0">Чтобы договориться о консультации, ответьте на это письмо или оставьте обращение в кабинете. Достаточно пары предложений.</p>
WELCOME;
 $escape=fn($v)=>htmlspecialchars($v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
 return strtr($shell,[
 '{{title}}'=>$escape($subject),'{{preview}}'=>$name===null?$escape($subject):'Спасибо за регистрацию. Ваш бонус — бесплатная консультация.',
 '{{label}}'=>$name===null?'ПИСЬМО АГЕНТСТВА':'ЛИЧНЫЙ КАБИНЕТ',
 '{{content}}'=>$name===null?nl2br($escape($message)):str_replace('{{name}}',$escape($name),$welcome),
 '{{url}}'=>'https://enowave.ru/cabinet','{{cta}}'=>'Открыть личный кабинет']);
}
function send_welcome_email(string $email,string $name):bool{
 $subject='Добро пожаловать в ENOWAVE!';
 $text="$name, спасибо за регистрацию! Ваш бонус — бесплатная консультация. Ответьте на это письмо или напишите на info@enowave.ru. +7 (951) 750-67-00 · https://enowave.ru/cabinet";
 return send_enowave_email($email,$subject,$text,office_html($subject,'',$name),'info@enowave.ru');
}
function send_registration_email(string $email,string $code):bool{
 $text="Код подтверждения ENOWAVE: {$code}\r\n\r\nВведите его на странице регистрации. Код действует 10 минут. Если вы не запрашивали регистрацию, проигнорируйте это письмо.";
 $html=<<<HTML
<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Подтвердите почту — ENOWAVE</title></head>
<body style="margin:0;padding:0;background:#e7edf7;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#e7edf7"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px">
<tr><td style="padding:26px 26px 30px;background:#021b3e;background-image:linear-gradient(145deg,#021b3e,#03476c);border-radius:22px;color:#f1fcff">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td valign="middle" style="padding-right:10px"><img width="34" height="34" src="https://enowave.ru/assets/enowave-glass-mark.png" alt="" style="display:block;border:0"></td>
<td valign="middle" style="font-size:20px;letter-spacing:1px;font-weight:bold;color:#f1fcff">ENOWAVE</td>
</tr></table>
<h1 style="margin:24px 0 10px;font-size:26px;line-height:1.2;color:#f1fcff">Подтвердите электронную почту</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#ddf4ff">Введите этот код на странице регистрации, чтобы создать аккаунт.</p>
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="background:#a4ffe1;border-radius:12px;padding:12px 19px 12px 25px;color:#08293b;font-family:Consolas,'Courier New',monospace;font-size:34px;line-height:1.2;letter-spacing:6px;font-weight:bold"><span dir="ltr" style="-webkit-user-select:all;user-select:all">{$code}</span></td></tr></table>
<p style="margin:16px 0"><a href="https://enowave.ru/register#copy-{$code}" target="_blank" rel="noreferrer" style="display:inline-block;border:1px solid #a4ffe1;border-radius:40px;padding:12px 22px;color:#a4ffe1;font-weight:bold;text-decoration:none">Скопировать код</a></p>
<p style="margin:0;color:#ddf4ff;font-size:13px">На открывшейся странице нажмите «Скопировать код» и вернитесь к регистрации.</p>
<p style="margin:17px 0 0;font-size:14px;line-height:1.5;color:#ddf4ff">Код действует 10 минут. Никому его не сообщайте.</p>
</td></tr>
<tr><td style="padding:16px 10px 0;font-size:13px;line-height:1.5;color:#243b58">Если вы не запрашивали регистрацию, проигнорируйте письмо.<br>Вопросы по аккаунту — <a href="mailto:info@enowave.ru" style="color:#064673">info@enowave.ru</a></td></tr>
</table>
</td></tr></table>
</body></html>
HTML;
 return send_enowave_email($email,'Подтвердите почту — ENOWAVE',$text,$html,'info@enowave.ru');
}
function register_with_email(string $path,array $input):never{
 global $db;
 $confirm=str_ends_with($path,'/confirm');$resend=str_ends_with($path,'/resend');
 rate($confirm?'registration-verify':'registration-send',$confirm?30:8);
 $email=strtolower(trim(is_string($input['email']??null)?$input['email']:''));
 if(strlen($email)>200||!filter_var($email,FILTER_VALIDATE_EMAIL))bad('Проверьте адрес электронной почты');
 $key='registration:'.hash('sha256',$email);$now=nowms();
 $token=is_string($input['challenge']??null)?$input['challenge']:'';$tokenHash=hash('sha256',$token);
 if($confirm){
  $code=$input['code']??null;
  if(!preg_match('/^[a-f0-9]{32}$/D',$token)||!is_string($code)||!preg_match('/^\d{4}$/D',$code))bad('Введите четырёхзначный код');
  $row=one("UPDATE content SET data=json_set(data,'$.attempts',json_extract(data,'$.attempts')+1) WHERE id=? AND json_extract(data,'$.tokenHash')=? AND json_extract(data,'$.expires')>CAST(? AS INTEGER) AND json_extract(data,'$.attempts')<5 RETURNING data",[$key,$tokenHash,$now]);
  if(!$row)bad('Код истёк или исчерпаны попытки. Запросите новый код.');
  $draft=json_decode($row['data'],true,512,JSON_THROW_ON_ERROR);
  if(!hash_equals($draft['codeHash'],hash('sha256',$token.':'.$code)))bad('Неверный код подтверждения');
  $id=uid();$db->beginTransaction();
  $insert=query("INSERT INTO users(id,name,email,password,salt,created) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM content WHERE id=? AND json_extract(data,'$.tokenHash')=? AND json_extract(data,'$.expires')>CAST(? AS INTEGER)) ON CONFLICT(email) DO NOTHING",[$id,$draft['name'],$email,$draft['password'],$draft['salt'],stamp(),$key,$tokenHash,nowms()]);
  if($insert->rowCount()!==1)bad('Не удалось завершить регистрацию. Войдите или запросите новый код.',409);
  query('INSERT INTO content(id,data) VALUES (?,?)',['consent:'.$id,json_encode(['recordId'=>$id,'purpose'=>'account','version'=>$draft['consentVersion'],'accepted'=>true,'created'=>$draft['consentedAt']],JSON_THROW_ON_ERROR)]);
  query("DELETE FROM content WHERE id=? AND json_extract(data,'$.tokenHash')=?",[$key,$tokenHash]);$db->commit();
  try{if(!send_welcome_email($email,$draft['name']))error_log('Welcome mail failed');}catch(Throwable $e){error_log('Welcome mail unavailable');}
  reply(['ok'=>true]);
 }
 query("DELETE FROM content WHERE id LIKE 'registration:%' AND json_extract(data,'$.expires')<=CAST(? AS INTEGER)",[$now]);
 $row=one('SELECT data FROM content WHERE id=?',[$key]);$draft=$row?json_decode($row['data'],true,512,JSON_THROW_ON_ERROR):null;
 if($resend&&(!$draft||!hash_equals($draft['tokenHash'],$tokenHash)))bad('Начните регистрацию заново');
 if($draft&&$draft['sentAt']+60000>$now)bad('Повторный код можно запросить через минуту',429);
 if(!$resend){
  $name=txt($input['name']??'',80);$pass=$input['password']??null;
  if($name===''||!is_string($pass)||mb_strlen($pass)<10||mb_strlen($pass)>128||($input['consent']??null)!==true)bad('Укажите имя, пароль от 10 до 128 символов и подтвердите согласие');
  if(one('SELECT id FROM users WHERE email=?',[$email]))bad('Не удалось зарегистрироваться с этой почтой');
  $salt=uid();$version=$input['consentVersion']??null;
  $draft=['name'=>$name,'salt'=>$salt,'password'=>hash_pbkdf2('sha256',$pass,$salt,100000,64),'consentVersion'=>in_array($version,['2026-11-16.1','2026-12-04.1','2026-12-08.1','2026-12-11.1'],true)?$version:'legacy-unspecified','consentedAt'=>stamp()];
 }
 $token=uid();$code=str_pad((string)random_int(0,9999),4,'0',STR_PAD_LEFT);
 $next=array_merge($draft,['tokenHash'=>hash('sha256',$token),'codeHash'=>hash('sha256',$token.':'.$code),'attempts'=>0,'sentAt'=>$now,'expires'=>$now+600000]);
 $saved=query("INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE json_extract(content.data,'$.sentAt')<=CAST(? AS INTEGER)",[$key,json_encode($next,JSON_THROW_ON_ERROR),$now-60000]);
 if($saved->rowCount()!==1)bad('Повторный код можно запросить через минуту',429);
 if(!send_registration_email($email,$code)){
  query("DELETE FROM content WHERE id=? AND json_extract(data,'$.tokenHash')=?",[$key,$next['tokenHash']]);
  reply(['error'=>'Не удалось отправить код. Попробуйте позже.'],503);
 }
 reply(['challenge'=>$token,'email'=>$email,'resendAfter'=>60]);
}
$publicOnly=defined('ENOWAVE_PUBLIC_ONLY')&&ENOWAVE_PUBLIC_ONLY;
if($publicOnly){
 $publicPath=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
 $publicMethod=$_SERVER['REQUEST_METHOD'];
 header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'");
 if(str_starts_with($publicPath,'/api/')&&(!in_array($publicMethod,['GET','HEAD'],true)||!in_array($publicPath,['/api/health','/api/content','/api/services','/api/faq'],true))){
  reply(['error'=>'Маршрут недоступен'],404);
 }
 if(preg_match('~^/(account|register|admin|cabinet|brief|personal-data-consent|marketing-consent|cookies)(?:/|$)~D',$publicPath)){
  http_response_code(404);header('Cache-Control: no-store');exit;
 }
}
try{
 $db=new PDO('sqlite:'.$private.'/data.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_TIMEOUT=>10]);$db->exec('PRAGMA foreign_keys=ON');$db->exec('PRAGMA busy_timeout=10000');
 if($publicOnly)$db->exec("PRAGMA query_only=ON");
 if(!$publicOnly&&!one("SELECT name FROM sqlite_master WHERE name='users'")){$lock=fopen($private.'/schema.lock','c');flock($lock,LOCK_EX);if(!one("SELECT name FROM sqlite_master WHERE name='users'")){$db->beginTransaction();$db->exec(file_get_contents($private.'/schema.sql'));$db->commit();chmod($private.'/data.sqlite',0600);}flock($lock,LOCK_UN);fclose($lock);}
 $method=$_SERVER['REQUEST_METHOD'];$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);$body=[];
 if(!$publicOnly&&defined('OS5_OFFICE_SQL')&&($path==='/api/register/confirm'||str_starts_with($path,'/api/os5/'))&&os5_enabled()&&!one("SELECT 1 FROM sqlite_master WHERE name IN ('os5_partner_numbers_insert','os5_account_messages','os5_renewal_bills','os5_maintenance_terms','os5_framework_orders','os5_outgoing','os5_ticket_response','os5_document_finance','os5_document_archive','os5_project_board','os5_deal_access','os5_lead_links') GROUP BY 1 HAVING count(*)=12")){
  os5_atomic(function()use($db){$db->exec(OS5_OFFICE_SQL);});
 }
 if(!$publicOnly&&defined('OS5_DIRECT_SQL')&&str_starts_with($path,'/api/os5/')&&os5_enabled()&&!one("SELECT 1 FROM sqlite_master WHERE name='os5_project_direct_gate'")){
  $db->exec('PRAGMA foreign_keys=OFF; PRAGMA legacy_alter_table=ON');
  try {
   os5_atomic(function()use($db){
    if(one("SELECT 1 FROM sqlite_master WHERE name='os5_project_direct_gate'"))return;
    if(array_column(many('PRAGMA table_info(os5_projects)'),'name')!==['id','deal_id','client_id','invoice_id','owner_id','created_by','title','created']
      ||one("SELECT 1 FROM sqlite_master WHERE tbl_name='os5_projects' AND ((type='index' AND sql IS NOT NULL) OR (type='trigger' AND name NOT IN ('os5_project_gate','os5_create_project_plan','os5_document_link_new_project')))")
      ||!one("SELECT 1 FROM sqlite_master WHERE name='os5_document_finance'"))throw new RuntimeException('Unsupported project schema');
    $db->exec(OS5_DIRECT_SQL);
    if(one('PRAGMA foreign_key_check'))throw new RuntimeException('Invalid project references');
   });
  } finally {$db->exec('PRAGMA legacy_alter_table=OFF; PRAGMA foreign_keys=ON');}
 }
 if(!str_starts_with($path,'/api/')){
  if(!in_array($method,['GET','HEAD'],true))reply(['error'=>'Метод не поддерживается'],405);
  if(preg_match('~^/cabinet(?:/[a-z-]+)?$~D',$path)&&function_exists('os5_enabled')&&os5_enabled()){
   header('Content-Type: text/html; charset=utf-8');header('Cache-Control: private, no-store');header('X-Robots-Tag: noindex, nofollow');
   header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
   if($method==='GET')echo json_decode(file_get_contents($release.'/client/assets/os5-workspace-shell.js'),true,512,JSON_THROW_ON_ERROR);
   exit;
  }
  if(function_exists('render_seo'))render_seo($path);
  reply(['error'=>'SEO module unavailable'],503);
 }
 if(!in_array($method,['GET','HEAD'],true)){
  if(!str_contains($_SERVER['CONTENT_TYPE']??'','application/json'))bad('Ожидается JSON',415);
  $origin=$_SERVER['HTTP_ORIGIN']??'';
  $enowaveOrigin=$origin==='https://enowave.ru'&&($_SERVER['HTTP_HOST']??'')==='enowave.ru'&&$config['origin']==='https://helmerzy.tw1.ru';
  if($origin&&$origin!==$config['origin']&&!$enowaveOrigin)bad('Недопустимый источник запроса',403);
  $requestLimit=$method==='POST'&&preg_match('~^/api/(?:leads/[\w-]+/attachments|os5/invoices/[\w-]+/(?:issue|signed))$~',$path)?710000:20000;if($method==='POST'&&preg_match('~^/api/leads/[\w-]+/attachments$~',$path))$requestLimit=2810000;
  if($method==='PUT'&&$path==='/api/os5/avatar')$requestLimit=231000;
  if($method==='POST'&&preg_match('~^/api/os5/(?:renewals|orders/[\w-]+/(?:link|act))$~',$path))$requestLimit=710000;
  $raw=file_get_contents('php://input',false,null,0,$requestLimit+1);if(strlen($raw)>$requestLimit)bad('Запрос слишком большой',413);$body=json_decode($raw,true);if(!is_array($body))bad('Некорректный запрос');
 }
 if($method==='POST'&&$path==='/api/recovery'){
  rate('recovery',8);
  $db->exec('CREATE TABLE IF NOT EXISTS password_links (digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL)');
  query('DELETE FROM password_links WHERE expires<=?',[nowms()]);
  if(isset($body['token'])){
   $token=$body['token'];$pass=$body['password']??null;
   if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token))bad('Запросите новую ссылку');
   if(!is_string($pass)||mb_strlen($pass)<12||mb_strlen($pass)>128)bad('Пароль должен содержать от 12 до 128 символов');
   $salt=uid();$hash=hash_pbkdf2('sha256',$pass,$salt,100000,64);
   $db->beginTransaction();
   try{
    $digest=hash('sha256',$token);
    $row=one('SELECT user_id FROM password_links WHERE digest=? AND expires>?',[$digest,nowms()]);
    if(!$row)bad('Ссылка истекла или уже использована. Запросите новую.');
    $id=$row['user_id'];
    query('DELETE FROM password_links WHERE user_id=?',[$id]);
    query('UPDATE users SET password=?,salt=? WHERE id=?',[$hash,$salt,$id]);
    query('DELETE FROM sessions WHERE user_id=?',[$id]);
    $db->commit();
   }catch(Throwable $e){$db->rollBack();throw $e;}
   reply(['ok'=>true]);
  }
  $email=strtolower(txt($body['email']??'',200));
  $u=one('SELECT id FROM users WHERE email=?',[$email]);
  if($u&&filter_var($email,FILTER_VALIDATE_EMAIL)){
   $token=bin2hex(random_bytes(32));$digest=hash('sha256',$token);$now=nowms();
   $put=query('INSERT INTO password_links SELECT ?,?,? WHERE (SELECT COUNT(*) FROM password_links WHERE user_id=?)<3 AND NOT EXISTS(SELECT 1 FROM password_links WHERE user_id=? AND expires>?)',[$digest,$u['id'],$now+900000,$u['id'],$u['id'],$now+840000]);
   if($put->rowCount()){
    $url='https://enowave.ru/account?recover=1#'.$token;
    $note='Ссылка действует 15 минут. Если вы не запрашивали смену пароля, проигнорируйте письмо.';
    $html='<div style="background:#032443;color:white;padding:32px;border-radius:24px;font:16px Arial"><b style="color:#acffdf">ENOWAVE</b><h2>Восстановление доступа</h2><a style="display:inline-block;background:#acffdf;color:#032443;border-radius:28px;padding:14px 22px;text-decoration:none" href="'.$url.'">Задать новый пароль</a><p>'.$note.'</p></div>';
    if(!send_enowave_email($email,'ENOWAVE — восстановление доступа',$url."\n".$note,$html))query('DELETE FROM password_links WHERE digest=?',[$digest]);
   }
  }
  reply(['ok'=>true]);
 }
 $cookie=$publicOnly?'':($_COOKIE['ot_session']??'');$user=$cookie?one('SELECT u.id,u.name,u.email,u.role FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires>?',[hash('sha256',$cookie),nowms()]):null;
 if(preg_match('~^/api/os5(?:/|$)~',$path)){
  if(!function_exists('os5_dispatch'))reply(['enabled'=>false],$path==='/api/os5/status'?200:503);
  try{os5_dispatch($path,$method,$body);}catch(PDOException $error){os5_error($error);}
 }
 if($path==='/api/admin/consents'&&$method==='GET'){admin();reply(['consents'=>array_map(fn($r)=>json_decode($r['data']),many("SELECT data FROM content WHERE id LIKE 'consent:%' ORDER BY id"))]);}
 if(in_array($path,['/api/services','/api/admin/services'],true)&&$method==='GET'){$isAdmin=$path==='/api/admin/services';if($isAdmin)admin();$items=array_map(fn($r)=>json_decode($r['data'],true),many("SELECT data FROM content WHERE id LIKE 'service:%'"));reply(['services'=>array_map(fn($s)=>!$isAdmin&&$s['status']==='Скрыта'?['slug'=>$s['slug'],'status'=>$s['status']]:$s,$items)]);}
 if($path==='/api/admin/services'&&$method==='PUT'){admin();$slug=$body['slug']??'';if(!is_string($slug)||strlen($slug)>60||!preg_match('~^[a-z0-9]+(-[a-z0-9]+)*$~D',$slug)||!in_array($body['status']??'',['Доступна','По согласованию','Временно недоступна','Скрыта'],true)||!in_array($body['category']??'',['Сайты','Боты и автоматизация','ИИ','Дизайн','Продвижение','Видео и 3D','Приложения','Сопровождение','CRM','Хостинг и домены'],true))bad('Проверьте адрес, направление и статус');$item=['slug'=>$slug,'category'=>$body['category'],'status'=>$body['status']];foreach(['name','description','includes','audience','options'] as $key){if(!is_string($body[$key]??null)||mb_strlen($body[$key])>($key==='name'?100:1500)||($key!=='options'&&!trim($body[$key])))bad('Заполните описание услуги');$item[$key]=trim($body[$key]);}query('INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',['service:'.$slug,json_encode($item,JSON_UNESCAPED_UNICODE)]);reply(['ok'=>true]);}
 if(in_array($path,['/api/faq','/api/admin/faq'],true)&&$method==='GET'){$adminView=$path==='/api/admin/faq';if($adminView)admin();$items=array_map(fn($r)=>json_decode($r['data'],true),many("SELECT data FROM content WHERE id LIKE 'faq:%'"));reply(['faq'=>array_map(fn($x)=>$adminView||$x['published']?$x:['id'=>$x['id'],'published'=>false],$items)]);}
 if($path==='/api/admin/faq'&&$method==='PUT'){admin();$id=$body['id']??null;if(!is_string($id)||strlen($id)>60||!preg_match('~^[a-z0-9]+(-[a-z0-9]+)*$~D',$id)||!is_bool($body['published']??null)||!in_array($body['category']??'',['Стоимость и сроки','Оплата и договор','Разработка и правки','Поддержка','Код и права','Сотрудничество'],true))bad('Проверьте идентификатор, тему и статус');foreach(['question'=>200,'answer'=>1500] as $key=>$max)if(!is_string($body[$key]??null)||!trim($body[$key])||mb_strlen($body[$key])>$max)bad('Заполните вопрос и ответ');$item=['id'=>$id,'category'=>$body['category'],'published'=>$body['published'],'question'=>trim($body['question']),'answer'=>trim($body['answer'])];query('INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',['faq:'.$id,json_encode($item,JSON_UNESCAPED_UNICODE)]);reply(['ok'=>true]);}

 if($path==='/api/documents'||preg_match('~^/api/documents/[\w-]+$~',$path)){
  signedin();$adminView=$user['role']==='admin';
  $canRead=function($d)use($adminView,$user){$lead=one('SELECT user_id FROM leads WHERE id=?',[$d['leadId']]);return $lead&&($adminView||$lead['user_id']===$user['id']);};
  $present=function($d)use($adminView){if($adminView)return $d;$versions=array_values(array_filter($d['versions'],fn($v)=>$v['version']===$d['publishedVersion']));return ['id'=>$d['id'],'number'=>$d['number'],'leadId'=>$d['leadId'],'title'=>$versions[0]['title']??$d['title'],'kind'=>$d['kind'],'publishedVersion'=>$d['publishedVersion'],'versions'=>$versions];};
  if($path==='/api/documents'&&$method==='GET'){$docs=[];foreach(many("SELECT data FROM content WHERE id LIKE 'document:%'") as $row){$d=json_decode($row['data'],true);if($canRead($d)&&($adminView||$d['publishedVersion']))$docs[]=$present($d);}usort($docs,fn($a,$b)=>strcmp(end($b['versions'])['created'],end($a['versions'])['created']));reply(['documents'=>$docs]);}
  $validate=function()use($body){if(!is_string($body['title']??null)||!trim($body['title'])||mb_strlen($body['title'])>200||!is_string($body['text']??null)||!trim($body['text'])||mb_strlen($body['text'])>8000)bad('Заполните название и текст документа (до 8000 символов)');};
  if($path==='/api/documents'&&$method==='POST'){admin();$validate();if(!in_array($body['kind']??'',['Коммерческое предложение','Смета','Техническое задание','Договор','Счёт','Акт','Передача прав'],true))bad('Выберите тип документа');$lead=one('SELECT id FROM leads WHERE id=?',[txt($body['leadId']??'',100)]);if(!$lead)bad('Проект не найден',404);$id=uid();$created=stamp();$d=['id'=>$id,'number'=>'OT-'.substr($created,0,4).'-'.strtoupper($id),'leadId'=>$lead['id'],'title'=>trim($body['title']),'kind'=>$body['kind'],'publishedVersion'=>null,'versions'=>[['version'=>1,'title'=>trim($body['title']),'text'=>trim($body['text']),'created'=>$created,'author'=>$user['id']]]];query('INSERT INTO content(id,data) VALUES (?,?)',['document:'.$id,json_encode($d,JSON_UNESCAPED_UNICODE)]);reply(['document'=>$d],201);}
  if($path!=='/api/documents'){$id=basename($path);$row=one('SELECT data FROM content WHERE id=?',['document:'.$id]);if(!$row)bad('Документ не найден',404);$d=json_decode($row['data'],true);if(!$canRead($d)||(!$adminView&&!$d['publishedVersion']))bad('Документ не найден',404);if($method==='GET')reply(['document'=>$present($d)]);if($method==='PUT'){admin();$latest=end($d['versions']);if(($body['expectedVersion']??null)!==$latest['version']||!array_key_exists('expectedPublishedVersion',$body)||$body['expectedPublishedVersion']!==$d['publishedVersion'])bad('Документ изменился. Обновите его перед сохранением',409);$action=$body['action']??'';if($action==='revise'){$validate();if(count($d['versions'])>=50)bad('Достигнут лимит 50 версий');$d['title']=trim($body['title']);$d['versions'][]=['version'=>$latest['version']+1,'title'=>$d['title'],'text'=>trim($body['text']),'created'=>stamp(),'author'=>$user['id']];}elseif($action==='publish'){if(($body['reviewed']??false)!==true)bad('Подтвердите проверку документа');$d['publishedVersion']=$latest['version'];}elseif($action==='withdraw')$d['publishedVersion']=null;else bad('Неизвестное действие');$updated=query('UPDATE content SET data=? WHERE id=? AND data=?',[json_encode($d,JSON_UNESCAPED_UNICODE),'document:'.$id,$row['data']]);if(!$updated->rowCount())bad('Документ изменился. Обновите страницу',409);reply(['document'=>$d]);}}
  reply(['error'=>'Метод не поддерживается'],405);
 }

 if(preg_match('~^/api/leads/([\w-]+)/attachments$~',$path,$match)||preg_match('~^/api/attachments/([\w-]+)$~',$path,$fileMatch)){
  signedin();$leadRoute=str_starts_with($path,'/api/leads/');$id=$leadRoute?$match[1]:$fileMatch[1];$row=null;$attachment=null;
  if(!$leadRoute){$row=one('SELECT data FROM content WHERE id=?',['attachment:'.$id]);if(!$row)bad('Файл не найден',404);$attachment=json_decode($row['data'],true);}
  $lead=one('SELECT id,user_id FROM leads WHERE id=?',[$leadRoute?$id:$attachment['leadId']]);$isStaff=$user['role']==='admin'||($lead&&$user['role']==='manager'&&one('SELECT 1 FROM os5_lead_workflow WHERE lead_id=? AND responsible_id=?',[$lead['id'],$user['id']]));
  if(!$lead||(!$isStaff&&(!empty($attachment['internal'])||$lead['user_id']!==$user['id'])))bad('Проект или файл не найден',404);
  $meta=function($a)use($user){unset($a['base64']);$a['canArchive']=$user['role']==='admin'||$a['uploadedBy']===$user['id'];return $a;};
  if($leadRoute&&$method==='GET')reply(['attachments'=>array_map(fn($r)=>$meta(json_decode($r['data'],true)),many("SELECT data FROM content WHERE id LIKE 'attachment:%' AND json_extract(data,'$.leadId')=? AND (CAST(? AS INTEGER)=1 OR COALESCE(json_extract(data,'$.internal'),0)=0)",[$lead['id'],(int)$isStaff]))]);
  if($leadRoute&&$method==='POST'){rate('attachments',25);$filename=$body['filename']??null;$base64=$body['base64']??null;
   if(!is_string($filename)||mb_strlen($filename)>120||!trim($filename)||preg_match('~[\x00-\x1f\x7f/\\\\]~',$filename))bad('Укажите корректное имя файла');
   $internal=$isStaff&&($body['internal']??false)===true;$limit=$internal?2097152:524288;
   if(!is_string($base64)||strlen($base64)>4*ceil($limit/3)||strlen($base64)%4)bad('Некорректные данные файла');$bytes=base64_decode($base64,true);if($bytes===false||base64_encode($bytes)!==$base64)bad('Некорректные данные файла');$size=strlen($bytes);if(!$size||$size>$limit)bad('Проверьте размер файла');
   $ext=strtolower(pathinfo($filename,PATHINFO_EXTENSION));$valid=false;
   if($ext==='pdf')$valid=str_starts_with($bytes,'%PDF-');
   if($ext==='png')$valid=substr($bytes,0,8)===hex2bin('89504e470d0a1a0a');
   if(in_array($ext,['jpg','jpeg'],true))$valid=substr($bytes,0,3)===hex2bin('ffd8ff');
   if($ext==='webp')$valid=substr($bytes,0,4)==='RIFF'&&substr($bytes,8,4)==='WEBP';
   if($ext==='txt')$valid=mb_check_encoding($bytes,'UTF-8')&&!preg_match('~[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]~',$bytes);
   if($internal&&$ext==='docx'){
      if(!class_exists('ZipArchive'))bad('Для DOCX требуется ZIP на сервере',503);
      $tmp=tmpfile();fwrite($tmp,$bytes);fflush($tmp);$zip=new ZipArchive();
      if($zip->open(stream_get_meta_data($tmp)['uri'])===true){
        $valid=$zip->numFiles<=300&&$zip->locateName('word/document.xml')!==false&&$zip->locateName('[Content_Types].xml')!==false;
        $expanded=0;
        for($i=0;$valid&&$i<$zip->numFiles;$i++){
          $entry=$zip->statIndex($i);$expanded+=$entry['size'];
          if($expanded>12000000||str_contains($entry['name'],'..')||stripos($entry['name'],'vbaProject')!==false)$valid=false;
        }
        $zip->close();
      }
      fclose($tmp);
   }
   if(!$valid)bad('Допустимы PDF, PNG, JPG, WebP и TXT в UTF-8 с соответствующим содержимым');
   $item=['id'=>uid(),'leadId'=>$lead['id'],'internal'=>$internal,'filename'=>trim($filename),'size'=>$size,'uploadedBy'=>$user['id'],'created'=>stamp(),'archived'=>false,'base64'=>$base64];
   $inserted=query("INSERT INTO content(id,data) SELECT ?,? WHERE (SELECT COUNT(*) FROM content WHERE id LIKE 'attachment:%' AND json_extract(data,'$.leadId')=?)<10 AND (SELECT COUNT(*) FROM content WHERE id LIKE 'attachment:%' AND json_extract(data,'$.uploadedBy')=?)<100",['attachment:'.$item['id'],json_encode($item,JSON_UNESCAPED_UNICODE),$lead['id'],$user['id']]);if(!$inserted->rowCount())bad('Лимит: 10 файлов на проект и 100 загрузок на пользователя, включая архив',409);reply(['attachment'=>$meta($item)],201);
  }
  if(!$leadRoute&&$method==='GET'){if($attachment['archived'])bad('Файл в архиве. Сначала восстановите его',404);header('Content-Type: application/octet-stream');header("Content-Disposition: attachment; filename=download.bin; filename*=UTF-8''".rawurlencode($attachment['filename']));header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');header('Cross-Origin-Resource-Policy: same-origin');header('Content-Security-Policy: sandbox');echo base64_decode($attachment['base64']);exit;}
  if(!$leadRoute&&$method==='PUT'){if($user['role']!=='admin'&&$attachment['uploadedBy']!==$user['id'])bad('Менять архив может автор файла или команда',403);if(!is_bool($body['archived']??null))bad('Проверьте статус файла');$attachment['archived']=$body['archived'];$updated=query('UPDATE content SET data=? WHERE id=? AND data=?',[json_encode($attachment,JSON_UNESCAPED_UNICODE),'attachment:'.$id,$row['data']]);if(!$updated->rowCount())bad('Файл изменился. Обновите список',409);reply(['attachment'=>$meta($attachment)]);}
  reply(['error'=>'Метод не поддерживается'],405);
 }
 if($path==='/api/admin/seo'){admin();if($method==='GET')reply(['pages'=>array_map(fn($r)=>json_decode($r['data'],true),many("SELECT data FROM content WHERE id LIKE 'seo:%'"))]);if($method==='PUT'){if(!is_string($body['path']??null)||strlen($body['path'])>120||!preg_match('~^/(?:home|services?(?:/[a-z0-9-]+)?|portfolio(?:/[a-z0-9-]+)?|about|contacts|faq)?$~D',$body['path'])||!is_string($body['title']??null)||mb_strlen($body['title'])>160||!is_string($body['description']??null)||mb_strlen($body['description'])>320)bad('Проверьте адрес, заголовок и описание');$item=['path'=>$body['path'],'title'=>trim($body['title']),'description'=>trim($body['description'])];query('INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',['seo:'.$item['path'],json_encode($item,JSON_UNESCAPED_UNICODE)]);reply(['ok'=>true]);}}
 if($path==='/api/me')reply(['user'=>$user]);
 if($path==='/api/health')reply(['ok'=>true,'storage'=>'sqlite','release'=>basename($release)]);
 if($path==='/api/admin/claim'&&$method==='POST'){signedin();rate('admin',5);if(!is_string($body['key']??null)||!hash_equals($config['admin_key'],$body['key']))bad('Неверный ключ настройки',403);$db->beginTransaction();if(one("SELECT id FROM users WHERE role='admin' LIMIT 1"))bad('Администратор уже назначен',409);query("UPDATE users SET role='admin' WHERE id=?",[$user['id']]);$db->commit();reply(['ok'=>true]);}
 if(in_array($path,['/api/content','/api/admin/content'],true)&&$method==='GET'){if($path==='/api/admin/content')admin();$c=one('SELECT data FROM content WHERE id=?',['public']);$data=$c?json_decode($c['data'],true):['projects'=>[],'prices'=>(object)[],'contacts'=>(object)[]];if($path==='/api/content')$data['projects']=array_values(array_filter($data['projects']??[],fn($p)=>($p['confirmed']??false)===true));reply($data);}
 if($path==='/api/content'&&$method==='PUT'){admin();if(!isset($body['contacts'])||!is_array($body['contacts']))bad('Проверьте контакты');foreach($body['contacts'] as $v)if(!is_string($v)||mb_strlen($v)>1000)bad('Контакты должны быть текстом не длиннее 1000 символов');if(isset($body['prices'])){if(!is_array($body['prices']))bad('Укажите корректную сумму в рублях');foreach($body['prices'] as $key=>$value)if(preg_match('~^(?:OV-[0-9]{3}|P26-[0-9]{1,3})$~D',(string)$key)&&(!is_string($value)||($value!==''&&(!preg_match('~^[0-9]{1,8}(?:\.[0-9]{1,2})?$~D',$value)||(float)$value<=0))))bad('Укажите корректную сумму в рублях');}if(!is_array($body['projects']??null)||count($body['projects'])>30)bad('Некорректные проекты');$projectKeys=[];foreach($body['projects'] as $p){foreach(['title'=>200,'category'=>100,'description'=>1500] as $key=>$max)if(!is_string($p[$key]??null)||!trim($p[$key])||mb_strlen($p[$key])>$max)bad('Заполните название, категорию и описание проекта');foreach(['task','result','technologies'] as $key)if(isset($p[$key])&&(!is_string($p[$key])||mb_strlen($p[$key])>1500))bad('Текст проекта слишком длинный');if(isset($p['confirmed'])&&!is_bool($p['confirmed']))bad('Проверьте согласование публикации');$slug=$p['slug']??'';if($slug&&(!is_string($slug)||strlen($slug)>60||!preg_match('~^[a-z0-9]+(-[a-z0-9]+)*$~D',$slug)||str_starts_with($slug,'concept-')||in_array($slug,['aura-studio','flow-crm','pulse-bot'],true)))bad('Укажите уникальный адрес страницы проекта');if(!$slug&&in_array($p['title'],['AURA Studio','Flow CRM','Pulse Bot'],true))bad('Название совпадает с концепцией: задайте другой адрес страницы');$projectKey=$slug?:$p['title'];if(in_array($projectKey,$projectKeys,true))bad('Адреса или названия проектов не должны повторяться');$projectKeys[]=$projectKey;}foreach($body['projects'] as $p)foreach(['url','image'] as $key)if(!empty($p[$key])&&(!is_string($p[$key])||!str_starts_with($p[$key],'https://')))bad('Ссылки должны начинаться с https://');query('INSERT INTO content(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',['public',json_encode($body,JSON_UNESCAPED_UNICODE)]);reply(['ok'=>true]);}
 if($method==='POST'&&in_array($path,['/api/register','/api/register/confirm','/api/register/resend'],true))register_with_email($path,$body);
 if($path==='/api/login'&&$method==='POST'){rate('auth',15);$u=one('SELECT * FROM users WHERE email=?',[strtolower(txt($body['email']??'',200))]);$pass=is_string($body['password']??null)?$body['password']:'';$hashed=hash_pbkdf2('sha256',$pass,$u['salt']??'invalid',100000,64);if(!$u||!hash_equals($u['password'],$hashed))bad('Неверная почта или пароль',401);$token=bin2hex(random_bytes(48));$persistent=($body['remember']??true)!==false;query('INSERT INTO sessions(token,user_id,expires) VALUES (?,?,?)',[hash('sha256',$token),$u['id'],nowms()+($persistent?604800000:43200000)]);setcookie('ot_session',$token,['expires'=>$persistent?time()+604800:0,'path'=>'/','secure'=>str_starts_with($config['origin'],'https:'),'httponly'=>true,'samesite'=>'Lax']);reply(['ok'=>true]);}
 if($path==='/api/logout'&&$method==='POST'){if($cookie)query('DELETE FROM sessions WHERE token=?',[hash('sha256',$cookie)]);setcookie('ot_session','',['expires'=>1,'path'=>'/','secure'=>str_starts_with($config['origin'],'https:'),'httponly'=>true,'samesite'=>'Lax']);reply(['ok'=>true]);}
 if($path==='/api/leads'&&$method==='POST'){
  rate('leads',10);$name=txt($body['name']??'',80);$contact=txt($body['contact']??'',200);$service=txt($body['service']??'',100);$description=txt($body['description']??'',5000);
  if(!$name||!$contact||!$service||mb_strlen($description)<10||empty($body['consent']))bad('Заполните поля, опишите задачу (от 10 символов) и подтвердите согласие');
  $id=uid();$os=function_exists('os5_enabled')&&os5_enabled();
  $save=function()use($name,$contact,$service,$description,$id,$user,$body,$os){
   if(($body['promo']??'')!==''){
    $promo=$body['promo'];
    if(!$os||!is_string($promo)||!preg_match('/^[a-z0-9][a-z0-9-]{2,39}$/D',$promo)||!one('SELECT id FROM os5_partners WHERE active=1 AND code=? AND COALESCE(NULLIF((SELECT json_extract(data,\'$.until\') FROM content WHERE id=\'partner-rules:\'||os5_partners.id),\'\'),\'9999-12-31\')>=date(\'now\',\'+3 hours\') AND COALESCE(NULLIF((SELECT json_extract(data,\'$.service\') FROM content WHERE id=\'partner-rules:\'||os5_partners.id),\'\'),?)=?',[$promo,$service,$service]))
     bad('Промокод не найден или отключён. Проверьте его или оставьте поле пустым.');
    $body['referral']=$promo;
   }
   query('INSERT INTO leads(id,user_id,name,contact,service,description,created) VALUES (?,?,?,?,?,?,?)',[$id,$user['id']??null,$name,$contact,$service,$description,stamp()]);
   record_consent($id,'inquiry');
   if($os&&is_string($body['referral']??null)&&preg_match('/^[a-z0-9][a-z0-9-]{2,39}$/D',$body['referral']))
    query('INSERT INTO os5_referrals(request_id,partner_id,created) SELECT ?,id,? FROM os5_partners WHERE active=1 AND code=? AND COALESCE(NULLIF((SELECT json_extract(data,\'$.until\') FROM content WHERE id=\'partner-rules:\'||os5_partners.id),\'\'),\'9999-12-31\')>=date(\'now\',\'+3 hours\') AND COALESCE(NULLIF((SELECT json_extract(data,\'$.service\') FROM content WHERE id=\'partner-rules:\'||os5_partners.id),\'\'),?)=?',[$id,stamp(),$body['referral'],$service,$service]);
  };
  if($os)os5_atomic($save);else $save();
  $reference=lead_reference($id);
  notify_new_lead($reference,$name,$contact,$service,$description);
  reply(['id'=>$id,'reference'=>$reference]);
 }
 if($path==='/api/leads'&&$method==='GET'){signedin();reply(['leads'=>$user['role']==='admin'?many('SELECT * FROM leads ORDER BY created DESC'):many('SELECT * FROM leads WHERE user_id=? ORDER BY created DESC',[$user['id']])]);}
 if(preg_match('~^/api/leads/([\w-]+)(/messages)?$~',$path,$m)){signedin();$lead=one('SELECT * FROM leads WHERE id=?',[$m[1]]);if(!$lead||($user['role']!=='admin'&&$lead['user_id']!==$user['id']))bad('Проект не найден',404);
  if(isset($m[2])){if($method==='GET')reply(['messages'=>many('SELECT m.id,m.text,m.created,u.name,u.role FROM messages m JOIN users u ON u.id=m.user_id WHERE m.lead_id=? ORDER BY m.created',[$lead['id']])]);if($method==='POST'){$value=txt($body['text']??'',3000);if(!$value)bad('Сообщение пустое');query('INSERT INTO messages(id,lead_id,user_id,text,created) VALUES (?,?,?,?,?)',[uid(),$lead['id'],$user['id'],$value,stamp()]);reply(['ok'=>true]);}}
  if($method==='PATCH'){admin();$statuses=['Заявка получена','Обсуждение','Подготовка предложения','Согласование договора','В работе','На проверке','Завершён','На сопровождении'];if(!in_array($body['status']??'',$statuses,true)||!is_int($body['price']??null)||$body['price']<0)bad('Проверьте статус и стоимость');query('UPDATE leads SET status=?,price=?,due=? WHERE id=?',[$body['status'],$body['price'],txt($body['due']??'',40),$lead['id']]);reply(['ok'=>true]);}
 }
 if($path==='/api/estimates'){admin();if($method==='GET')reply(['estimates'=>many('SELECT * FROM estimates ORDER BY created DESC')]);if($method==='POST'){if(!txt($body['title']??'',200)||!is_int($body['total']??null)||$body['total']<0)bad('Проверьте расчёт');query('INSERT INTO estimates(id,user_id,title,data,total,created) VALUES (?,?,?,?,?,?)',[uid(),$user['id'],txt($body['title'],200),json_encode($body['data']),$body['total'],stamp()]);reply(['ok'=>true]);}}
 if($path==='/api/profile'&&$method==='PUT'){signedin();$name=txt($body['name']??'',80);if(!$name)bad('Введите имя');query('UPDATE users SET name=? WHERE id=?',[$name,$user['id']]);reply(['ok'=>true]);}
 reply(['error'=>'Не найдено'],404);
}catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();$code=$e->getCode();$known=is_int($code)&&$code>=400&&$code<=499;if(!$known)error_log('OVERTAKE API: '.$e->getMessage());reply(['error'=>$known?$e->getMessage():'Не удалось выполнить запрос. Попробуйте позже'],$known?$code:500);}
