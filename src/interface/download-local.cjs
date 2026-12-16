// @ts-check
'use strict';
const PRAZO_DOWNLOAD=120000;
/** Solicita download local e mantém a URL viva para leitores lentos. Não confirma gravação física.
 * @param {Document} doc @param {Blob} blob @param {string} nome
 * @param {{urls:Pick<typeof URL,'createObjectURL'|'revokeObjectURL'>,agendar:(fn:()=>void,ms:number)=>unknown}} [ambiente]
 */
function baixarLocal(doc,blob,nome,ambiente={urls:URL,agendar:(fn,ms)=>setTimeout(fn,ms)}){
  const url=ambiente.urls.createObjectURL(blob);
  let link;
  try{
    link=doc.createElement('a');link.href=url;link.download=nome;doc.body.append(link);link.click();
  }catch(e){ambiente.urls.revokeObjectURL(url);throw e;}
  finally{link?.remove();}
  // Se o agendamento falhar, não deixa uma URL com dados aberta indefinidamente.
  try{ambiente.agendar(()=>ambiente.urls.revokeObjectURL(url),PRAZO_DOWNLOAD);}
  catch(e){ambiente.urls.revokeObjectURL(url);throw e;}
}
module.exports={baixarLocal,PRAZO_DOWNLOAD};
