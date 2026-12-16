// Ferramenta Node de geração de recurso; não integra o runtime do navegador.
'use strict';
// @ts-expect-error Ferramenta exclusiva de Node; o tsconfig da interface não inclui tipos Node.
const {deflateSync}=require('node:zlib');

/** Codifica bytes em ASCII85, com terminador EOD exigido pelo PDF.
 * Mantém todos os offsets de objetos em bytes ASCII, inclusive grupos parciais.
 * @param {Uint8Array} bytes
 */
function ascii85(bytes){
  const grupos=[];
  for(let i=0;i<bytes.length;i+=4){
    const n=Math.min(4,bytes.length-i);
    let valor=0;
    for(let j=0;j<4;j++)valor=valor*256+(j<n?bytes[i+j]:0);
    if(n===4&&valor===0){grupos.push('z');continue;}
    let grupo='';
    for(let j=0;j<5;j++){grupo=String.fromCharCode(33+valor%85)+grupo;valor=Math.floor(valor/85);}
    grupos.push(grupo.slice(0,n+1));
  }
  return grupos.join('')+'~>';
}
/** Produz recurso comprimido mantendo mapa, métricas e licença originais.
 * @param {{dados:string,licenca:string,glifos:Record<string,number>,larguras:Record<string,number>}} fonte
 */
function compactarFonte(fonte){
  const bytes=Uint8Array.from(atob(fonte.dados),c=>c.charCodeAt(0));
  return {licenca:fonte.licenca,glifos:fonte.glifos,larguras:fonte.larguras,
    tamanhoOriginal:bytes.length,dadosCompactados:ascii85(deflateSync(bytes,{level:9}))};
}
module.exports={ascii85,compactarFonte};
