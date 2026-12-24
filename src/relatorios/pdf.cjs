// @ts-check
'use strict';
const {dataBr,rotuloPeriodo}=require('../nucleo/usabilidade.cjs');
const {conferir,atipicos}=require('../funcional/conferencia.cjs');
const {hojeCivil}=require('../nucleo/data-coleta.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {vo2Cooper}=require('../cientifico/motor.cjs');
const {idadeEm,exigir}=require('../nucleo/contratos.cjs');
const {resumo}=require('../muscular/preensao.cjs');
const {analisar}=require('../longitudinal/motor.cjs');
const {gerar}=require('./render-pdf.cjs');
const {COR_RELATORIO}=require('../preferencias/identidade-visual.cjs');
const {testesDoModelo,rotuloModelo}=require('../sessoes/modelos.cjs');
const {classificarResultado,FONTE_SFT,FONTE_COOPER}=require('../funcional/classificacao.cjs');
/** Compõe conteúdo do relatório diretamente da sessão e pessoa.
 * @param {{id?:string,dados:ReturnType<typeof import("../avaliados/cadastro.cjs").cadastro>}} pessoa @param {{id:string,dados:ReturnType<typeof import("../sessoes/contrato.cjs").sessao>}} sessao @param {boolean} executivo @param {string} profissional @param {boolean} [superada] */
function linhasRelatorio(pessoa,sessao,executivo,profissional='',superada=false){
  const s=sessao.dados,p=pessoa.dados;
  // Impede a composição de um PDF com identificação de outra pessoa.
  exigir(pessoa.id===undefined||pessoa.id===s.avaliadoId,'VINCULO','O avaliado não corresponde à sessão.');
  const idadeCadastro=p.nascimento&&p.nascimento<=s.data?idadeEm(p.nascimento,s.data):null,idade=s.classificacaoReferencia?s.classificacaoReferencia.idade:idadeCadastro,categoria=s.classificacaoReferencia?s.classificacaoReferencia.categoria:p.categoria;
  const linhas=['EVOLUFORCE 2.0 | Relatório '+(executivo?'executivo':'completo'),'', 'Avaliado: '+p.nome,'Data: '+dataBr(s.data)+' | Idade: '+(idade===null?'Não informada':idade+' anos'),'Avaliador: '+(profissional||'Não informado'),'Estado: '+(superada?'superada — registro histórico, não vigente':s.data>hojeCivil()?'data futura — registro legado, fora da evolução':({concluida:'Concluída',rascunho:'Rascunho',anulada:'Anulada',descartada:'Descartada'}[/** @type {'concluida'|'rascunho'|'anulada'|'descartada'} */(s.estado)]||s.estado)),'Identificação do avaliado: '+s.avaliadoId,'Nascimento: '+dataBr(p.nascimento),'Tipo de avaliação: '+(rotuloModelo(s.modelo)),''];
  for(const t of testesDoModelo(s.modelo)){
    const v=s.resultados[t.id];
    if(executivo&&(v===null||v===undefined))continue;
    const classe=v==null||conferir(t.id,v)?null:classificarResultado(t.id,v,idade,categoria);
    linhas.push(t.nome+': '+(v===null||v===undefined?'Não informado':v.toLocaleString('pt-BR',{maximumFractionDigits:20})+' '+t.unidade)+' | Classificação: '+(classe||'Não disponível'));
    if(!executivo&&conferir(t.id,v))linhas.push('Conferência de digitação: '+(s.atipicosConfirmados?.includes(t.id)?'valor confirmado.':'valor atípico não confirmado no registro.'));
  }
  if(testesDoModelo(s.modelo).some(t=>t.id.startsWith('sft-')&&s.resultados[t.id]!=null))linhas.push(FONTE_SFT,'Referência SFT pressupõe execução padronizada (flexão de antebraço: 5 lb mulheres, 8 lb homens; caminhada em percurso padrão).');
  if(s.resultados['cooper-12min-v1']!=null)linhas.push(FONTE_COOPER);
  if(!s.classificacaoReferencia&&testesDoModelo(s.modelo).some(t=>s.resultados[t.id]!=null))linhas.push('Registro anterior: referência calculada com a idade na data e categoria do cadastro disponível.');
  const estimativa=vo2Cooper(s.resultados['cooper-12min-v1']??null);
  if(estimativa&&!conferir('cooper-12min-v1',s.resultados['cooper-12min-v1']))linhas.push('VO2máx estimado: '+estimativa.valor.toFixed(2).replace('.',',')+' '+estimativa.unidade,'Estimativa indireta, dependente do protocolo.');
  for(const t of s.muscular??[]){
    const r=resumo(t),fmt=(/** @type {number|null} */ v)=>v===null?'Não informado':v.toFixed(1).replace('.',',')+' kg (visor)';
    linhas.push((t.tipo==='suspensao'?'Força inferior — ':'Preensão palmar — ')+t.lado,t.naoRealizado?'Estado do teste: Não realizado — sem resultado válido.':'Pico: '+fmt(r.pico)+' | Média: '+fmt(r.media)+' | n: '+r.n,'Equipamento: '+(t.equipamento?t.equipamento.nome+' / '+t.equipamento.modelo+' / '+t.equipamento.edicao:'Não informado'),(t.tipo==='suspensao'?'Ajuste do aparelho: ':'Ajuste: ')+(t.ajuste||'Não informado')+' | Posição: '+(t.posicao||'Não informado'));
    if(t.tipo==='suspensao')linhas.push('Movimento: '+(t.movimento||'Não informado')+' | Grupo muscular: '+(t.grupo||'Não informado'));
    else linhas.push('Dominância: '+({'direita':'Direita','esquerda':'Esquerda','ambidestra':'Ambidestra','nao-informada':'Não informada'}[String(t.dominancia)]||'Não informada'));
    if(!executivo)for(const [i,a] of t.tentativas.entries())linhas.push('Tentativa '+(i+1)+': '+fmt(a.valor)+(a.interrompida?' (interrompida; excluída do cálculo)':'')+' | Descanso: '+(a.descanso===null?'Não informado':a.descanso+' s')+' | Desconforto: '+(a.desconforto||'Não informado'));
  }
  if(s.muscular?.some(t=>t.naoRealizado))linhas.push('Avaliação muscular parcial: os testes não realizados não entram nos cálculos nem na evolução.');
  if(atipicos(s.resultados).length)linhas.push('Atenção: há medidas fora da faixa de conferência de digitação; não se trata de classificação clínica.');
  linhas.push('','Observações: '+(s.observacoes||'Não informado'),'Parecer: '+(s.parecer||'Não informado'));
  if(s.muscular?.length)linhas.push('Medidas de força apresentadas como resultados registrados, sem interpretação diagnóstica.');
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
  const linhas=['Relatório de evolução e estatística','Avaliado: '+pessoa.dados.nome,'Avaliador: '+(profissional||'Não informado'),'Indicador: '+indicador.nome.replace(/ experimental/gi,'')+' ('+indicador.unidade+')','Período: '+rotuloPeriodo(inicio,fim),'n: '+a.n,'Diferença: '+fmt(a.diferenca)+' | Percentual: '+fmt(a.percentual)+(a.percentual===null?'':'%'),'Média: '+fmt(a.media)+' | Mediana: '+fmt(a.mediana)+' | Mínimo: '+fmt(a.min)+' | Máximo: '+fmt(a.max),...(a.comparavel?[]:['Métodos incompatíveis; agregação bloqueada.']),...pontos.map(p=>p.data+' | '+fmt(p.valor)+' '+indicador.unidade)];
  return {linhas,grafico:a.comparavel?{pontos,unidade:indicador.unidade}:undefined};
}
/** Adapta o conteúdo Beta.1 ao estilo aprovado HOM35, sem transportar fórmulas antigas.
 * @param {string[]} linhas @param {{pontos:{data:string,valor:number}[],unidade:string}} [grafico] */
function modeloRelatorio(linhas,grafico){
  /** @type {import('./render-pdf.cjs').SecaoPdf[]} */ const secoes=[];
  const sessao=linhas[0]?.startsWith('EVOLUFORCE 2.0 | Relatório ');
  const periodo=linhas[0]==='Relatório de evolução e estatística';
  const nome=linhas.find(l=>l.startsWith('Avaliado: '))?.slice(10)||'';
  const profissional=linhas.find(l=>l.startsWith('Avaliador: '))?.slice(11)||linhas.find(l=>l.startsWith('Profissional: '))?.slice(14)||'';
  const identificacao=linhas.filter(l=>/^(Data: |Estado: |Nascimento: |Tipo de avaliação: |Indicador: |Período: )/.test(l));
  const tipo=linhas.find(l=>l.startsWith('Tipo de avaliação: '))?.slice(19).toLowerCase()||'física';
  const titulo=sessao?('Relatório de avaliação '+tipo+(linhas[0].endsWith('executivo')?' — Executivo':' — Técnico')):periodo?'Relatório de evolução e estatística':'Relatório EvoluForce';
  if(identificacao.length)secoes.push({titulo:'Identificação da avaliação',linhas:identificacao});
  /** @type {string[]} */ let grupo=[];
  /** @type {string[][]} */ let tabela=[];
  let secao='Resultados da avaliação';
  /** Finaliza somente seções com conteúdo, ordenando resultados como no HOM35. */
  function fechar(){
    if(grupo.length||tabela.length)secoes.push({titulo:secao,linhas:grupo,...(tabela.length?{tabela:{cabecalho:['Teste / Informação','Resultado','Classificação'],pesos:[.49,.23,.28],linhas:tabela}}:{})});
    grupo=[];tabela=[];
  }
  if(periodo){
    const detalhes=linhas.filter(l=>/^(n: |Diferença: |Média: |Métodos incompatíveis)/.test(l));
    secoes.push({titulo:'Indicadores de evolução',linhas:detalhes,...(grafico?{serieTemporal:grafico}:{})});
    const resultados=linhas.filter(l=>/^\d{4}-\d{2}-\d{2} \| /.test(l)).map(l=>l.split(' | '));
    if(resultados.length)secoes.push({titulo:'Histórico de resultados',linhas:[],tabela:{cabecalho:['Data','Resultado'],pesos:[.45,.55],linhas:resultados}});
  }else if(sessao){
    for(const l of linhas.slice(1)){
      if(!l||/^(Avaliado: |Data: |Nascimento: |Tipo de avaliação: |Avaliador: |Profissional: |Estado: |Identificação do avaliado: |Sessão: )/.test(l)) continue;
      const teste=TESTES.find(t=>l.startsWith(t.nome+': '));
      if(teste){if(secao!=='Resultados funcionais'){fechar();secao='Resultados funcionais';}{const [valor,classe]=l.slice(teste.nome.length+2).split(' | Classificação: ');tabela.push([teste.nome,valor,classe||'Não disponível']);};continue;}
      if(l.startsWith('Protocolo: ')&&tabela.length){tabela[tabela.length-1][0]+='\n'+l;continue;}
      if(/^(Preensão palmar — |Força inferior — )/.test(l)){fechar();secao=l;continue;}
      if(l.startsWith('Observações: ')){fechar();secao='Observações e parecer';}
      if(l.startsWith('Revisão de: ')){fechar();secao='Histórico da edição';}
      grupo.push(l);
    }
    fechar();
    const rastreio=linhas.filter(l=>/^(Identificação do avaliado: |Sessão: )/.test(l));
    if(rastreio.length)secoes.push({titulo:'Rastreabilidade',linhas:rastreio});
  }else secoes.push({titulo:'Informações',linhas});
  return {titulo,subtitulo:nome||'EvoluForce 2.0',compacto:true,rodape:'EvoluForce',secoes,profissional};
}
/** Renderiza o mesmo modelo de seções usado na visualização, com rastreabilidade no PDF.
 * @param {string[]} linhas @param {{pontos:{data:string,valor:number}[],unidade:string}} [grafico] @param {ReturnType<typeof import('../preferencias/profissional.cjs').perfilPdf>} [perfil] */
function gerarPdf(linhas,grafico,perfil){
  const {profissional,...modelo}=modeloRelatorio(linhas,grafico);
  return gerar(modelo,perfil||{nome:profissional,cref:'',estabelecimento:'EVOLUFORCE',contato:'',cor:COR_RELATORIO,logo:''});
}
/** CSV com escape de aspas e proteção contra fórmulas em planilhas.
 * @param {string[]} linhas */
function csv(linhas){return '\ufeff'+linhas.map(l=>'"'+(/^[=+\-@\t\r]/.test(l)?"'"+l:l).replaceAll('"','""')+'"').join('\r\n');}
/** CSV tabular: números permanecem numéricos; textos externos são protegidos contra fórmulas.
 * @param {{id?:string,dados:{nome:string}}} pessoa @param {{id:string,dados:ReturnType<typeof import('../sessoes/contrato.cjs').sessao>}} registro @param {string} [estado] */
function csvSessao(pessoa,registro,estado=registro.dados.estado){
  const s=registro.dados;exigir(!pessoa.id||pessoa.id===s.avaliadoId,'VINCULO','O avaliado não corresponde à sessão.');
  /** @type {(string|number|null)[][]} */ const linhas=[['Avaliado','ID da avaliação','Data','Tipo','Teste','Lado','Tentativa','Valor','Unidade','Estado','Equipamento','Interrompida','Observações']];
  /** @param {string} teste @param {string} lado @param {number|null} tentativa @param {number|null} valor @param {string} unidade @param {string} eq @param {string} interrupcao */
  function linha(teste,lado,tentativa,valor,unidade,eq,interrupcao){linhas.push([pessoa.dados.nome,registro.id,s.data,s.modelo,teste,lado,tentativa,valor,unidade,estado,eq,interrupcao,s.observacoes]);}
  for(const t of TESTES){const v=s.resultados[t.id];if(typeof v==='number')linha(t.nome,'',null,v,t.unidade,s.equipamento?.nome||'Não informado','');}
  for(const t of s.muscular??[]){
    const nome=t.tipo==='preensao'?'Preensão palmar':'Força inferior';
    if(t.naoRealizado)linha(nome+' — Não realizado',t.lado,null,null,'kg (visor)',t.equipamento?.nome||'Não informado','');
    for(const [i,a] of t.tentativas.entries())if(a.valor!==null)linha(nome+(t.naoRealizado?' — Não realizado':''),t.lado,i+1,a.valor,'kg (visor)',t.equipamento?.nome||'Não informado',a.interrompida?'Sim':'Não');
  }
  if(linhas.length===1)linha('Observação','',null,null,'','','');
  // Ponto e vírgula e decimal com vírgula são adequados a planilhas PT-BR.
  return '\ufeff'+linhas.map(l=>l.map(v=>typeof v==='number'?String(v).replace('.',','):'"'+String(v??'').replace(/^(?=\s*[=+\-@]|[\t\r\n])/,"'").replaceAll('"','""')+'"').join(';')).join('\r\n');
}
/** Exporta o histórico individual em tabela, incluindo situação de cada registro.
 * @param {{id?:string,dados:{nome:string}}} pessoa @param {{id:string,dados:ReturnType<typeof import('../sessoes/contrato.cjs').sessao>}[]} registros */
function csvHistorico(pessoa,registros){
  if(!registros.length)return '';
  const superadas=require('../longitudinal/motor.cjs').superadas(registros.map(r=>({...r,excluido:false})));
  return registros.map((r,i)=>{const c=csvSessao(pessoa,r,superadas.has(r.id)?'superada':r.dados.estado);return i?c.slice(c.indexOf('\r\n')+2):c;}).join('\r\n');
}
module.exports={linhasRelatorio,relatorioPeriodo,modeloRelatorio,gerarPdf,csv,csvSessao,csvHistorico};
