// @ts-check
'use strict';
const {gerar}=require('../relatorios/render-pdf.cjs');
const {analisar,resumo,semanas}=require('./motor.cjs');
const {dataBr}=require('../nucleo/usabilidade.cjs');
const {hojeCivil}=require('../nucleo/data-coleta.cjs');
/** @param {number|null} n */
const kg=n=>n===null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:2})+' kg';
/** Relatório local baseado nos mesmos registros e filtros da tela. @param {string} nome @param {string} inicio @param {string} fim @param {import('./motor.cjs').RegistroTreino[]} registros @param {import('./motor.cjs').RegistroTreino[]} catalogo @param {string} parecer @param {boolean} historico @param {Parameters<typeof gerar>[1]} perfil */
function pdfTreino(nome,inicio,fim,registros,catalogo,parecer,historico,perfil){
  if(historico&&registros.length>10000)throw Error('Reduza o período ou desmarque o histórico detalhado (limite de 10.000 registros).');
  const ex=analisar(registros,catalogo),r=resumo(registros,ex),w=semanas(catalogo,hojeCivil()),maxSemana=Math.max(1,...w.map(x=>x.volume));
  /** @type {import('../relatorios/render-pdf.cjs').SecaoPdf[]} */
  const secoes=[{titulo:'Identificação e período',linhas:['Avaliado: '+nome,'Período: '+(inicio==='1900-01-01'?'Todo o histórico até '+dataBr(fim):dataBr(inicio)+' a '+dataBr(fim)),'Carga externa de treinamento, independente das avaliações musculares.']},
    {titulo:'Resumo do treinamento',linhas:['Registros: '+r.registros+' | Dias com registro: '+r.dias,'Séries: '+r.series+' | Repetições: '+r.repeticoes+' | Volume externo: '+kg(r.volume),'Exercícios no período: '+r.exercicios+' | Progressões de recorde: '+r.progressoes]},
    {titulo:'Séries por grupo muscular',linhas:['Distribuição percentual por séries; valores absolutos em cada rótulo.'],barras:r.grupos.map(g=>({rotulo:g.grupo+' · '+g.series+' séries',valor:r.series?g.series/r.series*100:0}))},
    {titulo:'Volume semanal',linhas:['Últimas oito semanas até hoje, independente do filtro de período. Barras relativas à maior semana; carga absoluta indicada.'],barras:w.map(x=>({rotulo:dataBr(x.data)+' · '+kg(x.volume),valor:x.volume/maxSemana*100}))},
    {titulo:'Exercícios, evolução e recordes',linhas:['1RM estimado por Epley para 1–12 repetições e carga positiva. Ausência não significa zero.'],tabela:{cabecalho:['Exercício / variante / grupo','Primeira → última','Δ carga / %','Recorde / 1RM','Situação'],pesos:[.29,.19,.16,.19,.17],linhas:ex.map(x=>[[x.nome,x.variante,x.grupo].filter(Boolean).join(' · '),kg(x.primeira)+' → '+kg(x.ultima),kg(x.delta)+' / '+(x.percentual===null?'—':x.percentual+'%'),kg(x.maiorCarga)+' / '+kg(x.maior1RM),!x.registros?'Sem registros':x.delta===null?'Uma data':x.delta===0?'Sem progressão':x.delta>0?'Progrediu':'Redução'])}}];
  if(historico)secoes.push({titulo:'Histórico detalhado',linhas:[],tabela:{cabecalho:['Data','Exercício / variante','Séries × reps','Carga','Volume'],pesos:[.16,.35,.17,.16,.16],linhas:registros.map(r=>[dataBr(r.dados.data),[r.dados.exercicio,r.dados.variante,r.dados.grupo].filter(Boolean).join(' · '),r.dados.series+' × '+r.dados.repeticoes,kg(r.dados.carga),kg(r.dados.volume)])}});
  if(parecer.trim())secoes.push({titulo:'Parecer do profissional',linhas:[parecer.trim()]});
  return gerar({titulo:'Estatística de treinamento',subtitulo:nome,compacto:true,rodape:'EvoluForce',secoes},perfil);
}
module.exports={pdfTreino};
