// @ts-check
'use strict';
const {pendenciasColeta}=require('../../sessoes/pendencias.cjs');
const {SFT_ATUAIS,PROTOCOLOS}=require('../../funcional/contrato.cjs');
const {montarCompleto}=require('../../relatorios/sessao-completa.cjs');
/** @type {import('../../avaliados/cadastro.cjs').Avaliado} */
const aluno={id:'00000000-0000-4000-8000-000000000001',revisao:1,arquivado:false,perfil:{nome:'Ensaio fictício',nascimento:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:'',historico:'',cirurgias:'',sono:'',rotina:''}};
/** @type {import('../../sessoes/contrato.cjs').Sessao} */
const sessao={id:'00000000-0000-4000-8000-000000000002',avaliadoId:aluno.id,revisao:1,criadaEm:'2026-12-15',alteradaEm:'2026-12-15',data:'2026-12-15',estado:'concluida',campos:{relatoProfissional:'Relato integral',peso:'80'},avaliacoes:[]};
/** @param {()=>unknown} f */
function recusa(f){try{f();return false;}catch{return true;}}
/** @type {[string,string,()=>boolean][]} */
const casos=[
  ['POS20','Duração incompleta identifica teste e permite correção antes de concluir',()=>{/** @type {import('../../funcional/contrato.cjs').Teste} */ const t={id:aluno.id,protocolo:/** @type {const} */ ('sft-cadeira-v1'),modo:/** @type {const} */ ('sintetico'),lado:'',condicoes:'',auxilio:'',equipamentoId:'',tentativas:[{id:sessao.id,distancia:'',tempo:'',repeticoes:'12',observacoes:'',interrupcao:'',fadiga:''}]};const antes=pendenciasColeta([],[t]);t.tentativas[0].tempo='30';return antes.length===1&&antes[0].etapa===8&&antes[0].texto.includes('30 s')&&pendenciasColeta([],[t]).length===0;}],
  ['POS16','SFT atual conserva exatamente os seis testes na ordem solicitada',()=>SFT_ATUAIS.join(',')==='sft-cadeira-v1,sft-braco-v1,sft-alcance-v1,sft-costas-v1,sft-agilidade-v1,sft-caminhada-v1'],
  ['POS17','Marcha estacionária preservada apenas no catálogo histórico da interface',()=>Object.hasOwn(PROTOCOLOS,'sft-marcha-v1')&&!(/** @type {readonly string[]} */(SFT_ATUAIS)).includes('sft-marcha-v1')],
  ['POS18','Relatório completo não cruza alunos nem exporta rascunhos',()=>recusa(()=>montarCompleto(sessao,{...aluno,id:'outro'}))&&recusa(()=>montarCompleto({...sessao,estado:'rascunho'},aluno))],
  ['POS19','Relatório completo preserva relato e peso da sessão sem filtros',()=>{const r=montarCompleto(sessao,aluno);return r.secoes.some(s=>s.linhas.includes('Relato integral'))&&r.secoes.some(s=>s.linhas.includes('Peso (kg): 80'));}],
];
module.exports=casos;
