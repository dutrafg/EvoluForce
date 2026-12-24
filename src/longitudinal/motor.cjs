// @ts-check
'use strict';
const {TESTES}=require('../funcional/protocolos.cjs');
const {hojeCivil}=require('../nucleo/data-coleta.cjs');
const {media}=require('../cientifico/motor.cjs');
const {INDICADORES,resumo,contextoComparavel}=require('../muscular/preensao.cjs');
/** @typedef {{id:string,excluido:boolean,dados:ReturnType<typeof import('../sessoes/contrato.cjs').sessao>}} RegistroSessao */
 /** @typedef {{id:string,excluido:boolean,dados:{estado:string,data?:string,revisaoDe?:string|null}}} ResumoSessao */
 /** Identifica versões substituídas por revisão concluída ou posteriormente anulada.
 * Rascunhos não substituem uma avaliação publicada.
 * @param {ResumoSessao[]} sessoes */
function superadas(sessoes){
  return new Set(sessoes.filter(s=>!s.excluido&&s.dados.revisaoDe&&['concluida','anulada'].includes(s.dados.estado)).map(s=>s.dados.revisaoDe));
}
/** Filtra registros concluídos que não possuem revisão efetivada.
 * @template {ResumoSessao} T @param {T[]} sessoes */
function sessoesAtivas(sessoes){const anteriores=superadas(sessoes);const hoje=hojeCivil();return sessoes.filter(s=>!s.excluido&&s.dados.estado==='concluida'&&!anteriores.has(s.id)&&(!s.dados.data||s.dados.data<=hoje));}
/** Filtra por pessoa, período e protocolo com identidade explícita.
 * @param {RegistroSessao[]} sessoes @param {string} avaliadoId @param {string} protocolo @param {string} [inicio] @param {string} [fim] */
function serie(sessoes,avaliadoId,protocolo,inicio='',fim='9999-12-31'){
  const muscular=INDICADORES.find(t=>t.id===protocolo);
  if(muscular)return sessoesAtivas(sessoes).filter(r=>r.dados.avaliadoId===avaliadoId&&r.dados.data>=inicio&&r.dados.data<=fim)
    .flatMap(r=>(r.dados.muscular??[]).filter(t=>t.tipo===muscular.tipo&&t.lado===muscular.lado).flatMap(t=>{
      const medidas=resumo(t),valor=muscular.metrica==='pico'?medidas.pico:medidas.media;
      return valor===null?[]:[{id:t.id,sessaoId:r.id,data:r.dados.data,valor,origem:JSON.stringify([t.protocolo,t.unidade,t.lado,contextoComparavel(t)?t.equipamentoId:t.id,t.equipamento?.edicao??null,t.equipamento?.rev??null,t.ajuste,t.posicao,t.dominancia,t.movimento??null,t.grupo??null])}];
    })).sort((a,b)=>a.data.localeCompare(b.data)||a.id.localeCompare(b.id));
  if(!TESTES.some(t=>t.id===protocolo))return [];
  return sessoesAtivas(sessoes).filter(r=>r.dados.avaliadoId===avaliadoId&&r.dados.estado==='concluida'&&r.dados.data>=inicio&&r.dados.data<=fim&&typeof r.dados.resultados[protocolo]==='number')
  .map(r=>({id:r.id,sessaoId:r.id,data:r.dados.data,valor:/** @type {number} */(r.dados.resultados[protocolo]),origem:JSON.stringify([protocolo,r.dados.equipamentoId,r.dados.equipamento?.edicao??null,r.dados.equipamento?.rev??null])}))
  .sort((a,b)=>a.data.localeCompare(b.data)||a.id.localeCompare(b.id));
}
/** Resume somente medições compatíveis; sem inferir melhora ou causalidade.
 * @param {{data:string,valor:number,origem:string}[]} pontos */
function analisar(pontos){
  if(!pontos.length)return {n:0,media:null,mediana:null,min:null,max:null,diferenca:null,percentual:null,comparavel:false};
  const comparavel=pontos.every(p=>p.origem===pontos[0].origem&&Number.isFinite(p.valor));
  if(!comparavel)return {n:pontos.length,media:null,mediana:null,min:null,max:null,diferenca:null,percentual:null,comparavel:false};
  // Não presume que a origem dos dados entregou as datas em ordem cronológica.
  const cronologia=[...pontos].sort((a,b)=>a.data.localeCompare(b.data));
  const valores=cronologia.map(p=>p.valor),ordenados=[...valores].sort((a,b)=>a-b),meio=Math.floor(ordenados.length/2);
  const mediana=ordenados.length%2?ordenados[meio]:(ordenados[meio-1]+ordenados[meio])/2;
  const a=valores[0],b=valores.at(-1),inicio=cronologia[0].data,fim=cronologia.at(-1)?.data;
  // Duas leituras diferentes em um dos dias extremos não fornecem uma ordem temporal única.
  const extremosUnivocos=pontos.every(p=>(p.data!==inicio||p.valor===a)&&(p.data!==fim||p.valor===b));
  const diferenca=pontos.length>1&&inicio!==fim&&extremosUnivocos?Number(b)-a:null;
  // Variação percentual exige linha de base estritamente positiva; evita inversão de sinal em medidas negativas (ex.: alcance em cm).
  return {n:pontos.length,media:media(valores),mediana,min:ordenados[0],max:ordenados.at(-1)??null,diferenca,percentual:diferenca===null||a<=0?null:diferenca/a*100,comparavel};
}
module.exports={serie,analisar,superadas,sessoesAtivas};
