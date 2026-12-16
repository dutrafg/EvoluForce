// @ts-check
'use strict';
/** Reduz apenas a representação visual; tabela e cálculos conservam todos os pontos.
 * @template T @param {readonly T[]} pontos @param {number} [limite]
 */
function amostra(pontos,limite=120){
  if(!Number.isInteger(limite)||limite<2)throw Error('LIMITE_GRAFICO');
  if(pontos.length<=limite)return [...pontos];
  return Array.from({length:limite},(_,i)=>pontos[Math.round(i*(pontos.length-1)/(limite-1))]);
}
/** Tendência descritiva entre extremos temporais, sem classificação clínica.
 * @param {Array<{data:string,valor:number}>} pontos
 */
function tendencia(pontos){
  if(pontos.length<2)return null;
  if(pontos.some(p=>!Number.isFinite(p.valor)||!/^\d{4}-\d{2}-\d{2}$/.test(p.data)))return null;
  const ordenados=[...pontos].sort((a,b)=>a.data.localeCompare(b.data));
  const a=ordenados[0],b=ordenados.at(-1);
  // Não atribui uma ordem arbitrária a medições feitas na mesma data.
  if(!b||ordenados.some((p,i)=>i>0&&p.data===ordenados[i-1].data))return null;
  const delta=b.valor-a.valor;
  let subiu=false,desceu=false;
  for(let i=1;i<ordenados.length;i++){subiu||=ordenados[i].valor>ordenados[i-1].valor;desceu||=ordenados[i].valor<ordenados[i-1].valor;}
  const descricao=delta===0?'Sem variação entre primeiro e último':delta>0?'Aumento entre primeiro e último':'Redução entre primeiro e último';
  return Number.isFinite(delta)?{delta,descricao:descricao+(subiu&&desceu?' · com oscilações intermediárias':'')}:null;
}
module.exports={amostra,tendencia};
