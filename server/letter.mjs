import {readFileSync} from 'node:fs';
export const shell=readFileSync(new URL('./email-shell.html',import.meta.url),'utf8');
export const welcome=readFileSync(new URL('./email-welcome.html',import.meta.url),'utf8');
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function letter({name,subject,message,code}){
  const title=code?'Подтвердите почту':name?'Добро пожаловать в ENOWAVE!':subject;
  const content=code?'<p>Введите код на странице регистрации. Он действует 10 минут.</p><b style="font-size:36px;letter-spacing:10px">'+safe(code)+'</b><p>Никому не сообщайте код. Если вы не регистрировались, проигнорируйте это письмо.</p>':name?welcome.replace('{{name}}',()=>safe(name)):safe(message).replaceAll('\n','<br>');
  const fields={content,title:safe(title),preview:name?'Спасибо за регистрацию. Ваш бонус — бесплатная консультация.':safe(title),label:code?'РЕГИСТРАЦИЯ':name?'ЛИЧНЫЙ КАБИНЕТ':'ПИСЬМО АГЕНТСТВА',url:'https://enowave.ru/'+(code?'register#copy-'+code:'cabinet'),cta:code?'Перейти к копированию кода':'Открыть личный кабинет'};
  return shell.replace(/{{(\w+)}}/g,(_,key)=>fields[key]);
}
