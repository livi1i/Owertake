import {letter} from './letter.mjs';
import {ImapFlow} from 'imapflow';
import nodemailer from 'nodemailer';
import {simpleParser} from 'mailparser';

const boxes={
  agency:['enowave@mail.ru','mail.ru','ENOWAVE_MAIL_AGENCY'],
  site:['site@enowave.ru','timeweb.ru','ENOWAVE_MAIL_SITE'],
  info:['info@enowave.ru','timeweb.ru','ENOWAVE_MAIL_INFO']
};
export async function mailbox({method,id,action,body,fail,registration},env=process.env) {
  if(!id&&method==='GET')return {boxes:Object.fromEntries(Object.entries(boxes).map(([key,[,,name]])=>[key,{configured:Boolean(env[name]),imap:true,smtp:true}]))};
  if(!Object.hasOwn(boxes,id))return fail('Выберите почтовый ящик',400);
  const [user,host,key]=boxes[id],pass=env[key];
  if(!pass)return fail('Подключение не настроено. Укажите '+key+' на сервере.',503);
  const auth={user,pass};
  if(method==='POST'&&action==='send'){
    const to=String(body.to||'').trim(),subject=String(body.subject||'').trim(),text=String(body.message||'').trim();
    if(!/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(to)||!subject||subject.length>170||/[\r\n]/.test(subject)||!text||text.length>(registration?6000:4000))return fail('Проверьте адрес, тему и текст',400);
    const transport=nodemailer.createTransport({host:'smtp.'+host,port:465,secure:true,auth,connectionTimeout:10000,socketTimeout:20000});
    try{
      const result=await transport.sendMail({from:{name:'ENOWAVE',address:user},to,subject,text,html:letter(registration||{subject,message:text}),replyTo:registration?'info@enowave.ru':undefined});
      return {accepted:result.accepted.length===1};
    }catch{return fail('SMTP не подтвердил отправку. Проверьте почту перед повтором.',502)}
    finally{transport.close()}
  }
  if(method!=='GET'||(action&&!/^[1-9]\d{0,9}$/.test(action)))return fail('Недопустимая операция',400);
  const imap=new ImapFlow({host:'imap.'+host,port:993,secure:true,auth,logger:false,connectionTimeout:10000,socketTimeout:20000});
  imap.on('error',()=>{});
  try{
    await imap.connect();
    const folder=await imap.mailboxOpen('INBOX',{readOnly:true});
    if(action){
      const meta=await imap.fetchOne(action,{size:true},{uid:true});
      if(!meta||!meta.size||meta.size>3000000)return {text:'Письмо недоступно или больше 3 МБ. Откройте его в веб-почте.'};
      const item=await imap.fetchOne(action,{source:true},{uid:true});
      const parsed=await simpleParser(item.source,{skipImageLinks:true,skipTextToHtml:true,maxHtmlLengthToParse:500000});
      return {text:(parsed.text||'Нет текстового содержимого').slice(0,30000)};
    }
    const items=[];
    if(folder.exists)for await(const item of imap.fetch(Math.max(1,folder.exists-24)+':*',{uid:true,envelope:true})){
      const e=item.envelope;
      items.push({id:item.uid,from:e.from?.[0]?.address||'',subject:e.subject||'Без темы',date:e.date?.toISOString()?.slice(0,10)||''});
    }
    return {items:items.reverse()};
  }catch{return fail('Не удалось прочитать ящик. Проверьте IMAP и пароль приложения.',502)}
  finally{imap.close()}
}

async function serviceMail(to,subject,message,registration){
  const result=await mailbox({method:'POST',id:'site',action:'send',body:{to,subject,message},registration,fail:()=>{throw Error('Mail delivery failed')}});
  if(!result.accepted)throw Error('Mail rejected');
}
export const registrationMail=process.env.ENOWAVE_MAIL_SITE?{
  SEND_REGISTRATION_CODE:({to,code})=>serviceMail(to,'Подтвердите почту — ENOWAVE','Ваш код '+code+' действует 10 минут. Никому его не сообщайте.',{code}),
  SEND_WELCOME:({to,name})=>serviceMail(to,'Добро пожаловать в ENOWAVE!',name+', спасибо за регистрацию! Ваш бонус — бесплатная консультация. Ответьте на письмо или напишите на info@enowave.ru. +7 (951) 750-67-00 · https://enowave.ru/cabinet',{name}),
  SEND_LEAD:({reference,name,contact,service,description})=>{
    const subject='Новая заявка ENOWAVE '+reference,message=[name,contact,service,description].join('\n\n');
    return serviceMail('info@enowave.ru',subject,message,{subject,message});
  }
}:{};
