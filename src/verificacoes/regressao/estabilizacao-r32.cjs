// @ts-check
'use strict';
const {linhas,series,comparar}=require('../../longitudinal/motor.cjs');
const {normalizar}=require('../../fisica/contrato.cjs');
const {validarCampos}=require('../../sessoes/contrato.cjs');
const {PROTOCOLOS}=require('../../muscular/contrato.cjs');
const ID='12345678-1234-4123-8123-123456789012',EQ='12345678-1234-4123-8123-123456789013',DATA='2026-12-15';
/** Gera teste fictício bilateral, sem modificar o cadastro. @param {string} lado @param {string} valor @param {string} [equipamentoId] @returns {import('../../muscular/contrato.cjs').Teste} */
function teste(lado,valor,equipamentoId=EQ){return {id:lado,tipo:'isometria',modo:'sintetico',campos:{lado,unidade:'N',equipamento:'Instrumento fictício',equipamentoId,protocolo:PROTOCOLOS.isometria,movimento:'Extensão do joelho',grupo:'Quadríceps',posicao:'Sentado'},tentativas:[{id:'t-'+lado,valor,descanso:'',desconforto:'',interrupcao:''}]};}
/** @param {import('../../muscular/contrato.cjs').Teste[]} musculares @param {string} [id] @param {string} [data] @returns {import('../../sessoes/contrato.cjs').Sessao} */
function sessao(musculares,id='s1',data=DATA){return {id,avaliadoId:ID,revisao:1,criadaEm:data,alteradaEm:data,data,estado:'concluida',campos:{fluxo:'funcional-v3',etapas:'000110111110'},avaliacoes:[],musculares};}
/** @param {import('../../sessoes/contrato.cjs').Sessao[]} sessoes */
function assimetrias(sessoes){return linhas(ID,sessoes,[]).flatMap(l=>l.indicadores.filter(i=>i.grupo==='Simetria'));}
const bia={metodo:'bia',data:DATA,equipamento:'Aparelho fictício',protocolo:'manual-v1',idade:null,medidas:{peso:80,indiceVisceral:8},observacao:''};
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTAB05','Par bilateral atual produz assimetria sem etapa adicional',()=>assimetrias([sessao([teste('direito','100'),teste('esquerdo','75')])])[0]?.valor===25],
 ['ESTAB06','Par incompleto, ambíguo ou posição incompatível não produz índice',()=>{const d=teste('direito','100'),e=teste('esquerdo','75');return !assimetrias([sessao([d])]).length&&!assimetrias([sessao([d,e,d])]).length&&!assimetrias([sessao([d,{...e,campos:{...e.campos,posicao:'Em pé'}}])]).length;}],
 ['ESTAB07','Série bilateral compara somente configuração e instrumento registrados iguais',()=>{const a=sessao([teste('direito','100'),teste('esquerdo','75')],'a','2026-11-15'),b=sessao([teste('direito','100'),teste('esquerdo','90')],'b');const [x,y]=assimetrias([a,b]);return comparar(x,y)?.delta===-15&&series(linhas(ID,[a,b],[])).some(s=>s.indicador.grupo==='Simetria'&&s.pontos.length===2);}],
 ['ESTAB08','Descrição livre não comprova comparabilidade e denominador zero fica ausente',()=>{const i=assimetrias([sessao([teste('direito','100',''),teste('esquerdo','75','')])])[0];return i?.comparavel===false&&!assimetrias([sessao([teste('direito','0'),teste('esquerdo','0')])]).length;}],
 ['ESTAB09','Escala visceral histórica permite descrição explicativa com percentual',()=>normalizar({...bia,escalaVisceral:'Nível 1 a 59 (não é % de gordura)'},DATA)?.escalaVisceral==='Nível 1 a 59 (não é % de gordura)'],
 ['ESTAB10','Escala visceral continua recusando percentuais isolados e texto vazio',()=>['%','12%',' 12,5 % ','12.5%','', '   '].every(escalaVisceral=>!normalizar({...bia,escalaVisceral},DATA))],
 ['ESTAB11','Fluxo atual mantém simetria e bioimpedância fora da coleta',()=>{try{validarCampos({fluxo:'funcional-v3',etapas:'001111111110'});return false;}catch{return true;}}],
];
module.exports=casos;
