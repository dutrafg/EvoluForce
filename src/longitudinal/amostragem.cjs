// @ts-check
'use strict';
/** Limita desenho de séries extensas preservando primeiro, último e extremos de cada faixa.
 * A tabela permanece completa; a amostra não participa dos cálculos estatísticos.
 * @param {{valor:number}[]} pontos @param {number} [limite] */
function indicesGrafico(pontos,limite=1200){
  if(pontos.length<=limite)return pontos.map((_,i)=>i);
  const baldes=Math.max(1,Math.floor((limite-2)/2)),selecionados=new Set([0,pontos.length-1]);
  for(let k=0;k<baldes;k++){
    const ini=1+Math.floor(k*(pontos.length-2)/baldes),fim=1+Math.floor((k+1)*(pontos.length-2)/baldes);
    let min=ini,max=ini;
    for(let i=ini+1;i<fim;i++){if(pontos[i].valor<pontos[min].valor)min=i;if(pontos[i].valor>pontos[max].valor)max=i;}
    selecionados.add(min);selecionados.add(max);
  }
  return [...selecionados].sort((a,b)=>a-b);
}
module.exports={indicesGrafico};
