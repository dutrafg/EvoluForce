// @ts-check
'use strict';
const {validarEstrutura}=require('../armazenamento/incremental-cifrado.cjs');
const {iguais}=require('../armazenamento/incremental-transacao.cjs');
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['ESTABCINQUENTA01','Geração incremental rejeita cabeçalho inválido',()=>{try{validarEstrutura(/** @type {any} */({}));return false;}catch{return true;}}],
 ['ESTABCINQUENTA02','CAS incremental diferencia destino vazio de geração existente',()=>iguais(null,null)&&!iguais(null,/** @type {any} */({}))],
];
module.exports=casos;
