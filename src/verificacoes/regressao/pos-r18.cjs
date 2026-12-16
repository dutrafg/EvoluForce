// @ts-check
'use strict';
const {perfilSft}=require('../../funcional/sft-perfil.cjs');
const {celula,csvAvaliados}=require('../../relatorios/csv.cjs');
/** @type {[string,string,()=>boolean][]} */
const casos=[
 ['POSR01','Perfil SFT vazio não atribui zero a testes ausentes',()=>{const r=perfilSft([],70,'feminino');return r.linhas.length===6&&r.total===null&&r.linhas.every(l=>l.percentual===null);}],
 ['POSR02','CSV protege fórmula e preserva aspas',()=>celula('=1+1')==='"\'=1+1"'&&celula('a"b')==='"a""b"'],
 ['POSR03','CSV vazio contém apenas cabeçalho sem dados de saúde',()=>csvAvaliados([]).split('\r\n').length===1&&!csvAvaliados([]).includes('Anamnese')],
];
module.exports=casos;
