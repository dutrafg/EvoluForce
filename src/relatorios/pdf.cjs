// @ts-check
'use strict';
const {dataBr,rotuloPeriodo}=require('../nucleo/usabilidade.cjs');
const {conferir,atipicos}=require('../funcional/conferencia.cjs');
const {hojeCivil}=require('../nucleo/data-coleta.cjs');
const {TESTES,classificacaoSft}=require('../funcional/protocolos.cjs');
const {vo2Cooper}=require('../cientifico/motor.cjs');
const {idadeEm,exigir}=require('../nucleo/contratos.cjs');
const {resumo}=require('../muscular/preensao.cjs');
const {compararLados,linhasBilaterais}=require('../muscular/bilateral.cjs');
const {linhasSft}=require('../funcional/sft-normas.cjs');
const {analisar}=require('../longitudinal/motor.cjs');
const {temForcaInferiorExperimental,AVISO_EXPERIMENTAL}=require('../sessoes/liberacao.cjs');
const {gerar}=require('./render-pdf.cjs');
/** Compõe conteúdo do relatório diretamente da sessão e pessoa.
 * @param {{id?:string,dados:ReturnType<typeof import("../avaliados/cadastro.cjs").cadastro>}} pessoa @param {{id:string,dados:ReturnType<typeof import("../sessoes/contrato.cjs").sessao>}} sessao @param {boolean} executivo @param {string} profissional @param {boolean} [superada] */
function linhasRelatorio(pessoa,sessao,executivo,profissional='',superada=false){
  const s=sessao.dados,p=pessoa.dados;
  // Impede a composição de um PDF com identificação de outra pessoa.
  exigir(pessoa.id===undefined||pessoa.id===s.avaliadoId,'VINCULO','O avaliado não corresponde à sessão.');
  const linhas=['EVOLUFORCE 2.0 | Relatório '+(executivo?'executivo':'completo'),'', 'Avaliado: '+p.nome,'Data: '+dataBr(s.data)+' | Idade: '+(p.nascimento?idadeEm(p.nascimento,s.data)+' anos':'Não informada'),'Profissional: '+(profissional||'Não informado'),'Estado: '+(superada?'superada — registro histórico, não vigente':s.data>hojeCivil()?'data futura — registro legado, fora da evolução':({concluida:'Concluída',rascunho:'Rascunho',anulada:'Anulada',descartada:'Descartada'}[/** @type {'concluida'|'rascunho'|'anulada'|'descartada'} */(s.estado)]||s.estado)),'Identificação do avaliado: '+s.avaliadoId,'Nascimento: '+dataBr(p.nascimento),'Tipo de avaliação: '+({funcional:'Funcional',combinada:'Combinada (Preensão + Funcional)',muscular:'Muscular',observacional:'Observacional',completa:'Completa'}[/** @type {'funcional'|'combinada'|'muscular'|'observacional'|'completa'} */(s.modelo)]||'Avaliação'),''];
  if(temForcaInferiorExperimental(s))linhas.push('Ressalva: '+AVISO_EXPERIMENTAL);
  for(const t of (s.modelo==='muscular'||s.modelo==='observacional'?[]:TESTES)){
    const v=s.resultados[t.id];
    if(executivo&&(v===null||v===undefined))continue;
    linhas.push(t.nome+': '+(v===null||v===undefined?'Não informado':v.toLocaleString('pt-BR',{maximumFractionDigits:20})+' '+t.unidade));
    if(!executivo&&conferir(t.id,v))linhas.push('Conferência de digitação: '+(s.atipicosConfirmados?.includes(t.id)?'valor confirmado.':'valor atípico não confirmado no registro.'));
  }
  const estimativa=vo2Cooper(s.resultados['cooper-12min-v1']??null);
  if(estimativa&&!conferir('cooper-12min-v1',s.resultados['cooper-12min-v1']))linhas.push('VO2máx estimado: '+estimativa.valor.toFixed(2).replace('.',',')+' '+estimativa.unidade,'Estimativa indireta, dependente do protocolo.');
  for(const t of s.muscular??[]){
    const r=resumo(t),fmt=(/** @type {number|null} */ v)=>v===null?'Não informado':v.toFixed(1).replace('.',',')+' kg (visor)';
    linhas.push((t.tipo==='suspensao'?'Força inferior experimental — ':'Preensão palmar — ')+t.lado,'Pico: '+fmt(r.pico)+' | Média: '+fmt(r.media)+' | n: '+r.n,'Equipamento: '+(t.equipamento?t.equipamento.nome+' / '+t.equipamento.modelo+' / '+t.equipamento.edicao:'Não informado (registro manual)'),'Ajuste: '+(t.ajuste||'Não informado')+' | Posição: '+t.posicao,'Protocolo provisório; sem classificação normativa.');
    if(t.protocolo.includes('-manual-'))linhas.push('Registro manual; capacidade e resolução do instrumento não verificadas.');
    if(t.tipo==='suspensao')linhas.push('Movimento: '+t.movimento+' | Grupo muscular: '+t.grupo,'Leitura experimental do visor; método e equipamento não validados.');
    else linhas.push('Dominância: '+t.dominancia);
    if(!executivo)for(const [i,a] of t.tentativas.entries())linhas.push('Tentativa '+(i+1)+': '+fmt(a.valor)+(a.interrompida?' (interrompida; excluída do cálculo)':'')+' | Descanso: '+(a.descanso??'Não informado')+' s | Desconforto: '+(a.desconforto||'Não informado'));
  }
  if(s.muscular?.some(t=>t.tipo==='preensao'))linhas.push(...linhasBilaterais(compararLados(s.muscular)));
  if(['funcional','combinada','completa'].includes(s.modelo))linhas.push(...(s.sftReferencia?linhasSft(s.resultados,s.sftReferencia):[classificacaoSft().texto]));
  if(atipicos(s.resultados).length)linhas.push('Atenção: há medidas fora da faixa de conferência de digitação; não se trata de classificação clínica.');
  linhas.push('','Observações: '+(s.observacoes||'Não informado'),'Parecer: '+(s.parecer||'Não informado'));
  if(s.revisaoDe)linhas.push('Revisão de: '+s.revisaoDe,'Motivo da revisão: '+s.motivoRevisao);
  if(!executivo){if(s.equipamento)linhas.push('Equipamento: '+s.equipamento.nome,'Edição do equipamento: '+s.equipamento.edicao);linhas.push('Sessão: '+sessao.id);}
  return linhas;
}
/** Compõe o relatório de período a partir da mesma série usada em Resultados.
 * @param {{dados:{nome:string}}} pessoa @param {{nome:string,unidade:string}} indicador
 * @param {{data:string,valor:number,origem:string}[]} pontos
 * @param {string} inicio @param {string} fim @param {string} profissional */
function relatorioPeriodo(pessoa,indicador,pontos,inicio,fim,profissional){
  const a=analisar(pontos),fmt=(/** @type {number|null} */ v)=>v===null?'Não disponível':v.toLocaleString('pt-BR',{maximumFractionDigits:2});
  const linhas=['Relatório de evolução e estatística','Avaliado: '+pessoa.dados.nome,'Profissional: '+(profissional||'Não informado'),'Indicador: '+indicador.nome+' ('+indicador.unidade+')','Período: '+rotuloPeriodo(inicio,fim),'n: '+a.n,'Diferença: '+fmt(a.diferenca)+' | Percentual: '+fmt(a.percentual)+(a.percentual===null?'':'%'),'Média: '+fmt(a.media)+' | Mediana: '+fmt(a.mediana)+' | Mínimo: '+fmt(a.min)+' | Máximo: '+fmt(a.max),...(a.comparavel?[]:['Métodos incompatíveis; agregação bloqueada.']),...pontos.map(p=>p.data+' | '+fmt(p.valor)+' '+indicador.unidade)];
  return {linhas,grafico:a.comparavel?{pontos,unidade:indicador.unidade}:undefined};
}
/** Adapta o conteúdo Beta.1 ao estilo aprovado HOM35, sem transportar fórmulas antigas.
 * @param {string[]} linhas @param {{pontos:{data:string,valor:number}[],unidade:string}} [grafico] @param {ReturnType<typeof import('../preferencias/profissional.cjs').perfilPdf>} [perfil] */
function gerarPdf(linhas,grafico,perfil){
  /** @type {import('./render-pdf.cjs').SecaoPdf[]} */ const secoes=[];
  const sessao=linhas[0]?.startsWith('EVOLUFORCE 2.0 | Relatório ');
  const periodo=linhas[0]==='Relatório de evolução e estatística';
  const nome=linhas.find(l=>l.startsWith('Avaliado: '))?.slice(10)||'';
  const profissional=linhas.find(l=>l.startsWith('Profissional: '))?.slice(14)||'';
  const identificacao=linhas.filter(l=>/^(Data: |Estado: |Nascimento: |Tipo de avaliação: |Ressalva: |Indicador: |Período: )/.test(l));
  const tipo=linhas.find(l=>l.startsWith('Tipo de avaliação: '))?.slice(19).toLowerCase()||'física';
  const titulo=sessao?('Relatório de avaliação '+tipo+(linhas[0].endsWith('executivo')?' — Executivo':' — Técnico')):periodo?'Relatório de evolução e estatística':'Relatório EvoluForce';
  if(identificacao.length)secoes.push({titulo:'Identificação da avaliação',linhas:identificacao});
  /** @type {string[]} */ let grupo=[];
  /** @type {string[][]} */ let tabela=[];
  let secao='Resultados da avaliação';
  /** Finaliza somente seções com conteúdo, ordenando resultados como no HOM35. */
  function fechar(){
    if(grupo.length||tabela.length)secoes.push({titulo:secao,linhas:grupo,...(tabela.length?{tabela:{cabecalho:['Teste / Informação','Resultado'],pesos:[.65,.35],linhas:tabela}}:{})});
    grupo=[];tabela=[];
  }
  if(periodo){
    const detalhes=linhas.filter(l=>/^(n: |Diferença: |Média: |Métodos incompatíveis)/.test(l));
    secoes.push({titulo:'Indicadores de evolução',linhas:detalhes,...(grafico?{serieTemporal:grafico}:{})});
    const resultados=linhas.filter(l=>/^\d{4}-\d{2}-\d{2} \| /.test(l)).map(l=>l.split(' | '));
    if(resultados.length)secoes.push({titulo:'Histórico de resultados',linhas:[],tabela:{cabecalho:['Data','Resultado'],pesos:[.45,.55],linhas:resultados}});
  }else if(sessao){
    for(const l of linhas.slice(1)){
      if(!l||/^(Avaliado: |Data: |Nascimento: |Tipo de avaliação: |Ressalva: |Profissional: |Estado: |Identificação do avaliado: |Sessão: )/.test(l)) continue;
      const teste=TESTES.find(t=>l.startsWith(t.nome+': '));
      if(teste){if(secao!=='Resultados funcionais'){fechar();secao='Resultados funcionais';}tabela.push([teste.nome,l.slice(teste.nome.length+2)]);continue;}
      if(l.startsWith('Protocolo: ')&&tabela.length){tabela[tabela.length-1][0]+='\n'+l;continue;}
      if(/^(Preensão palmar — |Força inferior experimental — )/.test(l)){fechar();secao=l;continue;}
      if(l.startsWith('Observações: ')){fechar();secao='Observações e parecer';}
      if(l.startsWith('Revisão de: ')){fechar();secao='Histórico da edição';}
      grupo.push(l);
    }
    fechar();
    const rastreio=linhas.filter(l=>/^(Identificação do avaliado: |Sessão: )/.test(l));
    if(rastreio.length)secoes.push({titulo:'Rastreabilidade',linhas:rastreio});
  }else secoes.push({titulo:'Informações',linhas});
  return gerar({titulo,subtitulo:nome||'EvoluForce 2.0',compacto:true,rodape:'EvoluForce',secoes},perfil||{nome:profissional,cref:'',estabelecimento:'EVOLUFORCE',contato:'',cor:'#17568c',logo:''});
}
/** CSV com escape de aspas e proteção contra fórmulas em planilhas.
 * @param {string[]} linhas */
function csv(linhas){return '\ufeff'+linhas.map(l=>'"'+(/^[=+\-@\t\r]/.test(l)?"'"+l:l).replaceAll('"','""')+'"').join('\r\n');}
module.exports={linhasRelatorio,relatorioPeriodo,gerarPdf,csv};
