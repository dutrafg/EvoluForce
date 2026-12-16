// @ts-check
'use strict';
const {classificarRevisao,precisaDescartarHistorico}=require('../../avaliados/politica-retencao.cjs');
const {codificar}=require('../../seguranca/envelope.cjs');
/** @returns {import('../../seguranca/envelope.cjs').Envelope} */
const modelo=()=>({formato:1,cofreId:'12345678-1234-4123-8123-123456789012',revisao:2,iteracoes:600000,sal:codificar(new Uint8Array(16)),iv:codificar(new Uint8Array(12)),cifra:codificar(new Uint8Array(16))});
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABRET01','Retenção detecta exclusão de ficha ativa e preserva histórico para reservas antigas',()=>precisaDescartarHistorico(['a','b'],id=>id==='b')&&!precisaDescartarHistorico(['a'],()=>false)&&!precisaDescartarHistorico([],()=>true)],
 ['ESTABRET02','Revisão atual recusa ausência, retrocesso e alteração da mesma revisão',()=>{const e=modelo();return [null,{...e,revisao:1},{...e,cifra:'B'}].every(n=>classificarRevisao(e,n)==='COFRE_INVALIDO')&&classificarRevisao(e,{...e})==='OK';}],
 ['ESTABRET03','Revisão atual distingue rotação de chave de avanço normal',()=>{const e=modelo();return classificarRevisao(e,{...e,revisao:3,sal:'outro'})==='COFRE_CHAVE_ALTERADA'&&classificarRevisao(e,{...e,revisao:3})==='OK';}],
];
module.exports=casos;
