// @ts-check
'use strict';
const {planejarDelta}=require('../../armazenamento/ensaio/delta-ensaio.cjs');
const {quebrarOriginal,textoRealHex}=require('../../relatorios/pdf.cjs');
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABQUARENTA01','Plano incremental rejeita snapshots inválidos',()=>{try{planejarDelta({}, {},'2026-12-15');return false;}catch{return true;}}],
 ['ESTABQUARENTA02','PDF preserva pares suplementares de Unicode',()=>textoRealHex('李😀')==='FEFF674ED83DDE00'&&quebrarOriginal('😀'.repeat(15),80,10).join('')==='😀'.repeat(15)],
];
module.exports=casos;
