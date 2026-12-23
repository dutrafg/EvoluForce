// @ts-check
'use strict';
/** Normaliza nomes apenas para a pesquisa; a identidade permanece vinculada ao UUID.
 * @param {string} texto */
function normalizarBusca(texto){return texto.normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');}
/** Exibe data civil sem conversão de fuso nem alteração do contrato ISO.
 * @param {string|null|undefined} iso */
function dataBr(iso){return iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.split('-').reverse().join('/'):'Não informada';}
/** Retorna o intervalo inclusivo de dias civis, sem deslocamento causado por horário de verão.
 * @param {string} fim @param {number} dias */
function periodoDias(fim,dias){if(!/^\d{4}-\d{2}-\d{2}$/.test(fim)||!Number.isSafeInteger(dias)||dias<1||dias>36500)throw new Error('Período inválido.');const data=new Date(fim+'T00:00:00Z');if(!Number.isFinite(data.getTime())||data.toISOString().slice(0,10)!==fim)throw new Error('Data inválida.');data.setUTCDate(data.getUTCDate()-dias+1);return {inicio:data.toISOString().slice(0,10),fim};}
/** Separa estatísticas de amostras incompatíveis. Quartis por interpolação linear e DP amostral.
 * @param {{valor:number,origem:string}[]} pontos */
function dispersao(pontos){
  const vazio={q1:null,q3:null,desvio:null,amplitude:null,origens:new Set(pontos.map(p=>p.origem)).size};
  if(!pontos.length||vazio.origens!==1||pontos.some(p=>!Number.isFinite(p.valor)))return vazio;
  const v=pontos.map(p=>p.valor).sort((a,b)=>a-b),n=v.length;
  /** @param {number} q */const quantil=q=>{const i=(n-1)*q,k=Math.floor(i);return v[k]+(v[Math.min(k+1,n-1)]-v[k])*(i-k);};
  const media=v.reduce((a,b)=>a+b/n,0),desvio=n>1?Math.sqrt(v.reduce((s,x)=>s+(x-media)**2/(n-1),0)):null;
  return {q1:quantil(.25),q3:quantil(.75),desvio,amplitude:v[n-1]-v[0],origens:1};
}
 /** Rótulo de intervalo civil sem termos de implementação. @param {string} inicio @param {string} fim */
function rotuloPeriodo(inicio,fim){return inicio&&fim?dataBr(inicio)+' a '+dataBr(fim):inicio?'Desde '+dataBr(inicio):fim?'Até '+dataBr(fim):'Todo o histórico';}
/** Mostra código curto apenas para nomes repetidos; o UUID continua sendo a chave real.
 * @param {{id:string,dados:{nome:string}}[]} pessoas */
function sufixoHomonimos(pessoas){
  const contagem=new Map();for(const p of pessoas){const nome=normalizarBusca(p.dados.nome);contagem.set(nome,(contagem.get(nome)||0)+1);}
  /** @param {{id:string,dados:{nome:string}}} p */
  return p=>(contagem.get(normalizarBusca(p.dados.nome))||0)>1?' · ID '+p.id.slice(-8):'';
}
module.exports={sufixoHomonimos,rotuloPeriodo,normalizarBusca,dataBr,periodoDias,dispersao};
