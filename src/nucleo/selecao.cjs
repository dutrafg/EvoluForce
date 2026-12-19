// @ts-check
'use strict';
const {normalizarBusca}=require('./usabilidade.cjs');
/** Indexa rótulos uma vez por conjunto, sem usar nomes como identidade.
 * @param {string[][]} opcoes */
function indexarOpcoes(opcoes){return opcoes.filter(([id])=>id!=='').map(([id,rotulo])=>({id,rotulo,chave:normalizarBusca(rotulo)}));}
/** Limita os nós DOM, preservando a seleção explícita mesmo fora da página.
 * @param {ReturnType<typeof indexarOpcoes>} indice @param {string} termo @param {number} pagina @param {string} selecionado */
function janelaOpcoes(indice,termo,pagina,selecionado){
  const chave=normalizarBusca(termo),filtrados=chave?indice.filter(o=>o.chave.includes(chave)):indice;
  const paginas=Math.max(1,Math.ceil(filtrados.length/100)),atual=Math.max(0,Math.min(pagina,paginas-1));
  const opcoes=filtrados.slice(atual*100,atual*100+100),selecionada=indice.find(o=>o.id===selecionado);
  const preservada=!!selecionada&&!opcoes.some(o=>o.id===selecionado);
  if(preservada&&selecionada)opcoes.unshift(selecionada);
  return {opcoes,pagina:atual,paginas,total:filtrados.length,preservada,selecionado:selecionada?selecionado:''};
}
module.exports={indexarOpcoes,janelaOpcoes};
