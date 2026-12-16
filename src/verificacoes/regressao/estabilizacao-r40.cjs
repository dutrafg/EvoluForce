// @ts-check
'use strict';
const {segmentoIgual}=require('../../armazenamento/ensaio/segmentos-transacao.cjs');
const {validarAvaliacoes}=require('../../fisica/contrato.cjs');
const {textoImprimivel,gerar}=require('../../relatorios/pdf.cjs');
const {padrao}=require('../../relatorios/preferencias.cjs');
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABFINAL01','CAS segmentado recusa alteração da cifra sem alteração do manifesto',()=>{const a={indice:0,iv:'iv',cifra:'A'};return segmentoIgual({...a},a)&&!segmentoIgual({...a,cifra:'B'},a)&&!segmentoIgual({...a,extra:1},a);}],
 ['ESTABFINAL02','Cofre legado continua recusando mais de 50 mil registros físicos',()=>{try{validarAvaliacoes(Array(50001),new Set(),'2026-12-15');return false;}catch(e){return e instanceof Error&&e.message==='AVALIACOES_INVALIDAS';}}],
 ['ESTABFINAL03','PDF normaliza separadores de linha sem exibir códigos de controle',()=>textoImprimivel('A\rB\r\nC\u2028D\u2029E')==='A\nB\nC\nD\nE'],
 ['ESTABFINAL04','Gráfico PDF extremo não gera coordenadas infinitas ou indefinidas',()=>{const dados={titulo:'Ensaio',subtitulo:'',secoes:[{titulo:'Gráfico',linhas:[],grafico:[-Number.MAX_VALUE,0,Number.MAX_VALUE]}]};return !/NaN|Infinity/.test(new TextDecoder().decode(gerar(dados,padrao())));}],
];
module.exports=casos;
