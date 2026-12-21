// @ts-check
'use strict';

/**
 * Explica a restrição científica sem modificar medições nem liberar o protocolo.
 * O modelo completo exige força inferior; outros modelos só são bloqueados
 * quando registram um teste experimental de suspensão.
 * @param {string} modelo
 * @param {boolean} incluiSuspensao
 * @returns {string}
 */
function motivoBloqueioConclusao(modelo,incluiSuspensao){
  if(modelo==='completa')return 'Avaliação completa: somente rascunho. A conclusão exige força inferior, cujo instrumento e método ainda não foram validados.';
  if(incluiSuspensao)return 'Força inferior disponível somente como rascunho experimental até validação do instrumento e método.';
  return '';
}
module.exports={motivoBloqueioConclusao};
