// @ts-check
'use strict';
const {estadoApp,profissional,profissionalPdf,hoje}=require('./contexto.cjs');
const {sessoesAtivas,serie}=require('../longitudinal/motor.cjs');
const {dataBr,periodoDias}=require('../nucleo/usabilidade.cjs');
const {card,vazio,botao,seletor,campo,el,avisar,mensagem}=require('./componentes.cjs');

const {seletorPesquisa}=require('./selecao.cjs');
const {ir}=require('./shell.cjs');
const {TESTES}=require('../funcional/protocolos.cjs');
const {INDICADORES}=require('../muscular/preensao.cjs');

const {baixar,limparDownloads}=require('./arquivos.cjs');
const {gerarPdf,linhasRelatorio}=require('../relatorios/pdf.cjs');
const {planoPeriodo,exportarPeriodo}=require('../relatorios/periodo.cjs');
const {temForcaInferiorExperimental,ROTULO_EXPERIMENTAL}=require('../sessoes/liberacao.cjs');
const {cobertura}=require('../longitudinal/leitura.cjs');

/** Central de PDF: seleção explícita de pessoa, formato, sessão ou período.
 * Usa somente sessões válidas e os mesmos motores dos atalhos já existentes. */
function relatorios(){
  const pessoas=estadoApp.repositorio.listar('avaliado').sort((a,b)=>a.dados.nome.localeCompare(b.dados.nome,'pt-BR')||a.id.localeCompare(b.id));
  let registros=estadoApp.repositorio.listarSessoes(''),sessoes=sessoesAtivas(registros);
  if(!pessoas.length)return require('./resultados.cjs').exemploResultados();
  const indicadores=[...TESTES,...INDICADORES],modelos={funcional:'Funcional',combinada:'Combinada (Preensão + Funcional)',muscular:'Muscular',completa:'Completa',observacional:'Observacional'};
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  const pessoa=seletorPesquisa('pdf-pessoa','Avaliado',pessoas.some(p=>p.id===estadoApp.pessoaId)?String(estadoApp.pessoaId):'',pessoas.map(p=>[p.id,p.dados.nome+' · '+dataBr(p.dados.nascimento)+sufixo(p)]),'Selecione o avaliado').elemento;
  const tipo=seletor('pdf-tipo','Tipo de relatório','completo',[['completo','Avaliação individual (técnico)'],['executivo','Avaliação individual (executivo)'],['periodo','Evolução e estatística por período']]);
  const pesquisaSessao=seletorPesquisa('pdf-sessao','Avaliação','',[],'Selecione uma avaliação'),seletorSessao=pesquisaSessao.elemento;
  const indicador=seletor('pdf-indicador','Indicador principal','',[['','Selecione um indicador'],...indicadores.map(t=>[t.id,t.nome])]);
  const granularidade=seletor('pdf-detalhe','Detalhamento do período','tecnico',[['tecnico','Técnico · com histórico'],['executivo','Executivo · resumo']]);
  const extras=el('details',{class:'largo detalhe-resultados'},el('summary',{},'Adicionar indicadores (opcional)'));
  const extraCampos=indicadores.map(t=>el('input',{type:'checkbox',name:'pdf-extra',value:t.id}));
  extras.append(el('div',{class:'checks-pdf'},...extraCampos.map((input,i)=>el('label',{class:'check-pdf'},input,indicadores[i].nome))));
  const inicio=campo('pdf-inicio','Início do período','','date'),fim=campo('pdf-fim','Fim do período','','date');
  const filtrosPeriodo=el('div',{class:'formgrade largo'},indicador,granularidade,inicio,fim,extras,el('div',{class:'linha largo'},...[30,90,180].map(d=>botao(d+' dias',()=>{const periodo=periodoDias(hoje(),d);/** @type {HTMLInputElement} */(inicio.querySelector('input')).value=periodo.inicio;/** @type {HTMLInputElement} */(fim.querySelector('input')).value=periodo.fim;atualizar();})),botao('Todo o histórico',()=>{/** @type {HTMLInputElement} */(inicio.querySelector('input')).value='';/** @type {HTMLInputElement} */(fim.querySelector('input')).value='';atualizar();})));
  const filtros=el('div',{class:'formgrade'},pessoa,tipo,seletorSessao,filtrosPeriodo);
  const previa=el('div',{class:'pilha previa-pdf'}),estado=el('p',{role:'status',class:'muted'});
  /** Obtém o valor de um filtro sem confiar no texto apresentado. @param {string} n */
  const ler=n=>/** @type {HTMLInputElement|HTMLSelectElement|null} */(filtros.querySelector('[name="'+n+'"]'))?.value||'';
  /** @type {{linhas:string[],nome:string}|{plano:ReturnType<typeof planoPeriodo>,nome:string}|null} */ let documento=null;
  const gerar=botao('Gerar e baixar PDF',async()=>{if(!documento)return;try{await baixar('plano' in documento?exportarPeriodo(documento.plano,profissionalPdf()):gerarPdf(documento.linhas,undefined,profissionalPdf()),'application/pdf',documento.nome);}catch(e){avisar(mensagem(e),true);}},'primario');
  /** Limpa a prévia ao trocar a seleção para impedir exportação de informações obsoletas. */
  function atualizar(){
    documento=null;limparDownloads();gerar.disabled=true;previa.replaceChildren();estado.textContent='';
    const p=pessoas.find(p=>p.id===ler('pdf-pessoa')),modo=ler('pdf-tipo'),periodo=modo==='periodo';
    seletorSessao.hidden=periodo;filtrosPeriodo.hidden=!periodo;
    if(!p){estado.textContent='Selecione o avaliado.';return;}
    if(!sessoes.length){estado.textContent='Nenhuma avaliação concluída disponível para este avaliado.';return;}
    if(periodo){
      const t=indicadores.find(t=>t.id===ler('pdf-indicador')),a=ler('pdf-inicio'),b=ler('pdf-fim');
      if(a&&b&&a>b){estado.textContent='O início não pode ser posterior ao fim.';return;}
      if(!t){estado.textContent='Selecione o indicador. Datas em branco incluem todo o histórico.';return;}
      // O indicador principal não pode entrar duas vezes no relatório.
      const ids=new Set([t.id,...extraCampos.filter(i=>i.checked).map(i=>i.value)]);
      const blocos=[t,...indicadores.filter(i=>i.id!==t.id&&ids.has(i.id))].map(i=>{
        const pontos=serie(registros,p.id,i.id,a,b||'9999-12-31');
        return {...i,pontos,...cobertura(registros,pontos,p.id,a,b)};
      });
      if(!blocos.some(i=>i.pontos.length)){estado.textContent='Nenhum resultado para este indicador e período.';return;}
      const executivo=ler('pdf-detalhe')==='executivo';
      try{documento={plano:planoPeriodo(p.dados.nome,a,b,blocos,executivo,profissional(),{id:p.id,nascimento:p.dados.nascimento}),nome:'evolucao-'+(executivo?'executivo':'tecnico')+'-'+p.id.slice(-8)+'.pdf'};}catch(e){estado.textContent=mensagem(e);return;}
    }else{
      const s=sessoes.find(s=>s.id===ler('pdf-sessao'));
      if(!s){estado.textContent='Selecione uma avaliação concluída.';return;}
      documento={linhas:linhasRelatorio(p,s,modo==='executivo',profissional()),nome:'avaliacao-'+modo+'-'+s.dados.data+'-'+s.id.slice(-8)+'.pdf'};
    }
    if('plano' in documento){
      previa.replaceChildren(el('p',{class:'previa-titulo'},documento.plano.titulo),...documento.plano.secoes.map(secao=>el('section',{class:'previa-secao'},
        el('h3',{},secao.titulo),...secao.linhas.map(l=>el('p',{},l)),
        secao.tabela?vazio('No PDF: '+secao.tabela.linhas.length+' linhas de histórico'+(secao.serieTemporal?' e gráfico.':'.')):null)));
    }else{
      const linhas=documento.linhas;previa.replaceChildren(...linhas.slice(0,80).map(l=>el('p',{},l||' ')));
      if(linhas.length>80)previa.append(vazio('Prévia limitada às primeiras 80 linhas. O PDF contém todas as linhas.'));
    }
    estado.textContent='Relatório pronto para gerar.';gerar.disabled=false;
  }
  /** Atualiza opções por UUID, sem reutilizar a avaliação da pessoa anterior. */
  function trocarPessoa(){
    const id=ler('pdf-pessoa');estadoApp.pessoaId=id||null;
    registros=id?estadoApp.repositorio.listarSessoes(id):[];
    sessoes=sessoesAtivas(registros).sort((a,b)=>b.dados.data.localeCompare(a.dados.data)||a.id.localeCompare(b.id));
    pesquisaSessao.atualizar(sessoes.map(s=>[s.id,dataBr(s.dados.data)+' · '+(modelos[/** @type {keyof typeof modelos} */(s.dados.modelo)]||s.dados.modelo)+(temForcaInferiorExperimental(s.dados)?' · '+ROTULO_EXPERIMENTAL:'')+' · '+s.id.slice(-8)]));
    atualizar();
  }
  pessoa.addEventListener('change',trocarPessoa);filtros.addEventListener('change',atualizar);trocarPessoa();
  return el('div',{class:'pilha'},el('div',{class:'relatorio-layout'},card('Configurar relatório',filtros,estado,gerar,botao('Configurar pasta de salvamento',()=>{estadoApp.ajustesGrupo='dados';ir('ajustes');})),card('Prévia do conteúdo',previa)),vazio('Apenas avaliações concluídas e vigentes. Revisões superadas e registros anulados permanecem no histórico individual.'));
}
module.exports={relatorios};
