// @ts-check
'use strict';
const {aplicarAparencia,prefixoPreferencias,estadoApp,inspecao,demonstracao,root}=require('./contexto.cjs');

const {Repositorio}=require('../armazenamento/repositorio.cjs');
const {abrirBanco}=require('../armazenamento/indexeddb.cjs');

const {abrirEntrada}=require('./shell.cjs');

const {el,card,botao,avisar}=require('./componentes.cjs');
/** Garante registro único do Service Worker e impede recarregamentos em cascata. */
let swRegistrado=false,recarregando=false,iniciando=false;

/** Inicia armazenamento real; falha é exibida, não simulada. */
async function iniciar(){
  if(iniciando)return;iniciando=true;
  try{for(const [chave,padrao] of [['tema','sistema'],['paleta','original'],['modo','essencial']])document.documentElement.dataset[chave]=localStorage.getItem(prefixoPreferencias+chave)||padrao;}catch{}
  aplicarAparencia();
  try{estadoApp.repositorio=new Repositorio(await abrirBanco(demonstracao?'evoluforce-2-demonstracao-r76':inspecao?'evoluforce-2-inspecao-beta1':undefined));await abrirEntrada();}
  catch(e){require('../nucleo/eventos.cjs').registrarEvento('ABERTURA_FALHOU');estadoApp.repositorio?.db.close();root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},card('Armazenamento indisponível',el('p',{},'Não foi possível abrir o armazenamento local. Nenhum registro foi alterado.'),el('p',{class:'muted'},'Abra em um navegador compatível, fora de modos que bloqueiam armazenamento. Não apague dados do navegador. Use um backup verificado se precisar recuperar o cofre.'),botao('Tentar novamente',()=>iniciar()))));}
  if(!inspecao&&!swRegistrado&&'serviceWorker'in navigator){swRegistrado=true;try{const r=await navigator.serviceWorker.register('./sw.js');estadoApp.atualizar=r.waiting;r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',()=>{if(r.waiting)estadoApp.atualizar=r.waiting;}));navigator.serviceWorker.addEventListener('controllerchange',()=>{if(estadoApp.atualizacaoSolicitada&&!estadoApp.coletaAlterada&&!estadoApp.gravandoColeta&&!estadoApp.executando&&!estadoApp.exportando&&!estadoApp.repositorio?.ocupado&&!recarregando){recarregando=true;location.reload();}else if(!recarregando){estadoApp.atualizacaoSolicitada=false;avisar('Nova versão ativa. Salve seu trabalho antes de recarregar.');}});}catch{swRegistrado=false;}}
  iniciando=false;
}
window.addEventListener('beforeunload',evento=>{if(estadoApp.coletaAlterada||estadoApp.gravandoColeta){evento.preventDefault();evento.returnValue='';}});
window.addEventListener('error',()=>require('../nucleo/eventos.cjs').registrarEvento('ERRO_INTERFACE'));
window.addEventListener('unhandledrejection',()=>require('../nucleo/eventos.cjs').registrarEvento('ERRO_INTERFACE'));
iniciar();
