// @ts-check
'use strict';
const {exigir}=require('../nucleo/contratos.cjs');
/** Calcula estimativa de VO₂máx para Cooper 12 min, não medição direta.
 * Equação publicada em https://pmc.ncbi.nlm.nih.gov/articles/PMC9515446/
 * Não extrapola para valor não positivo e não classifica aptidão.
 * @param {number|null} metros */
function vo2Cooper(metros){
  if(metros===null||!Number.isFinite(metros)||metros<0)return null;
  const v=22.351*(metros/1000)-11.288;
  return v>0?{valor:v,unidade:'mL/kg/min',metodo:'Cooper-22.351-v1',estimativa:true}:null;
}
/** Média somente de valores presentes e finitos.
 * @param {(number|null)[]} valores */
function media(valores){const v=valores.filter(/** @returns {x is number} */ x=>typeof x==='number'&&Number.isFinite(x));return v.length?v.reduce((s,x)=>s+Number(x),0)/v.length:null;}
/** Velocidade média sem divisão por zero.
 * @param {number} distancia @param {number} tempo */
function velocidade(distancia,tempo){exigir(Number.isFinite(distancia)&&distancia>=0&&Number.isFinite(tempo)&&tempo>0,'MEDIDA','Distância ou tempo inválido.');return distancia/tempo;}
module.exports={vo2Cooper,media,velocidade};
