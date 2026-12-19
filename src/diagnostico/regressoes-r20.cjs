// @ts-check
'use strict';
const {normalizarBusca,dataBr,periodoDias,dispersao}=require('../nucleo/usabilidade.cjs');
/** Cenários sintéticos dos novos contratos, sem ler cadastros pessoais. */
const rapidos=/** @type {[string,string,string,()=>boolean,string?][]} */([
  ['D-R20-01','Pesquisa com acentos e espaços','Avaliados',()=>normalizarBusca('  JOÃO  da Silva  ')==='joao da silva'],
  ['D-R20-02','Data civil brasileira sem fuso','Interface',()=>dataBr('2025-01-02')==='02/01/2025'&&dataBr(null)==='Não informada'],
  ['D-R20-03','Período inclusivo atravessa ano bissexto','Resultados',()=>periodoDias('2024-03-01',3).inicio==='2024-02-28'],
  ['D-R20-04','Período inválido recusado','Resultados',()=>{try{periodoDias('2025-02-29',30);return false;}catch{return true;}}],
  ['D-R20-05','Estatística vazia sem inventar zero','Estatística',()=>{const d=dispersao([]);return d.q1===null&&d.desvio===null&&d.origens===0;}],
  ['D-R20-06','Estatística sem mistura de métodos','Estatística',()=>{const d=dispersao([{valor:0,origem:'a'},{valor:10,origem:'b'}]);return d.desvio===null&&d.amplitude===null&&d.origens===2;}]
]);
const completos=/** @type {[string,string,string,()=>boolean,string?][]} */([
  ['D-R20-07','Quartis e desvio amostral','Estatística',()=>{const d=dispersao([0,2,4,6,8].map(valor=>({valor,origem:'a'})));return d.q1===2&&d.q3===6&&d.amplitude===8&&d.desvio!==null&&Math.abs(d.desvio-Math.sqrt(10))<1e-10;}],
  ['D-R20-08','Uma medida não gera desvio amostral','Estatística',()=>{const d=dispersao([{valor:0,origem:'a'}]);return d.q1===0&&d.q3===0&&d.amplitude===0&&d.desvio===null;}],
  ['D-R20-09','Estatística rejeita valor não finito','Estatística',()=>dispersao([{valor:Infinity,origem:'a'}]).q1===null],
  ['D-R20-10','Estatística com 50 mil valores preserva extremos','Estatística',()=>{const d=dispersao(Array.from({length:50000},(_,valor)=>({valor,origem:'a'})));return d.amplitude===49999&&d.q1===12499.75&&d.q3===37499.25;}]
]);
module.exports={rapidos,completos};
