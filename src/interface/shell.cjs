// @ts-check
'use strict';
const {inspecao,aplicarAparencia,estadoApp,destinoExterno,root,rotas,prefixoPreferencias}=require('./contexto.cjs');
const {el,avisar,formulario,campo,vazio,botao,mensagem}=require('./componentes.cjs');

/** Aviso permanente da distribuição de inspeção, sem dados reais. */
function avisoInspecao(){return inspecao?el('p',{class:'alerta'},'HTML de inspeção · Utilize apenas dados fictícios. Banco separado da PWA; não instalável.'):null;}

/** Exibe a tela selecionada, conservando a identidade de navegação.
 * @param {string} rota */
function ir(rota){if(estadoApp.gravandoColeta){avisar('Aguarde a gravação da avaliação.');return;}if(estadoApp.coletaAlterada&&!confirm('Existem alterações não salvas. Deseja sair da coleta?'))return;if(estadoApp.auditoriaAtiva)estadoApp.cancelarAuditoria=true;estadoApp.coletaAlterada=false;estadoApp.tela=rota;renderizar();}

/** Tela de cofre; criação e abertura compartilham proteção criptográfica.
 * @param {boolean} existe */
function login(existe){
  destinoExterno.limpar();estadoApp.senhaCopiaExterna=null;
  root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},el('section',{class:'card'},
    el('div',{class:'marca'},'Evolu',el('span',{},'Force'),' 2.0'),el('h1',{},existe?'Desbloquear cofre':'Criar cofre local'),avisoInspecao(),
    el('p',{class:'muted'},'Seus registros ficam neste dispositivo. Guarde a senha e faça backups externos; não existe recuperação remota da senha.'),
    el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),
    formulario(async d=>{await estadoApp.repositorio.desbloquear(d.senha);ir('inicio');},existe?'Desbloquear':'Criar cofre',campo('senha','Senha (mínimo 12 caracteres)','','password',true))
  )));
}

/** Instala o shell visual com navegação única e conteúdo atual.
 * @param {string} titulo @param {Node} conteudo */
function area(titulo,conteudo){
  const menu=()=>rotas.map(([id,n])=>el('button',{type:'button',class:'botao '+((estadoApp.tela===id||(id==='avaliados'&&estadoApp.tela==='perfil'))?'ativo':''),'aria-current':(estadoApp.tela===id||(id==='avaliados'&&estadoApp.tela==='perfil'))?'page':null,onclick:()=>ir(id)},el('span',{class:'icone-nav','aria-hidden':'true','data-icone':id}),el('span',{},n)));
  root.replaceChildren(el('div',{class:'shell'},el('aside',{class:'lateral'},el('div',{class:'marca'},'Evolu',el('span',{},'Force'),' 2.0'),el('nav',{class:'menu','aria-label':'Menu principal'},menu()),el('div',{class:'rodape-nav'},vazio('Local · versão beta.1-r12'),botao('Bloquear',()=>{try{if(estadoApp.gravandoColeta){avisar('Aguarde a gravação da avaliação.');return;}if(estadoApp.coletaAlterada&&!confirm('Alterações não salvas. Bloquear mesmo assim?'))return;estadoApp.repositorio.bloquear();estadoApp.coletaAlterada=false;login(true);}catch(e){avisar(mensagem(e),true);}},'perigo'))),el('main',{id:'conteudo',class:'principal'},el('header',{class:'cabecalho'},el('h1',{tabindex:'-1'},titulo),botao('Nova avaliação',()=>{if(!estadoApp.gravandoColeta&&estadoApp.tela==='perfil'&&estadoApp.pessoaId&&estadoApp.repositorio.obter(estadoApp.pessoaId)&&!estadoApp.repositorio.obter(estadoApp.pessoaId).dados.arquivado&&!estadoApp.coletaAlterada)require('./coleta.cjs').editarSessao(null);else ir('avaliados');},'primario')),el('div',{id:'status',role:'status','aria-live':'polite',hidden:true}),avisoInspecao(),conteudo),el('nav',{class:'mobile','aria-label':'Navegação móvel'},menu())));
  root.querySelector('h1')?.focus();
  for(const chave of ['tema','paleta','modo']){
    const controle=/** @type {HTMLSelectElement|null} */(root.querySelector('[name='+chave+']'));
    if(controle)controle.addEventListener('change',()=>{document.documentElement.dataset[chave]=controle.value;aplicarAparencia();try{localStorage.setItem(prefixoPreferencias+chave,controle.value);}catch{}});
  }
}

/** Renderiza destino sem duplicar motores de domínio. */
function renderizar(){switch(estadoApp.tela){case 'avaliados':area('Avaliados',require('./avaliados.cjs').avaliados());break;case 'perfil':area('Perfil do avaliado',require('./avaliados.cjs').perfil());break;case 'resultados':area('Resultados',require('./resultados.cjs').resultados());break;case 'relatorios':area('Relatórios PDF',require('./relatorios.cjs').relatorios());break;case 'ajustes':area('Ajustes',require('./ajustes.cjs').ajustes());break;default:area('Início',require('./inicio.cjs').inicio());}}
module.exports={avisoInspecao,ir,login,area,renderizar};
