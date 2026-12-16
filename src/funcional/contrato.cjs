// @ts-check
'use strict';

const {idValido}=require('../armazenamento/contrato.cjs');
const {camposProprios}=require('../armazenamento/esquema.cjs');
const {numero}=require('../numeros.cjs');
const {razao}=require('../cientifico/motor.cjs');

const PROTOCOLOS=Object.freeze({
  'joelho-parede-v1':{fase:13,nome:'Joelho à parede',metrica:'distancia',unidade:'cm',lateral:true},
  'dedos-chao-v1':{fase:13,nome:'Dedos ao chão',metrica:'distancia',unidade:'cm',lateral:false},
  'alcance-costas-v1':{fase:13,nome:'Alcance atrás das costas',metrica:'distancia',unidade:'cm',lateral:true},
  'sentar-alcancar-v1':{fase:13,nome:'Sentar e alcançar',metrica:'distancia',unidade:'cm',lateral:false},
  'unipodal-v1':{fase:14,nome:'Apoio unipodal',metrica:'tempo',unidade:'s',lateral:true},
  'tandem-v1':{fase:14,nome:'Tandem',metrica:'tempo',unidade:'s',lateral:true},
  'semi-tandem-v1':{fase:14,nome:'Semi-tandem',metrica:'tempo',unidade:'s',lateral:true},
  'tug-v1':{fase:14,nome:'Timed Up and Go',metrica:'tempo',unidade:'s',lateral:false},
  'sentar-levantar-5-v1':{fase:14,nome:'Sentar e levantar cinco vezes',metrica:'tempo',unidade:'s',lateral:false},
  'sentar-levantar-30-v1':{fase:14,nome:'Sentar e levantar em 30 segundos',metrica:'repeticoes',unidade:'rep.',lateral:false},
  'marcha-v1':{fase:14,nome:'Velocidade de marcha',metrica:'velocidade',unidade:'m/s',lateral:false},
  'alcance-funcional-v1':{fase:14,nome:'Alcance funcional',metrica:'distancia',unidade:'cm',lateral:false},
  'sft-cadeira-v1':{fase:13,nome:'SFT · Sentar e levantar (30 s)',metrica:'repeticoes',unidade:'rep.',lateral:false},
  'sft-braco-v1':{fase:13,nome:'SFT · Flexão de antebraço (30 s)',metrica:'repeticoes',unidade:'rep.',lateral:true},
  'sft-caminhada-v1':{fase:13,nome:'SFT · Andar 6 minutos',metrica:'distancia',unidade:'m',lateral:false},
  'sft-marcha-v1':{fase:13,nome:'SFT · Marcha estacionária (2 min, alternativa)',metrica:'repeticoes',unidade:'rep.',lateral:false},
  'sft-alcance-v1':{fase:13,nome:'SFT · Sentado e alcançar',metrica:'distancia',unidade:'cm',lateral:true},
  'sft-costas-v1':{fase:13,nome:'SFT · Alcançar atrás das costas',metrica:'distancia',unidade:'cm',lateral:true},
  'sft-agilidade-v1':{fase:13,nome:'SFT · Levantar, caminhar 2,44 m e sentar',metrica:'tempo',unidade:'s',lateral:false},
  'cooper-12min-v1':{fase:14,nome:'Cooper · Corrida/caminhada de 12 minutos',metrica:'distancia',unidade:'m',lateral:false},
  'prancha-v1':{fase:15,nome:'Prancha frontal',metrica:'tempo',unidade:'s',lateral:false},
  'flexoes-v1':{fase:15,nome:'Flexões',metrica:'repeticoes',unidade:'rep.',lateral:false},
  'repeticoes-tempo-v1':{fase:15,nome:'Repetições em tempo determinado',metrica:'repeticoes',unidade:'rep.',lateral:false},
});
// Ordem de coleta atual: a marcha de dois minutos permanece no catálogo histórico.
const SFT_ATUAIS=Object.freeze(/** @type {const} */ (['sft-cadeira-v1','sft-braco-v1','sft-alcance-v1','sft-costas-v1','sft-agilidade-v1','sft-caminhada-v1']));
/** @typedef {keyof typeof PROTOCOLOS} Protocolo */
/** @typedef {{id:string,protocolo:Protocolo,modo:'sintetico',lado:string,condicoes:string,auxilio:string,equipamentoId:string,tentativas:Tentativa[]}} Teste */
/** @typedef {{id:string,distancia:string,tempo:string,repeticoes:string,observacoes:string,interrupcao:string,fadiga:string}} Tentativa */

/** Duração protocolar exigida para interpretar resultados de teste cronometrado.
 * @param {Protocolo} protocolo @returns {number|null}
 */
function duracaoFixa(protocolo){
  switch(protocolo){
    case 'sft-cadeira-v1': case 'sft-braco-v1': return 30;
    case 'sft-marcha-v1': return 120;
    case 'sft-caminhada-v1': return 360;
    case 'cooper-12min-v1': return 720;
    default: return null;
  }
}
/** Estimativa de VO2 máximo do Cooper; resultado não equivale à ergoespirometria.
 * @param {Tentativa} tentativa
 */
function vo2Cooper(tentativa){
  const distancia=medir(tentativa,'cooper-12min-v1');
  if(distancia===null||distancia<=504.9)return null;
  const estimativa=(distancia-504.9)/44.73;
  return Number.isFinite(estimativa)?estimativa:null;
}
/** @param {Tentativa} t @param {Protocolo} protocolo */
function medir(t,protocolo) {
  if(t.interrupcao.trim())return null;
  const p=PROTOCOLOS[protocolo], d=numero(t.distancia), s=numero(t.tempo), r=numero(t.repeticoes);
  const fixa=duracaoFixa(protocolo);
  if(fixa!==null&&s!==fixa)return null;
  if(protocolo==='cooper-12min-v1'||protocolo==='sft-caminhada-v1')return d!==null&&d>=0&&d<=10000?d:null;
  if(p.metrica==='distancia')return d!==null&&Math.abs(d)<=500&&(protocolo!=='joelho-parede-v1'||d>=0)?d:null;
  if(p.metrica==='tempo')return s!==null&&s>0&&s<=3600?s:null;
  if(p.metrica==='repeticoes')return r!==null&&Number.isInteger(r)&&r>=0&&r<=10000
    &&(protocolo!=='repeticoes-tempo-v1'||(s!==null&&s>0&&s<=3600))?r:null;
  return d!==null&&d>0&&d<=1000&&s!==null&&s>0&&s<=3600?razao(d,s):null;
}

/** @param {Record<string,unknown>} o @param {string[]} chaves */
function texto(o,chaves) {
  return chaves.every(k=>typeof o[k]==='string'&&o[k].length<=400);
}

/** Guarda entradas originais ou rejeita a transação antes de publicar. @param {unknown} v @param {boolean} final @param {Set<string>} [ids] @returns {Teste[]} */
function validar(v,final,ids=new Set()) {
  if(!Array.isArray(v)||v.length>30)throw Error('FUNCIONAL_INVALIDO');
  return Array.from(v,item=>{
    const r=camposProprios(item);
    if(!r||Object.keys(r).length!==8||!idValido(r.id)||ids.has(r.id)||r.modo!=='sintetico'
      ||typeof r.protocolo!=='string'||!Object.hasOwn(PROTOCOLOS,r.protocolo)
      ||!texto(r,['lado','condicoes','auxilio','equipamentoId'])||(r.equipamentoId&&!idValido(r.equipamentoId))
      ||!Array.isArray(r.tentativas)||r.tentativas.length>12)throw Error('FUNCIONAL_INVALIDO');
    const protocolo=/** @type {Protocolo} */(r.protocolo);
    if(final&&(!r.tentativas.length||(PROTOCOLOS[protocolo].lateral&&!['direito','esquerdo'].includes(String(r.lado)))))throw Error('FUNCIONAL_INCOMPLETO');
    if(final&&protocolo==='sft-braco-v1'&&r.tentativas.some(t=>!camposProprios(t)?.interrupcao||!String(camposProprios(t)?.interrupcao).trim())){const carga=numero(r.auxilio);if(carga===null||carga<=0||carga>100)throw Error('FUNCIONAL_CARGA_INVALIDA');}
    ids.add(r.id);
    const tentativas=Array.from(r.tentativas,v=>{
      const t=camposProprios(v);
      if(!t||Object.keys(t).length!==7||!idValido(t.id)||ids.has(t.id)||!texto(t,['distancia','tempo','repeticoes','observacoes','interrupcao','fadiga']))throw Error('FUNCIONAL_TENTATIVA');
      ids.add(t.id);
      const tentativa=/** @type {Tentativa} */({...t});
      if(final&&!tentativa.interrupcao.trim()&&medir(tentativa,protocolo)===null)throw Error('FUNCIONAL_MEDIDA_INVALIDA');
      return tentativa;
    });
    return /** @type {Teste} */({...r,tentativas});
  });
}
/** Seleciona o instrumento primário, mantendo condições e apoios no próprio teste. @param {Protocolo} protocolo */
function instrumento(protocolo){
  return duracaoFixa(protocolo)!==null?'cronometro':PROTOCOLOS[protocolo].metrica==='distancia'?'fita':'cronometro';
}
module.exports={PROTOCOLOS,SFT_ATUAIS,medir,validar,instrumento,duracaoFixa,vo2Cooper};
