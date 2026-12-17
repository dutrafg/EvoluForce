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
/** Iniciais Unicode; nunca são usadas como identificador de uma ficha. @param {string} nome */
function iniciais(nome){return nome.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]||'').join('').toLocaleUpperCase('pt-BR');}
/** Ordenação é uma projeção; conserva UUID e não modifica a coleção recebida.
 * @param {Avaliado[]} registros @param {string} ordem
 */
function ordenar(registros,ordem){
  if(ordem==='nome-desc')return [...registros].sort((a,b)=>b.perfil.nome.localeCompare(a.perfil.nome,'pt-BR')||a.id.localeCompare(b.id));
  if(ordem==='turma')return [...registros].sort((a,b)=>(a.perfil.turma||'').localeCompare(b.perfil.turma||'','pt-BR')||a.perfil.nome.localeCompare(b.perfil.nome,'pt-BR')||a.id.localeCompare(b.id));
  return registros;
}
module.exports={filtrarTurma,contarNomes,paginar,iniciais,ordenar};
