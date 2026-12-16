// @ts-check
'use strict';
const {prepararImportacao}=require('../../relatorios/csv-importacao.cjs');
const {csvResultados}=require('../../relatorios/csv.cjs');
const {textoImprimivel,quebrarPontos}=require('../../relatorios/pdf.cjs');
const hoje='2026-12-15';
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABPDOIS01','CSV com BOM, aspas e delimitador interno conserva os campos',()=>prepararImportacao('\ufeffNome;Nascimento;Turma\r\n"Pessoa; fictícia";2000-01-01;"A""B"',hoje)[0].turma==='A"B'],
 ['ESTABPDOIS02','CSV com data inválida rejeita o lote',()=>{try{prepararImportacao('Nome;Nascimento;Turma\nPessoa;2027-01-01;A',hoje);return false;}catch{return true;}}],
 ['ESTABPDOIS03','CSV com aspas truncadas rejeita o lote',()=>{try{prepararImportacao('Nome;Nascimento;Turma\n"Pessoa;2000-01-01;A',hoje);return false;}catch{return true;}}],
 ['ESTABPDOIS04','PDF mantém acentos e sinaliza Unicode não disponível',()=>textoImprimivel('João → 李 😀')==='João -> [U+674E] [U+1F600]'],
 ['ESTABPDOIS05','PDF mede texto após substituir símbolos',()=>quebrarPontos('😀'.repeat(40),100,10).length>10],
 ['ESTABPDOIS06','CSV sem resultados não inventa valores',()=>csvResultados([{id:'ficha',turma:'A',linhas:[]}]).split('\r\n').length===1],
];
module.exports=casos;
