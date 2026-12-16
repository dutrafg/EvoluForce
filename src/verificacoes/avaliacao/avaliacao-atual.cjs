// @ts-check
'use strict';
const {PROTOCOLOS,medir,vo2Cooper,validar}=require('../../funcional/contrato.cjs');
const {validarCampos,entradasFisicas}=require('../../sessoes/contrato.cjs');
/** @type {import('../../funcional/contrato.cjs').Tentativa} */
const t={id:'d449cbee-f90a-4cfa-8f22-000000000001',distancia:'2400',tempo:'720',repeticoes:'12',observacoes:'',interrupcao:'',fadiga:''};
/** @param {()=>unknown} f */
function recusa(f){try{f();return false;}catch{return true;}}
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['POS08','Catálogo SFT preserva seis testes e a alternativa histórica',()=>Object.keys(PROTOCOLOS).filter(k=>k.startsWith('sft-')).length===7],
  ['POS09','Cooper estima VO2 com distância em metros e 720 segundos',()=>Math.abs((vo2Cooper(t)||0)-(2400-504.9)/44.73)<1e-10],
  ['POS10','Cooper incompleto, interrompido ou fora da equação não estima VO2',()=>vo2Cooper({...t,tempo:'719'})===null&&vo2Cooper({...t,interrupcao:'Interrompido'})===null&&vo2Cooper({...t,distancia:'500'})===null],
  ['POS11','SFT distingue caminhada em metros e alcance assinado em centímetros',()=>medir({...t,distancia:'640',tempo:'360'},'sft-caminhada-v1')===640&&medir({...t,distancia:'-4'},'sft-alcance-v1')===-4],
  ['POS12','SFT valida tempo e repetições inteiras',()=>medir({...t,tempo:'30'},'sft-cadeira-v1')===12&&medir({...t,tempo:'29'},'sft-cadeira-v1')===null&&medir({...t,tempo:'120',repeticoes:'12.5'},'sft-marcha-v1')===null],
  ['POS13','Novo fluxo não cria avaliações de composição corporal',()=>entradasFisicas('2026-12-15',validarCampos({fluxo:'funcional-v2',etapas:'000110111110',peso:'80',estatura:'170'})).length===0&&recusa(()=>validarCampos({fluxo:'funcional-v2',gordura:'25'}))],
  ['POS14','Relato suporta 4000 caracteres sem truncar',()=>validarCampos({relatoProfissional:'x'.repeat(4000)}).relatoProfissional.length===4000&&recusa(()=>validarCampos({relatoProfissional:'x'.repeat(4001)}))],
  ['POS15','Carga do SFT de braço é obrigatória para resultado concluído',()=>recusa(()=>validar([{id:'d449cbee-f90a-4cfa-8f22-000000000002',protocolo:'sft-braco-v1',modo:'sintetico',lado:'direito',condicoes:'',auxilio:'',equipamentoId:'',tentativas:[{...t,tempo:'30'}]}],true))],
];
module.exports=casos;
