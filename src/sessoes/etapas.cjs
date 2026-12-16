// @ts-check
'use strict';
const {CIRC,DOBRAS,CAMPOS_BIA}=require('../fisica/contrato.cjs');
const {PROTOCOLOS}=require('../funcional/contrato.cjs');
const PREDEFINIDAS=Object.freeze({completa:'111111111111',fisica:'111000000000',muscular:'000111000000',funcional:'000000111000',observacional:'000000000111'});
/** Expande a máscara legada sem alterar os registros antigos. @param {string} [valor] */
function mascara(valor){return valor?.length===12?valor:(valor||'111')+'111111111';}
/** Identifica etapas com dados já preenchidos para impedir descarte silencioso.
 * @param {Record<string,string>} campos @param {import('../muscular/contrato.cjs').Teste[]} testes
 * @param {import('../funcional/contrato.cjs').Teste[]} funcionais @param {import('../contexto.cjs').Contexto} [contexto]
 */
function preenchidas(campos,testes,funcionais,contexto){
  const tem=(/** @type {readonly string[]} */ chaves)=>chaves.some(k=>campos[k]?.trim());
  return [tem(CIRC),tem(DOBRAS),tem(CAMPOS_BIA),testes.some(t=>t.tipo==='isometria'),testes.some(t=>t.tipo==='preensao'),false,
    ...[13,14,15].map(f=>funcionais.some(t=>PROTOCOLOS[t.protocolo].fase===f)),!!contexto?.marcas.length,!!contexto?.postura.length,!!contexto?.questionarios.length];
}
/** Não permite ocultar medições existentes; a seleção é somente do fluxo. @param {string} valor @param {boolean[]} usadas */
function compativel(valor,usadas){return /^[01]{12}$/.test(valor)&&usadas.every((usada,i)=>!usada||valor[i]==='1');}
module.exports={PREDEFINIDAS,mascara,preenchidas,compativel};
