// @ts-check
'use strict';
const {numero}=require('../numeros.cjs');
/** @typedef {import('./contrato.cjs').Sessao} Sessao */
/** Busca somente sessão vigente, anterior à data e do UUID informado. Datas empatadas não permitem escolha arbitrária.
 * @param {Sessao[]} sessoes @param {string} id @param {string} data @param {string} campo @param {string} [excluir]
 */
function referenciaAnterior(sessoes,id,data,campo,excluir=''){
  const proprias=sessoes.filter(s=>s.avaliadoId===id);
  const superadas=new Set(proprias.flatMap(s=>s.auditoria?[s.auditoria.anteriorId]:[]));
  const candidatas=proprias.filter(s=>s.id!==excluir&&s.estado==='concluida'&&!superadas.has(s.id)&&s.data<data&&(numero(s.campos[campo])??0)>0).sort((a,b)=>b.data.localeCompare(a.data));
  const primeira=candidatas[0];if(!primeira||candidatas[1]?.data===primeira.data)return null;
  return {data:primeira.data,valor:numero(primeira.campos[campo])};
}
/** Preset só define etapas; jamais elimina medições registradas.
 * @param {string} atual @param {boolean[]} usadas @param {number[]} indices @param {boolean} completa
 */
function preset(atual,usadas,indices,completa){return Array.from({length:12},(_,i)=>usadas[i]|| (indices.includes(i+2)?(completa||[5,6].includes(i+2)):atual[i]==='1')?'1':'0').join('');}
/** Estado de revisão é presença e pendência, não uma certificação científica.
 * @param {number[]} ativas @param {boolean[]} usadas @param {{etapa:number,texto:string}[]} problemas @param {boolean} dados @param {boolean} relato
 */
function revisarEtapas(ativas,usadas,problemas,dados,relato){return ativas.filter(i=>i!==14).map(etapa=>({etapa,estado:problemas.some(p=>p.etapa===etapa)?'pendencia':(etapa===0?dados:etapa===1?relato:usadas[etapa-2])?'registrada':'sem-registro'}));}
module.exports={referenciaAnterior,preset,revisarEtapas};
