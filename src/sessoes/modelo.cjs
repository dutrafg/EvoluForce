// @ts-check
'use strict';
const {SFT_ATUAIS,PROTOCOLOS}=require('../funcional/contrato.cjs');
const {mascara}=require('./etapas.cjs');
/** Seleciona somente sessão vigente do próprio avaliado, sem carregar anuladas ou superadas.
 * @param {import('./contrato.cjs').Sessao[]} sessoes @param {string} id
 */
function ultimoModelo(sessoes,id){
  const superadas=new Set(sessoes.filter(s=>s.avaliadoId===id&&s.auditoria).map(s=>s.auditoria?.anteriorId));
  return sessoes.filter(s=>s.avaliadoId===id&&s.estado==='concluida'&&!superadas.has(s.id)).reverse().sort((a,b)=>b.data.localeCompare(a.data)||b.alteradaEm.localeCompare(a.alteradaEm))[0]||null;
}
/** Copia somente as etapas atuais; exclui etapas removidas mesmo de modelos legados.
 * @param {import('./contrato.cjs').Sessao} modelo
 */
function etapasModelo(modelo){const m=mascara(modelo.campos.etapas);return Array.from(m,(v,i)=>[3,4,6,7,8,9,10].includes(i)?v:'0').join('');}
/** Copia configuração do teste muscular, não tentativas, valores, observações ou identidade.
 * @param {import('./contrato.cjs').Sessao|null} modelo @param {string} tipo @param {string} lado @param {ReadonlySet<string>} equipamentosAtivos
 */
function modeloMuscular(modelo,tipo,lado,equipamentosAtivos){
  const candidatos=(modelo?.musculares||[]).filter(t=>t.tipo===tipo&&t.campos.lado===lado);
  /** @type {Record<string,string>} */ const campos={};if(candidatos.length!==1)return campos;
  const c=candidatos[0].campos;for(const k of ['movimento','grupo','unidade','dominante','ajuste','posicao'])if(c[k])campos[k]=c[k];
  if(c.equipamentoId&&equipamentosAtivos.has(c.equipamentoId)){campos.equipamentoId=c.equipamentoId;campos.equipamento=c.equipamento||'';}
  return campos;
}
/** Reutiliza lado e carga protocolar, nunca condições, valores ou tentativas da avaliação anterior.
 * @param {import('./contrato.cjs').Sessao|null} modelo @param {string} protocolo @param {ReadonlySet<string>} equipamentosAtivos
 */
function modeloFuncional(modelo,protocolo,equipamentosAtivos){
  const candidatos=(modelo?.funcionais||[]).filter(t=>t.protocolo===protocolo);
  if(candidatos.length!==1||!Object.hasOwn(PROTOCOLOS,protocolo)||(!SFT_ATUAIS.some(x=>x===protocolo)&&protocolo!=='cooper-12min-v1'&&PROTOCOLOS[/** @type {keyof typeof PROTOCOLOS} */(protocolo)].fase!==15))return {};
  const t=candidatos[0];return {lado:t.lado,auxilio:protocolo==='sft-braco-v1'?t.auxilio:'',equipamentoId:equipamentosAtivos.has(t.equipamentoId)?t.equipamentoId:''};
}
module.exports={ultimoModelo,etapasModelo,modeloMuscular,modeloFuncional};
