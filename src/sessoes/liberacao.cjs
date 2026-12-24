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
  return modelo==='completa'||modelo==='adulto-18-59'||modelo==='senior-60-mais'||incluiSuspensao?'Força inferior: leitura experimental do visor. Instrumento e método não validados; sem classificação normativa.':'';
}
/** Identifica a presença de força inferior no registro sem mudar seu estado administrativo.
 * Não confunde uma avaliação funcional ou de preensão com o teste experimental.
 * @param {{muscular?:{tipo:string,naoRealizado?:boolean}[]}|null|undefined} dados */
function temForcaInferiorExperimental(dados){return Boolean(dados?.muscular?.some(t=>t.tipo==='suspensao'&&!t.naoRealizado));}

/** Indica se a série longitudinal pertence à família de leituras não validadas.
 * @param {string|undefined} id */
function indicadorExperimental(id){return /^suspensao-(direito|esquerdo|bilateral)-(pico|media)-v1$/.test(id||'');}

const ROTULO_EXPERIMENTAL='Força inferior experimental';
const AVISO_EXPERIMENTAL='Força inferior experimental: leitura do visor. Instrumento e método não validados; sem classificação normativa.';
module.exports={motivoBloqueioConclusao,avisoCientificoConclusao,temForcaInferiorExperimental,indicadorExperimental,ROTULO_EXPERIMENTAL,AVISO_EXPERIMENTAL};
