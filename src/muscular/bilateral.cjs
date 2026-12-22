// @ts-check
'use strict';
const {resumo}=require('./preensao.cjs');
/** @typedef {ReturnType<typeof import('./preensao.cjs').testePreensao>} TesteMuscular */
/** Compara apenas um teste por lado da mesma sessão, sem interpretação clínica.
 * A diferença percentual é referida ao maior valor observado, não à dominância.
 * @param {TesteMuscular[]} testes */
function compararLados(testes){
  const g=testes.filter(t=>t.tipo==='preensao');
  const d=g.filter(t=>t.lado==='direito'),e=g.filter(t=>t.lado==='esquerdo');
  /** @param {string} motivo */
  const bloquear=motivo=>({comparavel:false,motivo,direito:null,esquerdo:null,diferenca:null,percentual:null,mediaDireita:null,mediaEsquerda:null});
  if(d.length!==1||e.length!==1)return bloquear('É necessário exatamente um teste de preensão por lado na mesma sessão.');
  const a=d[0],b=e[0];
  if(!a.equipamentoId||!b.equipamentoId)return bloquear('Equipamento não informado; comparabilidade não verificada.');
  /** Inclui identidade e edição do aparelho, posição, empunhadura e dominância.
   * @param {TesteMuscular} t */
  const contexto=t=>JSON.stringify([t.protocolo,t.unidade,t.equipamentoId,t.equipamento?.rev,t.equipamento?.edicao,t.ajuste,t.posicao,t.dominancia]);
  if(!a.ajuste||!a.posicao||!b.ajuste||!b.posicao||contexto(a)!==contexto(b))return bloquear('Equipamento ou configuração incompatível.');
  const x=resumo(a),y=resumo(b);
  if(x.pico===null||y.pico===null||x.n!==y.n)return bloquear('Número de tentativas válidas diferente ou leitura ausente.');
  /** Confere a sequência registrada de descansos e interrompimentos.
   * @param {TesteMuscular} t */
  const descansos=t=>JSON.stringify(t.tentativas.map(v=>[v.descanso,v.interrompida,v.valor!==null]));
  if(descansos(a)!==descansos(b))return bloquear('Sequência de descanso, ausência ou interrupção diferente.');
  const diferenca=Math.round(Math.abs(x.pico-y.pico)*10)/10,maior=Math.max(x.pico,y.pico);
  return {comparavel:true,motivo:'Comparação descritiva; não determina assimetria clínica. Descansos não registrados não podem ser verificados.',direito:x.pico,esquerdo:y.pico,diferenca,percentual:maior===0?null:diferenca/maior*100,mediaDireita:x.media,mediaEsquerda:y.media};
}
/** Apresenta comparação como texto reutilizado na interface e PDF.
 * @param {ReturnType<typeof compararLados>} r */
function linhasBilaterais(r){
  if(!r.comparavel)return ['Comparação bilateral indisponível: '+r.motivo];
  const fmt=(/** @type {number|null} */ v)=>v===null?'Não disponível':v.toFixed(1).replace('.',',');
  return ['Comparação bilateral descritiva','Picos: direito '+fmt(r.direito)+' | esquerdo '+fmt(r.esquerdo)+' kg (visor)','Médias: direita '+fmt(r.mediaDireita)+' | esquerda '+fmt(r.mediaEsquerda)+' kg (visor)','Diferença absoluta entre picos: '+fmt(r.diferenca)+' kg (visor)','Diferença relativa ao maior pico: '+(r.percentual===null?'Não disponível':fmt(r.percentual)+'%'),r.motivo];
}
module.exports={compararLados,linhasBilaterais};
