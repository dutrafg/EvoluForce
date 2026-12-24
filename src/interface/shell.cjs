// @ts-check
'use strict';
const nav=require('./navegacao.cjs');
const {liberarTela}=require('./ciclo.cjs');
const {REVISAO}=require('../nucleo/versao.cjs');
const {inspecao,demonstracao,aplicarAparencia,estadoApp,destinoExterno,root,rotas,prefixoPreferencias}=require('./contexto.cjs');
const {el,avisar,formulario,campo,vazio,botao,mensagem,confirmarAcao}=require('./componentes.cjs');

/** Marca vetorial compacta, a mesma identidade do ícone PWA, sem requisição externa. */
function marca(){return el('div',{class:'marca'},el('span',{class:'marca-simbolo','aria-hidden':'true'},'E'),el('span',{class:'marca-nome'},'Evolu',el('span',{},'Force')));}

/** Aviso permanente da distribuição de inspeção, sem dados reais. */
function avisoInspecao(){return demonstracao?el('p',{class:'aviso-inspecao'},'DEMONSTRAÇÃO · 3 avaliados fictícios no banco de teste. Não utilize dados reais.'):inspecao?el('p',{class:'aviso-inspecao'},'HTML de inspeção · Utilize apenas dados fictícios. Banco separado da PWA; não instalável.'):null;}

/** Exibe a tela selecionada, conservando a identidade de navegação.
 */
function podeSair(){if(estadoApp.confirmando)return false;if(estadoApp.repositorio?.ocupado||estadoApp.gravandoColeta){avisar('Aguarde a gravação em andamento.');return false;}if(!estadoApp.coletaAlterada)return true;return confirmarAcao(estadoApp.tela==='cadastro'?'Há dados não salvos neste cadastro. Deseja sair sem salvar?':'Existem alterações não salvas. Deseja sair mesmo assim?',{titulo:'Alterações não salvas',confirmarTexto:'Sair sem salvar',perigo:true});}
/** Libera a coleta somente depois de autorização. @param {string} rota */
function ir(rota){const decisao=podeSair(),destino={rota,pessoaId:estadoApp.pessoaId};if(typeof decisao==='boolean'){if(decisao)abrirDestino(destino);return;}return decisao.then(ok=>{if(ok)abrirDestino(destino);});}
/** Restaura a identidade da tela anterior, sem reaproveitar outro avaliado.
 * @param {import('./navegacao.cjs').Destino} d */
function abrirDestino(d){
  if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;estadoApp.coletaAlterada=false;if(d.rota!=='coleta')estadoApp.provisorioPendente=null;estadoApp.pessoaId=d.pessoaId;estadoApp.tela=d.rota;
  if(d.rota==='coleta'){if(d.registroId&&estadoApp.repositorio.obter(d.registroId))require('./coleta.cjs').editarSessao(d.registroId,!!d.revisao,!!d.guiado);else if(d.pessoaId&&estadoApp.repositorio.obter(d.pessoaId))require('./coleta.cjs').editarSessao(null,false,!!d.guiado);else{estadoApp.tela='avaliados';renderizar();}return;}
  if(d.rota==='cadastro'){require('./avaliados.cjs').editarPessoa(d.registroId?estadoApp.repositorio.obter(d.registroId):null,!!d.iniciar);return;}
  if(d.rota==='equipamento'){require('./ajustes.cjs').editarEquipamento(d.registroId?estadoApp.repositorio.obter(d.registroId):null);return;}
  if(d.rota==='historico-equipamento'&&d.registroId){const eq=estadoApp.repositorio.obter(d.registroId);if(eq){require('./ajustes.cjs').verHistoricoEquipamento(eq);return;}}
  renderizar();
}
nav.instalar(()=>estadoApp.executando&&!estadoApp.auditoriaAtiva?false:podeSair(),abrirDestino);

 /** Encaminha a nova avaliação de forma explícita, sem reutilizar silenciosamente outro cadastro. */
function iniciarAvaliacao(){
  if(estadoApp.executando||estadoApp.gravandoColeta){avisar('Aguarde a operação atual.');return;}
  if(estadoApp.tela==='perfil'&&estadoApp.pessoaId){const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(p&&!p.dados.arquivado){require('./coleta.cjs').editarSessao(null);return;}}
  ir('selecionar-avaliado');
}

/** Limpa credenciais transitórias de exportação e a seleção anterior. */
function limparSessao(){
  destinoExterno.limpar();estadoApp.senhaCopiaExterna=null;estadoApp.ultimaCopiaExterna='';estadoApp.ultimoBackupVerificado='';estadoApp.pessoaId=null;estadoApp.ajustesGrupo='conta';if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;
}

/** Abre diretamente, salvo quando a instalação anterior precisa migrar uma chave. */
async function abrirEntrada(){
  limparSessao();
  root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},cardEntrada('Abrindo EvoluForce…','Carregando os registros locais.')));
  const resultado=await estadoApp.repositorio.abrirLocal();
  if(resultado==='aberto'){if(demonstracao)await require('../demonstracao/amostra.cjs').prepararAmostra(estadoApp.repositorio);ir('inicio');return;}
  root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},el('section',{class:'card'},
    marca(),el('h1',{},'Atualizar acesso ao aplicativo'),avisoInspecao(),
    el('p',{},'Informe a senha antiga uma única vez para preservar os seus registros e liberar a entrada direta neste dispositivo.'),
    el('p',{class:'alerta'},'Após a migração, qualquer pessoa com acesso ao seu perfil do navegador poderá abrir o aplicativo. A senha dos backups externos continua obrigatória.'),
    el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),
    formulario(async d=>{await estadoApp.repositorio.abrirLocal(d.senha);ir('inicio');},'Migrar e entrar',campo('senha','Senha antiga','','password',true)),
    vazio('Se não lembrar a senha antiga, não apague o banco. Restaure uma cópia externa autenticada em outro perfil do navegador.'))));
}

/** Painel simples durante a abertura ou recuperação. @param {string} titulo @param {string} texto */
function cardEntrada(titulo,texto){return el('section',{class:'card'},marca(),el('h1',{},titulo),el('p',{role:'status'},texto));}

/** Encerra a sessão em memória e reabre diretamente, sem prometer bloqueio de acesso. */
async function reiniciarSessao(){
  try{
    if(estadoApp.gravandoColeta||estadoApp.executando||estadoApp.exportando){avisar('Aguarde a operação de salvamento, exportação ou diagnóstico.');return;}
    if(estadoApp.coletaAlterada&&!(await confirmarAcao('Existem alterações não salvas. Deseja reiniciar a sessão mesmo assim?',{titulo:'Reiniciar sessão',confirmarTexto:'Reiniciar',perigo:true})))return;
    estadoApp.repositorio.bloquear();estadoApp.coletaAlterada=false;
    // Recarregar elimina controles e permissões transitórias e utiliza a abertura normal.
    location.reload();
  }catch(e){avisar(mensagem(e),true);}
}

/** Instala o shell visual com navegação única e conteúdo atual.
 * @param {string} titulo @param {Node} conteudo @param {Partial<import('./navegacao.cjs').Destino>} [detalhes] */
function area(titulo,conteudo,detalhes={}){
  document.title=titulo+' · EvoluForce';nav.registrar({rota:estadoApp.tela,pessoaId:estadoApp.pessoaId,...detalhes});
  /** Seleciona a seção principal também nas telas internas de cada módulo. */
  const rotaAtiva=['ferramentas','agenda','metas','busca','avisos'].includes(estadoApp.tela)?'inicio':estadoApp.tela==='treino-estatistica'?'resultados':['perfil','cadastro','coleta','selecionar-avaliado'].includes(estadoApp.tela)?'avaliados':['equipamento','historico-equipamento'].includes(estadoApp.tela)?'ajustes':estadoApp.tela;
  const menu=rotas.map(([id,n])=>el('button',{type:'button','aria-label':n,title:n,class:'botao nav-item'+(rotaAtiva===id?' ativo':''),'aria-current':rotaAtiva===id?'page':null,onclick:()=>{if(estadoApp.executando&&!estadoApp.auditoriaAtiva){avisar('Aguarde a operação atual.');return;}ir(id);}},el('span',{class:'icone-nav','aria-hidden':'true','data-icone':id}),el('span',{},n)));
  // DS03: um único menu sem duplicar comandos; CSS adapta sidebar desktop e barra inferior mobile.
  liberarTela(root);
  root.replaceChildren(el('div',{class:'shell'},
    el('header',{class:'topo-app'},el('div',{class:'topo-identidade'},marca(),el('small',{class:'versao-app'},REVISAO)),
      el('nav',{class:'menu-superior','aria-label':'Menu principal'},menu)),
    el('main',{id:'conteudo',class:'principal'},
      el('header',{class:'cabecalho'},el('h1',{tabindex:'-1'},titulo),el('div',{class:'linha acoes-cabecalho'},botao('Buscar',()=>{if(!estadoApp.executando||estadoApp.auditoriaAtiva)ir('busca');}),botao('Avisos',()=>{if(!estadoApp.executando||estadoApp.auditoriaAtiva)ir('avisos');}),['inicio','avaliados','resultados','relatorios'].includes(estadoApp.tela)?botao('Nova avaliação',iniciarAvaliacao,'primario'):null)),
      el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),avisoInspecao(),conteudo)));
  root.querySelector('h1')?.focus({preventScroll:true});window.scrollTo(0,0);
  for(const chave of ['tema','paleta','modo']){
    const controle=/** @type {HTMLSelectElement|null} */(root.querySelector('[name='+chave+']'));
    if(controle)controle.addEventListener('change',()=>{document.documentElement.dataset[chave]=controle.value;aplicarAparencia();try{localStorage.setItem(prefixoPreferencias+chave,controle.value);}catch{}});
  }
}

/** Renderiza destino sem duplicar motores de domínio. */
function renderizar(){switch(estadoApp.tela){case 'selecionar-avaliado':area('Nova avaliação',require('./avaliados.cjs').selecionarAvaliado());break;case 'avaliados':area('Avaliados',require('./avaliados.cjs').avaliados());break;case 'perfil':area('Perfil do avaliado',require('./avaliados.cjs').perfil());break;case 'resultados':area('Resultados',require('./resultados.cjs').resultados());break;case 'treino-estatistica':area('Estatística de treinamento',require('./treino-estatistica.cjs').estatisticaTreino());break;case 'relatorios':area('Relatórios PDF',require('./relatorios.cjs').relatorios());break;case 'agenda':area('Agenda',require('./planejamento.cjs').agenda());break;case 'metas':area('Metas',require('./planejamento.cjs').metas());break;case 'busca':area('Busca',require('./operacao.cjs').buscaGlobal());break;case 'avisos':area('Avisos',require('./operacao.cjs').avisos());break;case 'ferramentas':area('Ferramentas',require('./ferramentas.cjs').ferramentas());break;case 'ajustes':area('Ajustes',require('./ajustes.cjs').ajustes());break;default:area('Início',require('./inicio.cjs').inicio());}}
module.exports={iniciarAvaliacao,reiniciarSessao,avisoInspecao,ir,abrirEntrada,area,renderizar};

