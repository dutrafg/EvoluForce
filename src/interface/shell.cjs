// @ts-check
'use strict';
const {REVISAO}=require('../nucleo/versao.cjs');
const {inspecao,aplicarAparencia,estadoApp,destinoExterno,root,rotas,prefixoPreferencias}=require('./contexto.cjs');
const {el,avisar,formulario,campo,vazio,botao,mensagem}=require('./componentes.cjs');

/** Marca vetorial compacta, a mesma identidade do ícone PWA, sem requisição externa. */
function marca(){return el('div',{class:'marca'},el('span',{class:'marca-simbolo','aria-hidden':'true'},'E'),el('span',{class:'marca-nome'},'Evolu',el('span',{},'Force')));}

/** Aviso permanente da distribuição de inspeção, sem dados reais. */
function avisoInspecao(){return inspecao?el('p',{class:'alerta'},'HTML de inspeção · Utilize apenas dados fictícios. Banco separado da PWA; não instalável.'):null;}

/** Exibe a tela selecionada, conservando a identidade de navegação.
 * @param {string} rota */
function ir(rota){if(estadoApp.gravandoColeta){avisar('Aguarde a gravação da avaliação.');return;}if(estadoApp.coletaAlterada&&!confirm('Existem alterações não salvas. Deseja sair da coleta?'))return;if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;estadoApp.coletaAlterada=false;estadoApp.tela=rota;renderizar();}

 /** Encaminha a nova avaliação de forma explícita, sem reutilizar silenciosamente outro cadastro. */
function iniciarAvaliacao(){
  if(estadoApp.executando||estadoApp.gravandoColeta){avisar('Aguarde a operação atual.');return;}
  if(estadoApp.tela==='perfil'&&estadoApp.pessoaId){const p=estadoApp.repositorio.obter(estadoApp.pessoaId);if(p&&!p.dados.arquivado){require('./coleta.cjs').editarSessao(null);return;}}
  ir('selecionar-avaliado');
}

/** Tela de cofre; criação e abertura compartilham proteção criptográfica.
 * @param {boolean} existe */
function login(existe){
  destinoExterno.limpar();estadoApp.senhaCopiaExterna=null;estadoApp.ultimaCopiaExterna='';estadoApp.ultimoBackupVerificado='';estadoApp.pessoaId=null;estadoApp.ajustesGrupo='conta';if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;
  root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},el('section',{class:'card'},
    marca(),el('h1',{},existe?'Desbloquear cofre':'Criar cofre local'),avisoInspecao(),
    el('p',{class:'muted'},'Seus registros ficam neste dispositivo. Guarde a senha e faça backups externos; não existe recuperação remota da senha.'),el('details',{},el('summary',{},'Primeiros passos e recuperação'),el('p',{},'Configure os dados profissionais, cadastre os instrumentos e escolha uma pasta de backup. Guarde a senha do backup separadamente e teste a cópia em Ajustes. Se esquecer a senha do cofre, use um perfil de navegador separado e restaure uma cópia cifrada cuja senha você conhece; não apague o cofre original.')),
    el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),
    formulario(async d=>{await estadoApp.repositorio.desbloquear(d.senha);ir('inicio');},existe?'Desbloquear':'Criar cofre',campo('senha','Senha (mínimo 12 caracteres)','','password',true))
  )));
}

/** Bloqueio único em todas as telas; impede exportação após encerrar a sessão. */
function bloquearCofre(){
  try{
    if(estadoApp.gravandoColeta||estadoApp.executando||estadoApp.exportando){avisar('Aguarde a operação de salvamento, exportação ou diagnóstico.');return;}
    if(estadoApp.coletaAlterada&&!confirm('Alterações não salvas. Bloquear mesmo assim?'))return;
    estadoApp.repositorio.bloquear();estadoApp.coletaAlterada=false;login(true);
  }catch(e){avisar(mensagem(e),true);}
}

/** Instala o shell visual com navegação única e conteúdo atual.
 * @param {string} titulo @param {Node} conteudo */
function area(titulo,conteudo){
  const menu=()=>rotas.map(([id,n])=>el('button',{type:'button','aria-label':n,title:n,class:'botao '+((estadoApp.tela===id||(id==='avaliados'&&['perfil','cadastro','coleta','selecionar-avaliado'].includes(estadoApp.tela)))?'ativo':''),'aria-current':(estadoApp.tela===id||(id==='avaliados'&&['perfil','cadastro','coleta','selecionar-avaliado'].includes(estadoApp.tela)))?'page':null,onclick:()=>{if(estadoApp.executando&&!estadoApp.auditoriaAtiva){avisar('Aguarde a operação atual.');return;}ir(id);}},el('span',{class:'icone-nav','aria-hidden':'true','data-icone':id}),el('span',{},n)));
  const recolher=botao('Recolher menu',()=>{const r=document.documentElement.dataset.nav!=='compacta';document.documentElement.dataset.nav=r?'compacta':'aberta';try{localStorage.setItem(prefixoPreferencias+'nav',r?'compacta':'aberta');}catch{}atualizarMenu();},'nav-toggle');
  function atualizarMenu(){const r=document.documentElement.dataset.nav==='compacta';recolher.textContent=r?'›':'‹';recolher.setAttribute('aria-label',r?'Expandir menu':'Recolher menu');recolher.setAttribute('aria-expanded',String(!r));recolher.title=r?'Expandir menu':'Recolher menu';}
  atualizarMenu();
  root.replaceChildren(el('div',{class:'shell'},el('aside',{class:'lateral'},el('div',{class:'nav-marca'},marca(),recolher),el('nav',{class:'menu','aria-label':'Menu principal'},menu()),el('div',{class:'rodape-nav'},vazio('Local · '+REVISAO),botao('Bloquear',bloquearCofre,'perigo'))),el('main',{id:'conteudo',class:'principal'},el('header',{class:'cabecalho'},el('h1',{tabindex:'-1'},titulo),!['coleta','cadastro','selecionar-avaliado'].includes(estadoApp.tela)?botao('Nova avaliação',iniciarAvaliacao,'primario'):null),el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),avisoInspecao(),conteudo),el('nav',{class:'mobile','aria-label':'Navegação móvel'},menu())));
  root.querySelector('h1')?.focus();
  for(const chave of ['tema','paleta','modo']){
    const controle=/** @type {HTMLSelectElement|null} */(root.querySelector('[name='+chave+']'));
    if(controle)controle.addEventListener('change',()=>{document.documentElement.dataset[chave]=controle.value;aplicarAparencia();try{localStorage.setItem(prefixoPreferencias+chave,controle.value);}catch{}});
  }
}

/** Renderiza destino sem duplicar motores de domínio. */
function renderizar(){switch(estadoApp.tela){case 'selecionar-avaliado':area('Nova avaliação',require('./avaliados.cjs').selecionarAvaliado());break;case 'avaliados':area('Avaliados',require('./avaliados.cjs').avaliados());break;case 'perfil':area('Perfil do avaliado',require('./avaliados.cjs').perfil());break;case 'resultados':area('Resultados',require('./resultados.cjs').resultados());break;case 'relatorios':area('Relatórios PDF',require('./relatorios.cjs').relatorios());break;case 'ferramentas':area('Ferramentas',require('./ferramentas.cjs').ferramentas());break;case 'ajustes':area('Ajustes',require('./ajustes.cjs').ajustes());break;default:area('Início',require('./inicio.cjs').inicio());}}
module.exports={iniciarAvaliacao,bloquearCofre,avisoInspecao,ir,login,area,renderizar};
