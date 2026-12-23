// @ts-check
'use strict';
const {estadoApp,hoje,prefixoPreferencias}=require('./contexto.cjs');
const {el,card,botao,vazio,paginado}=require('./componentes.cjs');
const {normalizarBusca,dataBr}=require('../nucleo/usabilidade.cjs');
const {pendenciasAgenda}=require('./planejamento.cjs');
const {lerEventos}=require('../nucleo/eventos.cjs');
/** Pesquisa local em destinos conhecidos e registros por UUID, sem guardar termos. */
function buscaGlobal(){
  const repo=estadoApp.repositorio,pessoas=repo.listar('avaliado'),nomes=new Map(pessoas.map(p=>[p.id,p.dados.nome])),input=el('input',{type:'search',placeholder:'Nome, data, equipamento ou módulo',autocomplete:'off'}),lista=el('div',{class:'pilha'});
  const ir=require('./shell.cjs').ir;
  const sufixo=require('../nucleo/usabilidade.cjs').sufixoHomonimos(pessoas);
  /** @type {{nome:string,extra:string,acao:()=>unknown}[]} */
  const indice=[...[
    ['Início','inicio','dashboard'],['Avaliados','avaliados','cadastro'],['Resultados','resultados','estatística evolução'],['Relatórios PDF','relatorios','exportar'],['Agenda','agenda','agendar reavaliação'],['Metas','metas','objetivos'],['Ferramentas','ferramentas','laboratório'],['Ajustes','ajustes','configurações backup diagnóstico equipamentos']
  ].map(([nome,rota,extra])=>({nome,extra,acao:()=>ir(rota),modulo:true})),
  ...pessoas.map(p=>({nome:p.dados.nome,extra:'Avaliado · '+dataBr(p.dados.nascimento)+sufixo(p),acao:()=>{estadoApp.pessoaId=p.id;ir('perfil');}})),
  ...repo.resumoSessoes().map(r=>({nome:nomes.get(r.dados.avaliadoId)||'Avaliado',extra:'Avaliação · '+dataBr(r.dados.data)+' '+r.dados.estado+(r.dados.forcaInferiorExperimental?' · força inferior experimental':''),acao:()=>require('./coleta.cjs').editarSessao(r.id)})),
  ...repo.listar('equipamento').map(r=>({nome:r.dados.nome,extra:'Equipamento · '+r.dados.modelo,acao:()=>require('./ajustes.cjs').verHistoricoEquipamento(r)}))];
  /** Todos os termos precisam coincidir; renderização paginada preserva desempenho. */
  function atualizar(){const termos=normalizarBusca(input.value).split(/\s+/).filter(Boolean);const filtrados=termos.length?indice.filter(r=>termos.every(t=>normalizarBusca(r.nome+' '+r.extra).includes(t))):indice.slice(0,8);lista.replaceChildren(filtrados.length?paginado(filtrados,r=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},r.nome),vazio(r.extra)),botao('Abrir',r.acao)),20):vazio('Nenhum resultado.'));}
  input.addEventListener('input',atualizar);atualizar();
  return card('Pesquisar no aplicativo',el('label',{class:'campo'},'Busca global',input),lista);
}
/** Avisos atuais não usam notificações em segundo plano nem guardam nomes no registro técnico. */
function avisos(){
  const repo=estadoApp.repositorio,avisosLocal=el('div',{class:'pilha'}),nomes=new Map(repo.listar('avaliado').map(p=>[p.id,p.dados.nome]));
  const chave=prefixoPreferencias+'avisos-agenda';
  let mostrar=true;try{mostrar=localStorage.getItem(chave)!=='nao';}catch{}
  const controle=el('input',{type:'checkbox',checked:mostrar});
  function atualizar(){
    const itens=pendenciasAgenda(),rascunhos=repo.resumoSessoes().filter(s=>s.dados.estado==='rascunho');
    let ultimo='';try{ultimo=localStorage.getItem(prefixoPreferencias+'ultima-exportacao-backup')||'';}catch{}
    avisosLocal.replaceChildren(el('div',{class:'pilha'},controle.checked&&itens.length?card('Agenda: atrasadas e próximos sete dias',paginado(itens,r=>el('div',{class:'linha linha-registro'},el('div',{class:'texto-registro'},el('strong',{},r.dados.titulo),vazio((nomes.get(r.dados.avaliadoId)||'Avaliado')+' · '+dataBr(r.dados.data)+(r.dados.data<hoje()?' · Atrasada':''))),botao('Abrir agenda',()=>require('./shell.cjs').ir('agenda'))),10)):null,
      rascunhos.length?card('Rascunhos',vazio(rascunhos.length+' avaliações em andamento.'),botao('Ver início',()=>require('./shell.cjs').ir('inicio'))):null,
      repo.avisoBackup||!ultimo||Date.now()-Date.parse(ultimo)>7*86400000?card('Cópia de segurança',vazio(repo.avisoBackup||'Confira se possui uma cópia externa recente e verificada.'),botao('Abrir backup',()=>{estadoApp.ajustesGrupo='dados';require('./shell.cjs').ir('ajustes');})):null));
    if(!avisosLocal.firstElementChild?.childElementCount)avisosLocal.append(vazio('Nenhuma pendência operacional.'));
  }
  controle.addEventListener('change',()=>{try{localStorage.setItem(chave,controle.checked?'sim':'nao');}catch{}atualizar();});atualizar();
  return el('div',{class:'pilha'},card('Notificações locais',el('label',{class:'check-pdf'},controle,'Mostrar avisos de agenda'),vazio('Avisos dentro do aplicativo; não há alerta garantido com o navegador fechado.')),avisosLocal);
}
/** Eventos técnicos são restritos a códigos, sem texto de erros ou dados pessoais. */
function historicoEventos(){const itens=lerEventos();return card('Histórico técnico',vazio('Eventos recentes sem nomes, valores, medições ou mensagens livres.'),itens.length?paginado([...itens].reverse(),r=>el('div',{class:'linha linha-registro'},el('strong',{},r.codigo),vazio(new Date(r.data).toLocaleString('pt-BR'))),15):vazio('Nenhum evento técnico registrado.'));}
module.exports={buscaGlobal,avisos,historicoEventos};
