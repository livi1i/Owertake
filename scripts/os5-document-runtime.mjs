import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

function run(executable,args,input) {
  return new Promise((done,fail)=>{
    const proc=spawn(executable,args,{windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,PYTHONIOENCODING:'utf-8'}});
    let output='';
    let diagnostic='';
    let failed=false;
    const timer=setTimeout(()=>proc.kill(),90000);
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data',part=>{
      if (output.length+part.length>4_000_000) {failed=true;proc.kill();}
      else output+=part;
    });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data',part=>{diagnostic=(diagnostic+part).slice(-3000);});
    proc.stdin.on('error',()=>{});
    proc.on('error',error=>{clearTimeout(timer);fail(error);});
    proc.on('close',code=>{
      clearTimeout(timer);
      if (failed||code!==0) fail(Error('Локальный обработчик документов завершился с ошибкой.',{cause:diagnostic.trim()}));
      else done(output.trim());
    });
    proc.stdin.end(input);
  });
}

export async function localDocuments() {
  const directory=resolve(process.env.OVERTAKE_DOCUMENT_TEMPLATES||
    ['.local/os5-documents-v5-verified','.local/os5-documents-v5'].find(path=>existsSync(join(path,'catalog.json')))||'.local/os5-documents-v5');
  if (!existsSync(join(directory,'catalog.json'))) return undefined;
  const bundled=join(homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','python','python.exe');
  const python=process.env.OVERTAKE_DOCUMENT_PYTHON||(existsSync(bundled)?bundled:'python3');
  const office=process.env.OVERTAKE_SOFFICE||
    ['C:/Program Files/LibreOffice/program/soffice.com','/usr/bin/soffice'].find(existsSync);
  const installedWord=['C:/Program Files/Microsoft Office/root/Office16/WINWORD.EXE',
    'C:/Program Files (x86)/Microsoft Office/root/Office16/WINWORD.EXE'].some(existsSync);
  const word=process.platform==='win32'&&(process.env.OVERTAKE_WORD_PDF==='1'||
    process.env.OVERTAKE_WORD_PDF!=='0'&&installedWord);
  const catalog=JSON.parse(await readFile(join(directory,'catalog.json'),'utf8'));
  const frameworkDir=process.env.ENOWAVE_FRAMEWORK_DIR||join(homedir(),'Desktop','Пакет документов ENOWAVE','Первичные документы');
  const framework=['B2B','B2C'].every(kind=>existsSync(join(frameworkDir,'Enowave_Framework_'+kind+'_10.27_Universal.docx')))?
    payload=>run(python,['scripts/framework-draft.py',frameworkDir],JSON.stringify(payload)):null;
  return {catalog,framework,pdfAvailable:Boolean(office||word),
  source:async(kind)=>(await readFile(join(directory,kind+'.docx'))).toString('base64'),async render(payload) {
    const docx=await run(python,['scripts/render-os5-document.py','render',directory],JSON.stringify(payload));
    if (!office&&!word) return {docx,pdf:null};
    const work=await mkdtemp(join(tmpdir(),'overtake-doc-'));
    try {
      const input=join(work,'render.docx');
      await writeFile(input,Buffer.from(docx,'base64'));
      if (office) await run(office,['-env:UserInstallation='+pathToFileURL(join(work,'profile')).href,
        '--headless','--convert-to','pdf:writer_pdf_Export','--outdir',work,input],'');
      else await run('powershell.exe',['-NoProfile','-NonInteractive','-File','scripts/export-os5-pdf.ps1','-Directory',work],'');
      return {docx,pdf:(await readFile(join(work,'render.pdf'))).toString('base64')};
    } finally {
      await rm(work,{recursive:true,force:true});
    }
  }};
}
