// @ts-check
'use strict';
const {aplicarAparencia,prefixoPreferencias,estadoApp,inspecao,root}=require('./contexto.cjs');

const {Repositorio}=require('../armazenamento/repositorio.cjs');
const {abrirBanco}=require('../armazenamento/indexeddb.cjs');

const {login}=require('./shell.cjs');

const {el,card,botao,avisar}=require('./componentes.cjs');
/** Garante registro único do Service Worker e impede recarregamentos em cascata. */
let swRegistrado=false,recarregando=false;

/** Inicia armazenamento real; falha é exibida, não simulada. */
async function iniciar(){
  try{for(const [chave,padrao] of [['tema','sistema'],['paleta','original'],['modo','essencial'],['nav','aberta']])document.documentElement.dataset[chave]=localStorage.getItem(prefixoPreferencias+chave)||padrao;}catch{}
  aplicarAparencia();
  try{estadoApp.repositorio=new Repositorio(await abrirBanco(inspecao?'evoluforce-2-inspecao-beta1':undefined));login(await estadoApp.repositorio.existe());}
  catch(e){root.replaceChildren(el('main',{class:'entrada',id:'conteudo'},card('Armazenamento indisponível',el('p',{},'Não foi possível abrir o armazenamento local. Nenhum registro foi alterado.'),el('p',{class:'muted'},'Abra em um navegador compatível, fora de modos que bloqueiam armazenamento. Não apague dados do navegador. Use um backup verificado se precisar recuperar o cofre.'),botao('Tentar novamente',()=>iniciar()))));}
  if(!inspecao&&!swRegistrado&&'serviceWorker'in navigator){swRegistrado=true;try{const r=await navigator.serviceWorker.register('./sw.js');estadoApp.atualizar=r.waiting;r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',()=>{if(r.waiting)estadoApp.atualizar=r.waiting;}));navigator.serviceWorker.addEventListener('controllerchange',()=>{if(estadoApp.atualizacaoSolicitada&&!estadoApp.coletaAlterada&&!recarregando){recarregando=true;location.reload();}else if(!recarregando)avisar('Nova versão ativa. Salve seu trabalho antes de recarregar.');});}catch{swRegistrado=false;}}
}
window.addEventListener('beforeunload',evento=>{if(estadoApp.coletaAlterada||estadoApp.gravandoColeta){evento.preventDefault();evento.returnValue='';}});
iniciar();
