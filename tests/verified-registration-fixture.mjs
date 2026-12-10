import {api as liveApi} from '../server/api.mjs';

export async function api(request, env){
  if(new URL(request.url).pathname!=='/api/register')return liveApi(request,env);
  let code;
  const response=await liveApi(request,{...env,SEND_REGISTRATION_CODE:async mail=>{code=mail.code;}});
  if(!response.ok)return response;
  const {email,challenge}=await response.json();
  return liveApi(new Request(new URL('/api/register/confirm',request.url),{
    method:'POST',headers:request.headers,body:JSON.stringify({email,challenge,code}),
  }),env);
}
