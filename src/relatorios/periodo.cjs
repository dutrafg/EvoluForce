// @ts-check
'use strict';
const {dataBr,rotuloPeriodo}=require('../nucleo/usabilidade.cjs');
const {lerSerie,medida,resumoRecente,resumoAcumulado}=require('../longitudinal/leitura.cjs');
const {indicadorExperimental}=require('../sessoes/liberacao.cjs');
const {gerar}=require('./render-pdf.cjs');
const LIMITE_LINHAS_PDF=10000;
/** @typedef {{id?:string,nome:string,unidade:string,pontos:Parameters<typeof lerSerie>[0],semMedida:number,total:number}} IndicadorPeriodo */

/** Prepara seções únicas para a prévia e o PDF; cada série conserva a própria unidade.
 * @param {string} nome @param {string} inicio @param {string} fim @param {IndicadorPeriodo[]} blocos
 * @param {boolean} executivo @param {string} profissional @param {{id:string,nascimento:string}} [identidade] */
function planoPeriodo(nome,inicio,fim,blocos,executivo,profissional,identidade){
  const totalLinhas=blocos.reduce((n,b)=>n+b.pontos.length,0);
  if(!executivo&&totalLinhas>LIMITE_LINHAS_PDF)throw Error('O PDF técnico excede 10.000 linhas de histórico. Reduza o período ou selecione o formato executivo. Nenhuma medição será omitida.');
  /** @type {import('./render-pdf.cjs').SecaoPdf[]} */
  const secoes=[{titulo:'Identificação e período',linhas:['Avaliado: '+nome,...(identidade?['Identificação do avaliado: '+identidade.id,'Nascimento: '+dataBr(identidade.nascimento)]:[]),'Avaliador: '+(profissional||'Não informado'),
    'Período: '+rotuloPeriodo(inicio,fim)]}];
  for(const b of blocos){
    const r=lerSerie(b.pontos),f=(/** @type {number|null} */ v)=>medida(v,b.unidade);
    const linhas=['n: '+r.geral.n,'Comparação mais recente: '+resumoRecente(r,b.unidade),'Evolução acumulada: '+resumoAcumulado(r,b.unidade),
      'Cobertura: '+b.semMedida+' de '+b.total+' avaliações vigentes sem este indicador.'];
    if(indicadorExperimental(b.id))linhas.unshift('Medidas registradas pelo visor, sem interpretação diagnóstica.');
    if(b.pontos.length&&!r.geral.comparavel)linhas.push('Métodos incompatíveis no período: sem gráfico e sem agregação conjunta.');
    if(r.geral.comparavel){
      linhas.push('Mediana: '+f(r.geral.mediana));
      if(!executivo)linhas.push('Média: '+f(r.geral.media)+' | Mínimo: '+f(r.geral.min)+' | Máximo: '+f(r.geral.max),
        'Q1: '+f(r.d.q1)+' | Q3: '+f(r.d.q3)+' | Desvio-padrão: '+f(r.d.desvio)+' | Amplitude: '+f(r.d.amplitude));
    }
    // Rótulos locais distinguem a origem sem colocar UUIDs técnicos em cada linha.
    const origens=new Map();
    for(const p of b.pontos)if(!origens.has(p.origem))origens.set(p.origem,origens.size+1);
    if(!executivo){
      if(b.id)linhas.push('Indicador no catálogo: '+b.id+'.');
      if(b.pontos.length)linhas.push('Conjuntos de protocolo/equipamento/condições: '+origens.size+'.');
    }
    const tabela=!executivo&&b.pontos.length?{cabecalho:['Data','Resultado','Método'],pesos:[.30,.45,.25],
      linhas:b.pontos.map(p=>[dataBr(p.data),p.valor.toLocaleString('pt-BR',{maximumFractionDigits:20})+' '+b.unidade,'Grupo '+origens.get(p.origem)])}:undefined;
    secoes.push({titulo:b.nome.replace(/ experimental/gi,'')+' ('+b.unidade+')',linhas,
      serieTemporal:!executivo&&r.geral.comparavel?{pontos:b.pontos,unidade:b.unidade}:undefined,tabela});
  }
  secoes.push({titulo:'Leitura dos resultados',linhas:['As diferenças são descritivas, não classificação clínica.',
    ...(executivo?['O relatório técnico inclui o histórico de medições.']:['Métodos numerados são locais a cada indicador. Q1 e Q3 por interpolação linear; desvio-padrão amostral.'])]});
  return {titulo:'Evolução e Estatística · '+(executivo?'Executivo':'Técnico'),subtitulo:nome,compacto:true,rodape:'EvoluForce',secoes};
}

/** Exporta o plano apresentado na prévia sem recalcular sua seleção.
 * @param {ReturnType<typeof planoPeriodo>} plano @param {Parameters<typeof gerar>[1]} perfil */
function exportarPeriodo(plano,perfil){return gerar(plano,perfil);}
module.exports={planoPeriodo,exportarPeriodo,LIMITE_LINHAS_PDF};
