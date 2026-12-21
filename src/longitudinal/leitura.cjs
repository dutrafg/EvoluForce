// @ts-check
'use strict';
const {analisar,sessoesAtivas}=require('./motor.cjs');
const {dataBr,dispersao}=require('../nucleo/usabilidade.cjs');

/** Mede cobertura por avaliação, não por quantidade de medidas do mesmo dia.
 * A vigência é resolvida antes de aplicar datas, inclusive para revisões fora do recorte.
 * @param {{id:string,excluido:boolean,dados:{avaliadoId:string,data:string,estado:string,revisaoDe?:string|null}}[]} sessoes
 * @param {{sessaoId:string}[]} pontos @param {string} id @param {string} inicio @param {string} fim */
function cobertura(sessoes,pontos,id,inicio,fim){
  const daPessoa=sessoes.filter(s=>s.dados.avaliadoId===id);
  const noPeriodo=(/** @type {{dados:{data:string}}} */ s)=>(!inicio||s.dados.data>=inicio)&&(!fim||s.dados.data<=fim);
  const medidas=new Set(pontos.map(p=>p.sessaoId));
  const vigentes=sessoesAtivas(daPessoa).filter(noPeriodo);
  const comMedida=vigentes.filter(s=>medidas.has(s.id)).length;
  return {total:vigentes.length,comMedida,semMedida:vigentes.length-comMedida,
    rascunhos:daPessoa.filter(s=>!s.excluido&&s.dados.estado==='rascunho'&&noPeriodo(s)).length};
}

/** Compara os dois dias mais recentes, sem escolher arbitrariamente leituras do mesmo dia.
 * Leituras antigas incompatíveis ainda bloqueiam a agregação e o gráfico do período inteiro.
 * @param {{data:string,valor:number,origem:string}[]} pontos */
function lerSerie(pontos){
  const geral=analisar(pontos),d=dispersao(pontos);
  const datas=[...new Set(pontos.map(p=>p.data))].sort();
  const anterior=datas.at(-2),atual=datas.at(-1);
  const recentes=anterior&&atual?pontos.filter(p=>p.data===anterior||p.data===atual):[];
  const par=analisar(recentes);
  const motivo=!pontos.length?'Nenhuma medição válida no período.':!anterior?'A comparação precisa de medições em duas datas distintas.':
    !par.comparavel?'Protocolo, equipamento ou condições de coleta incompatíveis entre as duas datas.':
    par.diferenca===null?'Há leituras diferentes no mesmo dia, sem uma ordem confiável para comparar.':'';
  return {geral,d,anterior,atual,par,motivo,primeira:datas[0]};
}

/** Formata resultados em PT-BR sem converter ausência em zero.
 * @param {number|null} valor @param {string} [unidade] @param {boolean} [sinal] */
function medida(valor,unidade='',sinal=false){
  if(valor===null)return 'Não disponível';
  const texto=(sinal&&valor>0?'+':'')+valor.toLocaleString('pt-BR',{maximumFractionDigits:2});
  return texto+(unidade==='%'?'%':unidade?' '+unidade:'');
}

/** Explica a comparação recente de forma idêntica na tela e no PDF.
 * @param {ReturnType<typeof lerSerie>} r @param {string} unidade */
function resumoRecente(r,unidade){
  if(r.motivo)return 'Não comparável: '+r.motivo;
  return dataBr(r.anterior)+' → '+dataBr(r.atual)+': '+medida(r.par.diferenca,unidade,true)+
    (r.par.percentual===null?' (sem percentual: a referência não é positiva).':' ('+medida(r.par.percentual,'%',true)+').');
}
/** Compara extremos do intervalo sem misturar métodos nem datas ambíguas.
 * @param {ReturnType<typeof lerSerie>} r @param {string} unidade */
function resumoAcumulado(r,unidade){
  if(!r.geral.n)return 'Sem medições.';
  if(!r.geral.comparavel)return 'Métodos incompatíveis no intervalo.';
  if(r.geral.diferenca===null)return 'Não comparável: são necessárias duas datas distintas sem valores extremos ambíguos.';
  return dataBr(r.primeira)+' → '+dataBr(r.atual)+': '+medida(r.geral.diferenca,unidade,true)+(r.geral.percentual===null?' (sem percentual: referência não positiva).':' ('+medida(r.geral.percentual,'%',true)+').');
}
module.exports={cobertura,lerSerie,medida,resumoRecente,resumoAcumulado};
