// @ts-check
'use strict';
const fonte=require('../../relatorios/recurso-fonte.cjs');
const {gerar}=require('../../relatorios/pdf.cjs');
const {padrao}=require('../../relatorios/preferencias.cjs');
/** @type {[string,string,()=>boolean][]} */
module.exports=[
 ['OTIM01','Fonte Unicode preserva cobertura e recurso comprimido',()=>fonte.tamanhoOriginal===176256&&Object.keys(fonte.glifos).length===1522&&fonte.dadosCompactados.endsWith('~>')&&fonte.dadosCompactados.length<fonte.tamanhoOriginal],
 ['OTIM02','PDF Unicode comprimido contém referência de fonte e offsets válidos',()=>{
   const s=new TextDecoder().decode(gerar({titulo:'Força → Δ ≤ ≥',subtitulo:'João · α β',secoes:[{titulo:'Resultados',linhas:['kg/m² · VO₂']}]},padrao()));
   const offset=Number(s.match(/startxref\n(\d+)/)?.[1]);
   return s.includes('/Filter [/ASCII85Decode /FlateDecode]')&&s.includes('/ToUnicode')&&s.slice(offset,offset+4)==='xref';
 }],
];
