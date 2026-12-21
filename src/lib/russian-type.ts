// Keep short Russian words with the following word, including late-loaded CMS copy.
const glue = /(^|[\s(«—])((?:а|без|в|во|для|до|за|и|из|или|к|ко|как|но|на|не|ни|о|об|от|по|под|при|про|с|со|у|что|чтобы|котор(?:ый|ая|ое|ые|ых|ого|ому|ую|ым|ыми|ой|ом))) +(?=[«„"а-яёa-z0-9])/giu;
export function bindTypography(root: HTMLElement) {
  function format(node: Node) {
    const el=node.parentElement;
    if(!el || !el.closest('main, header, footer, nav, [role=dialog], [data-workspace-typography]') ||
       el.closest('input,textarea,select,pre,code,kbd,samp,script,style,svg,[contenteditable],.os5,[data-no-typography]')) return;
    const value=node.nodeValue;
    if(!value || !value.includes(' ')) return;
    const result=value.replace(glue,'$1$2\u00a0');
    if(result!==value) node.nodeValue=result;
  }
  function process(node: Node) {
    if(node.nodeType===Node.TEXT_NODE) return format(node);
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) format(walker.currentNode);
  }
  process(root);
  new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='characterData') format(record.target);
      else record.addedNodes.forEach(process);
    }
  }).observe(root,{subtree:true,childList:true,characterData:true});
}
