// @ts-check
'use strict';
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** Filtra sem alterar a coleção de origem, preservando o filtro da turma.
 * @param {Avaliado[]} registros @param {string} turma
 */
function filtrarTurma(registros,turma){return turma?registros.filter(r=>r.perfil.turma===turma):registros;}
/** Conta nomes iguais para não repetir a varredura inteira a cada card.
 * @param {Avaliado[]} registros
 */
function contarNomes(registros){
  /** @type {Map<string,number>} */ const contagem=new Map();
  for(const r of registros)contagem.set(r.perfil.nome,(contagem.get(r.perfil.nome)||0)+1);
  return contagem;
}
/** Limita o índice à última página existente após filtragem ou exclusão.
 * @param {number} total @param {number} pagina @param {number} [porPagina]
 */
function paginar(total,pagina,porPagina=50){
  const paginas=Math.max(1,Math.ceil(total/porPagina));
  const indice=Math.max(0,Math.min(pagina,paginas-1));
  return {paginas,indice,inicio:indice*porPagina,fim:(indice+1)*porPagina};
}
module.exports={filtrarTurma,contarNomes,paginar};
