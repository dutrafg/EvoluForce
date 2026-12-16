// @ts-check
'use strict';
const {mascara,PREDEFINIDAS,compativel,preenchidas}=require('../../sessoes/etapas.cjs');
const {amostra,tendencia}=require('../../longitudinal/apresentacao.cjs');
const {series}=require('../../longitudinal/motor.cjs');
const {criarTelemetria}=require('../../nucleo/telemetria.cjs');
const {validarCampos}=require('../../sessoes/contrato.cjs');
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['POS01','Máscara física legada permanece compatível',()=>mascara('010')==='010111111111'],
 ['POS02','Seleção não pode ocultar medição preenchida',()=>!compativel(PREDEFINIDAS.muscular,preenchidas({gordura:'0'},[],[]))],
 ['POS03','Reavaliação com data civil inválida é recusada',()=>{try{validarCampos({proximaReavaliacao:'2026-02-30'});}catch{return true;}return false;}],
 ['POS04','Gráfico amostrado preserva primeira e última medição',()=>{const r=amostra(Array.from({length:200},(_,i)=>i),40);return r.length===40&&r[0]===0&&r.at(-1)===199;}],
 ['POS05','Tendência de mesma data não implica evolução temporal',()=>tendencia([{data:'2026-01-01',valor:1},{data:'2026-01-01',valor:2}])===null],
 ['POS06','Séries isolam origens diferentes',()=>{const i={chave:'x',nome:'Peso',grupo:'Composição corporal',unidade:'kg',origem:'a',comparavel:true,valor:80};return series([{id:'1',data:'2026-01-01',indicadores:[i]},{id:'2',data:'2026-02-01',indicadores:[{...i,origem:'b'}]}]).length===2;}],
 ['POS07','Registro técnico não aceita conteúdo livre',()=>{const t=criarTelemetria();return t.registrar('avaliacoes','sessao_gravada')&&!t.registrar('avaliacoes','texto livre')&&t.consultar().length===1;}],
];
module.exports=casos;
