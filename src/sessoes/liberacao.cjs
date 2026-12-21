// @ts-check
'use strict';

/** Restrição de escopo: a combinada contém preensão e funcional, não suspensão.
 * @param {string} modelo @param {boolean} incluiSuspensao */
function motivoBloqueioConclusao(modelo,incluiSuspensao){
  return modelo==='combinada'&&incluiSuspensao?'A avaliação combinada não inclui força inferior. Selecione Completa para registrar os três componentes.':'';
}
/** Aviso de interpretação: concluir o registro não certifica o instrumento ou o método.
 * @param {string} modelo @param {boolean} incluiSuspensao */
function avisoCientificoConclusao(modelo,incluiSuspensao){
  return modelo==='completa'||incluiSuspensao?'Força inferior: leitura experimental do visor. Instrumento e método não validados; sem classificação normativa.':'';
}
module.exports={motivoBloqueioConclusao,avisoCientificoConclusao};
