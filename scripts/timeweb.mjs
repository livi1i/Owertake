import {pricebook} from "../src/lib/public-prices.ts";
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const publicOnly=process.env.VITE_PUBLIC_ONLY==="1";
const mode=process.argv[2]||'release';
if(!['release','deploy'].includes(mode))throw Error('Initial-install package retired. Use npm run release:timeweb for application-only updates.');
await mkdir('.local',{recursive:true});
const os5Prices=pricebook().flatMap(group=>group.offers.map(o=>({...o,groupId:group.id,groupName:group.name}))).map(({amount,...item})=>({...item,minor:Math.round(amount*100)}));
const os5PricePhp="const OS5_PRICEBOOK='"+Buffer.from(JSON.stringify(os5Prices)).toString('base64')+"';\n";
const directSchema=await readFile('drizzle/0011_direct_projects.sql','utf8');
// Legacy hosts can have OS5 enabled without the document tables. Preserve their project gate until migration 0011.
const legacySchema=(await Promise.all(['0002_os5_lead_workflow.sql','0003_os5_maintenance.sql','0004_os5_documents.sql','0005_os5_collaboration.sql','0006_os5_project_board.sql','0007_os5_deal_access.sql','0008_os5_document_archive.sql'].map(async file=>(await readFile('drizzle/'+file,'utf8')).split('DROP TRIGGER IF EXISTS os5_project_gate;')[0]))).join('\n');
const officeSchema=legacySchema+'\n'+(await Promise.all(['0009_os5_inbox.sql','0010_os5_team.sql','0012_renewals.sql','0013_framework_orders.sql'].map(file=>readFile('drizzle/'+file,'utf8')))).join('\n');
const os5Php=(await readFile('server/timeweb-os5.php','utf8')).replace(/^<\?php\s*/, '');
const seoPhp=(await readFile('server/timeweb-seo.php','utf8')).replace(/^<\?php\s*/, '');const apiPhp=(await readFile('server/timeweb-api.php','utf8')).replace('declare(strict_types=1);','declare(strict_types=1);\n'+(publicOnly?'const ENOWAVE_PUBLIC_ONLY=true;\n':'')+os5PricePhp+os5Php+'\n'+seoPhp);
const files={'client/index.html':(await readFile('dist/client/index.html')).toString('base64'),'api.php':Buffer.from(apiPhp.replace('/*office-schema*/',()=>"const OS5_DIRECT_SQL=<<<'DIRECTSQL'\n"+directSchema+"\nDIRECTSQL;\nconst OS5_OFFICE_SQL=<<<'OFFICESQL'\n"+officeSchema+"\nOFFICESQL;")).toString('base64')};for(const f of await readdir('dist/client/assets'))files['client/assets/'+f]=(await readFile('dist/client/assets/'+f)).toString('base64');
if(mode==='release'){
 const manifest=JSON.stringify(files);
 const id=createHash('sha256').update(manifest).digest('hex').slice(0,16);
 const path='.local/overtake-release-'+id+'.json';
 await writeFile(path,manifest);
 console.log('Prepared '+path+' (application files only)');
 const {preparePanelRelease}=await import('./timeweb-panel.mjs');
 await preparePanelRelease(path,id);
 process.exit(0);
}
throw Error('Direct HTTP deployment is unavailable for this installation (8 MB limit). Run npm run release:timeweb and follow TIMEWEB.md. No upload performed.');
