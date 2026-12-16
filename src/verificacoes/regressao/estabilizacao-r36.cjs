// @ts-check
'use strict';
const {prepararImportacao}=require('../../relatorios/csv-importacao.cjs');
const {celula}=require('../../relatorios/csv.cjs');
/** Regressões sintéticas dos contratos CSV; nenhuma leitura de cadastro. */
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABAUD01','CSV recusa cabeçalho de coluna única com delimitadores entre aspas',()=>{try{prepararImportacao('"Nome;Nascimento;Turma"\nPessoa fictícia;2000-01-01;A','2026-12-15');return false;}catch(e){return e instanceof Error&&e.message==='CSV_CABECALHO';}}],
 ['ESTABAUD02','CSV preserva medidas negativas numéricas e protege texto com sinal',()=>celula(-2.5)==='"-2.5"'&&celula('-2+3')==='"\'-2+3"'],
 ['ESTABAUD03','CSV aceita cabeçalho de três colunas entre aspas',()=>prepararImportacao('"Nome";"Nascimento";"Turma"\nPessoa fictícia;2000-01-01;A','2026-12-15').length===1],
];
module.exports=casos;
