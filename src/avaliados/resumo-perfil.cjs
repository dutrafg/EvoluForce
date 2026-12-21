// @ts-check
'use strict';
const {sessoesAtivas}=require('../longitudinal/motor.cjs');

/**
 * Resume apenas as sessões da pessoa selecionada, sem modificar a lista original.
 * Sessões anuladas, descartadas e substituídas não contam como última avaliação.
 * @template {{id:string,excluido:boolean,dados:{avaliadoId:string,data:string,estado:string,revisaoDe?:string|null}}} T
 * @param {T[]} sessoes @param {string} avaliadoId
 */
function resumirPerfil(sessoes,avaliadoId){
  const historico=sessoes.filter(s=>!s.excluido&&s.dados.avaliadoId===avaliadoId)
    .sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
  const rascunhos=historico.filter(s=>s.dados.estado==='rascunho');
  const concluidas=sessoesAtivas(historico);
  return {historico,rascunhos,ultima:concluidas[0]||null};
}

/** Mantém o nome apresentado dos tipos de avaliação em uma única tabela. @param {string} tipo */
function rotuloModelo(tipo){
  /** @type {Record<string,string>} */
  const nomes={completa:'Completa',combinada:'Combinada (Preensão + Funcional)',funcional:'Funcional',muscular:'Muscular',observacional:'Observacional'};
  return Object.hasOwn(nomes,tipo)?nomes[tipo]:'Avaliação';
}
module.exports={resumirPerfil,rotuloModelo};

