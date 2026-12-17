// @ts-check
'use strict';
const {comparar}=require('./motor.cjs');
/** @typedef {import('./motor.cjs').Indicador} Indicador */
/** @typedef {ReturnType<import('./motor.cjs').series>[number]} Serie */
/** Chave estável independente da posição, incluindo a sessão de uma origem não comparável. @param {Serie} serie */
function chaveSerie(serie){const i=serie.indicador;return JSON.stringify([i.chave,i.origem,i.unidade,i.comparavel?null:serie.pontos[0]?.id]);}
/** @param {Serie[]} series @param {string} grupo @param {string} busca @param {boolean} recorrentes */
function filtrarSeries(series,grupo,busca,recorrentes){const termo=busca.trim().toLocaleLowerCase('pt-BR');return series.filter(s=>(!grupo||s.indicador.grupo===grupo)&&(!termo||(s.indicador.nome+' '+s.indicador.unidade).toLocaleLowerCase('pt-BR').includes(termo))&&(!recorrentes||s.indicador.comparavel&&new Set(s.pontos.map(p=>p.data)).size>=2));}
/** Distingue ausência, ambiguidade e incompatibilidade. Não aproxima assinaturas nem mescla métodos.
 * @param {Indicador[]} inicial @param {Indicador[]} atual
 */
function compararListas(inicial,atual){
  /** @param {Indicador[]} itens */
  const agrupar=itens=>{/** @type {Map<string,Indicador[]>} */const m=new Map();for(const i of itens){const a=m.get(i.chave)||[];a.push(i);m.set(i.chave,a);}return m;};
  const a=agrupar(inicial),b=agrupar(atual);
  /** A identidade descritiva só classifica o motivo da indisponibilidade; não autoriza uma comparação. @param {Indicador} i */
  const rotulo=i=>JSON.stringify([i.grupo,i.nome,i.unidade]);
  const rotulosA=new Set(inicial.map(rotulo)),rotulosB=new Set(atual.map(rotulo));
  return [...new Set([...a.keys(),...b.keys()])].map(chave=>{const x=a.get(chave)||[],y=b.get(chave)||[],resultado=x.length===1&&y.length===1?comparar(x[0],y[0]):null;return {indicador:x[0]||y[0],inicial:x.length===1?x[0]:null,atual:y.length===1?y[0]:null,resultado,situacao:x.length>1||y.length>1?'ambiguo':!x.length||!y.length?((x.length?rotulosB:rotulosA).has(rotulo(x[0]||y[0]))?'incompativel':'ausente'):resultado?'comparavel':'incompativel'};});
}
/** @param {string} inicio @param {string} fim */
function periodoValido(inicio,fim){return !inicio||!fim||inicio<=fim;}
module.exports={chaveSerie,filtrarSeries,compararListas,periodoValido};
