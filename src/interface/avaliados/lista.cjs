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
module.exports={filtrarTurma,contarNomes};
