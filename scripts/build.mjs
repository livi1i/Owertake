import {pricebookTerms,onsitePriceTerms} from '../src/lib/pricebook-data.ts';
import {pricebook,websitePriceSummary} from "../src/lib/public-prices.ts";
import {defaultAgencyServices} from "../src/lib/services.ts";
import {portfolioConcepts} from "../src/lib/portfolio.ts";
import {defaultFaq} from "../src/lib/faq.ts";
import {serviceSearchContent} from "../src/lib/service-search-content.ts";
import {newPortfolioCases} from "../src/lib/new-portfolio-cases.ts";
const seoDefaults={websitePriceSummary,priceGroups:pricebook(),pricebookTerms,onsitePriceTerms,services:defaultAgencyServices,projects:[...portfolioConcepts,...newPortfolioCases],faq:defaultFaq,servicePages:serviceSearchContent};
import { build } from "vite";
import { readFile, writeFile, mkdir, readdir, cp } from "node:fs/promises";
await build({
  define: {"import.meta.env.VITE_PUBLIC_ONLY": JSON.stringify(process.env.VITE_PUBLIC_ONLY ?? "0")},
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    rollupOptions: {
      input: ["index.html","src/os5/workspace.html"],
      onwarn(warn, handler) {
        if (
          warn.code === "MODULE_LEVEL_DIRECTIVE" ||
          warn.code === "SOURCEMAP_ERROR"
        )
          return;
        handler(warn);
      },
    },
  },
});
await writeFile("dist/client/assets/seo-data.js",JSON.stringify(seoDefaults));
const workspaceHtml=await readFile('dist/client/src/os5/workspace.html','utf8');
await writeFile('dist/client/assets/os5-workspace-shell.js',JSON.stringify(workspaceHtml));
const assets = {};
async function collect(dir, base = "") {
  for (const f of await readdir(dir, { withFileTypes: true })) {
    if (f.isDirectory()) await collect(dir + "/" + f.name, base + "/" + f.name);
    else
      assets[base + "/" + f.name] = await readFile(dir + "/" + f.name, "utf8");
  }
}
await collect("dist/client");
await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
const api = (await readFile("server/api.mjs", "utf8")).replace(/^import \{(?:os5|receiveDocumentShare|registerWithEmail)[^\n]+\n/gm,"");
const os5 = (await readFile("server/os5.mjs", "utf8")).replace(/^import \{documentFlow\}[^\n]+\n/,"");
const registration = await readFile("server/registration.mjs", "utf8");
const docflow = await readFile("server/document-flow.mjs", "utf8");
const os5Prices=pricebook().flatMap(group=>group.offers.map(o=>({...o,groupId:group.id,groupName:group.name}))).map(({amount,...item})=>({...item,minor:Math.round(amount*100)}));
const seo = await readFile("server/seo.mjs", "utf8");
const wrapper = `
const assets=${JSON.stringify(assets)};
import {newPortfolioCases} from "../src/lib/new-portfolio-cases.ts";
const seoDefaults=${JSON.stringify(seoDefaults)};
const os5ShellPath=/^\\/cabinet(?:\\/[a-z-]+)?$/;
const os5Csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
export default {async fetch(req,env){const url=new URL(req.url),path=url.pathname;if(path.startsWith('/api/'))return api(req,{...env,OS5_PRICES:env.OS5_ENABLED==="1"?${JSON.stringify(os5Prices)}:undefined});if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405});if(env.OS5_ENABLED==='1'&&os5ShellPath.test(path))return new Response(req.method==='HEAD'?null:JSON.parse(assets['/assets/os5-workspace-shell.js']),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Content-Security-Policy':os5Csp,'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});let body,status=200,mime='text/html; charset=utf-8';const origin=['localhost','127.0.0.1','[::1]'].includes(url.hostname)?url.origin:seoPublicOrigin;if(path.startsWith('/assets/')){if(!assets[path])return new Response('Not found',{status:404});body=assets[path];mime=path.endsWith('.webmanifest')?'application/manifest+json':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':'application/javascript';}else{const data=await seoContent(env.DB,seoDefaults);if(path==='/robots.txt'){body=seoRobots(origin);mime='text/plain; charset=utf-8';}else if(path==='/sitemap.xml'){body=seoSitemap(data,origin);mime='application/xml; charset=utf-8';}else{const page=seoResolve(path,data,url.search);if(page.redirect)return new Response(null,{status:page.status,headers:{Location:page.redirect}});status=page.status;body=seoHtml(assets['/index.html'],path,page,origin);}}return new Response(req.method==='HEAD'?null:body,{status,headers:{'Content-Type':mime,'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY','Cache-Control':path.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache',...(origin===seoPublicOrigin?{}:{'X-Robots-Tag':'noindex, nofollow'})}})}};`;
await writeFile("dist/server/index.js", api + "\n" + os5 + "\n" + docflow + "\n" + seo + "\n" + registration + wrapper);
await cp(".openai/hosting.json", "dist/.openai/hosting.json");
await cp("drizzle", "dist/drizzle", { recursive: true });
console.log("Worker build ready");
