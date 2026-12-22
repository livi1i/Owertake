import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {examples} from '../src/os5/mail-examples.js';
import {letter} from '../server/letter.mjs';
const out='.local/ENOWAVE-mail';
mkdirSync(out,{recursive:true});
const php=readFileSync('server/timeweb-api.php','utf8');
const src=php.slice(php.indexOf('function notify_new_lead'),php.indexOf('function nowms'))+php.slice(php.indexOf('function office_html'),php.indexOf('function register_with_email'));
if(/\bmail\s*\(/.test(src))throw Error('Unexpected mail transport');
writeFileSync('.local/letters-preview.php',`<?php
function send_enowave_email($recipient,$subject,$text,$html,$reply=null){global $items;$items[]=$html;return true;}
${src}
send_registration_email('example@example.test','4826');
send_welcome_email('example@example.test','Алексей');
notify_new_lead('EW-DEMO-0001','Алексей','example@example.test','Сайт для бизнеса','Хотим обсудить запуск каталога с формой заказа.');
echo json_encode($items,JSON_THROW_ON_ERROR);`);
const originals=JSON.parse(execFileSync(process.env.PHP_BIN||'.local/php-workflow-qa/php.exe',['-n','-d','disable_functions=mail','.local/letters-preview.php']));
const entries=[...['Подтверждение почты','Приветствие и консультация','Заявка в агентство'].map((title,i)=>[title,originals[i]]),
 ...Object.entries(examples).map(([title,[subject,message]])=>[title,letter({subject,message})]),
 ['Письмо из CRM',letter({subject:'Обсудим задачу',message:'Алексей, здравствуйте!\n\nСпасибо за материалы. В какой день вам удобно обсудить детали проекта?'})],
 ['Код регистрации · Node',letter({code:'4826'})]];
const logo='data:image/png;base64,'+readFileSync('public/assets/enowave-glass-mark.png').toString('base64');
const links=entries.map(([title,html],i)=>{
 if(!html||html.includes('{{'))throw Error(title);
 const file=String(i+1).padStart(2,'0')+'.html';
 writeFileSync(out+'/'+file,'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+html.replaceAll('https://enowave.ru/assets/enowave-glass-mark.png',logo));
 return '<a href="'+file+'" target="preview">'+String(i+1).padStart(2,'0')+'　'+title+'</a>';
});
writeFileSync(out+'/index.html',`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Письма ENOWAVE</title><style>body{margin:0;display:grid;grid-template-columns:310px auto;font:15px Arial;background:#edf5fa}nav{background:#032641;color:white;padding:24px 14px}h2,p{padding:0 12px}a{display:block;padding:12px;border-radius:12px;color:white;text-decoration:none}a:hover,a:focus{background:#a6fbe3;color:#032641}iframe{width:100%;height:100vh;border:none}p{color:#a4cddc;line-height:1.5}@media(max-width:700px){body{display:block}nav{max-height:25vh;overflow:auto}iframe{height:74vh}}</style><nav><h2>ENOWAVE · Письма</h2>${links.join('')}<p>Данные для примера. Письма не отправляются.</p></nav><iframe title="Письмо" name="preview" src="02.html"></iframe></html>`);
