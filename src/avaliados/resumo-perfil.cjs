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
  const ultima=concluidas[0]||null;
  // UUID não representa hora da coleta. Preserva a data mais recente sem
  // afirmar qual foi a última das sessões concluídas no mesmo dia.
  const naUltimaData=ultima?concluidas.filter(s=>s.dados.data===ultima.dados.data):[];
  return {historico,rascunhos,ultima,naUltimaData};
}

/** Mantém o nome apresentado dos tipos de avaliação em uma única tabela. @param {string} tipo */
function rotuloModelo(tipo){
  /** @type {Record<string,string>} */
  const nomes={completa:'Completa',combinada:'Combinada (Preensão + Funcional)',funcional:'Funcional',muscular:'Muscular',observacional:'Observacional'};
  return Object.hasOwn(nomes,tipo)?nomes[tipo]:'Avaliação';
}
module.exports={resumirPerfil,rotuloModelo};

