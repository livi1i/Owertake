import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(new URL('../.local/crmqa/package.json',import.meta.url))('playwright');
const {origin,roles}=JSON.parse(readFileSync(0,'utf8'));
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const [role,cookie] of Object.entries(roles)){
    const ctx=await browser.newContext({baseURL:origin});
    const [name,value]=cookie.split('=');
    await ctx.addCookies([{name,value,url:origin}]);
    const p=await ctx.newPage(),errors=[];
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])});
    await p.goto('/cabinet');
    const nav=p.locator('.sidebar [data-action="go"]');
    await nav.first().waitFor({state:'attached'});
    const pages=await nav.evaluateAll(ns=>[...new Set(ns.map(n=>n.dataset.value))]);
    for(const key of pages){
      await p.setViewportSize({width:1440,height:900});
      await p.locator('.sidebar [data-action=go][data-value="'+key+'"]').first().evaluate(n=>n.click());
      await p.waitForFunction(k=>new URL(location.href).searchParams.get('view')===k&&!document.querySelector('#app[aria-busy=true]'),key);
      if(key==='partners'&&role==='owner'){
        const edit=p.locator('[data-action^="edit:partner:"]').first();
        await edit.click();
        const f=p.locator('form[data-form=editpartner]');
        await f.locator('[name=benefit]').fill('Тестовая консультация');
        await f.locator('[name=service]').fill('Лендинг');
        await f.locator('[name=until]').fill('2030-12-31');
        const save=p.waitForResponse(r=>r.url().includes('/api/os5/partners/')&&r.request().method()==='PUT');
        await f.evaluate(n=>n.requestSubmit());
        assert.equal((await save).status(),200);
        await f.waitFor({state:'detached'});
        await p.reload();
        await edit.click();
        assert.equal(await f.locator('[name=benefit]').inputValue(),'Тестовая консультация');
        assert.equal(await f.locator('[name=until]').inputValue(),'2030-12-31');
        await p.keyboard.press('Escape');
      }
      if(key==='payments'&&role==='owner'){
        await p.locator('[data-action="add:payment"]').first().click();
        await p.locator('[data-form=payment] input[name=amount]').waitFor();
        await p.keyboard.press('Escape');
      }
      for(const width of [360,390,768,1024,1440,1920]){
        await p.setViewportSize({width,height:850});
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),role+' '+key+' '+width);
      }
    }
    assert.deepEqual(errors,[]);
    console.log(role,pages.length,'screens passed');
    await ctx.close();
  }
}finally{await browser.close()}
