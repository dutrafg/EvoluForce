// @ts-check
'use strict';
/** Histórico local da interface. Identidades ficam no state, nunca no endereço. */
const chave='evoluforce-r60';
/** @typedef {{rota:string,pessoaId:string|null,registroId?:string|null,revisao?:boolean,guiado?:boolean,iniciar?:boolean}} Destino */
/** @type {{marca:string,indice:number,destino:Destino}|null} */ let atual=null;
let restaurando=false,repondo=false,consultando=false;
/** Registra uma tela sem duplicar renderizações da mesma identidade. @param {Destino} destino */
function registrar(destino){
  if(restaurando)return;
  if(atual&&JSON.stringify(atual.destino)===JSON.stringify(destino))return;
  const novo={marca:chave,indice:atual?atual.indice+1:0,destino};
  try{if(atual)history.pushState(novo,'');else history.replaceState(novo,'');atual=novo;}catch{/* Navegação interna continua ativa. */}
}
/** Atualiza a identidade do rascunho após commit sem criar uma nova entrada. @param {string} id */
function salvarRota(id){if(atual?.destino.rota!=='coleta')return;atual={...atual,destino:{...atual.destino,registroId:id,revisao:false}};try{history.replaceState(atual,'');}catch{}}
/** Instala um único listener. Cancelar Voltar restaura a posição anterior sem perder o formulário.
 * @param {()=>boolean|Promise<boolean>} podeSair @param {(d:Destino)=>void} abrir */
function instalar(podeSair,abrir){
  window.addEventListener('popstate',e=>{
    if(repondo){repondo=false;return;}
    const alvo=e.state;
    if(!atual||alvo?.marca!==chave)return;
    if(consultando)return;
    consultando=true;
    Promise.resolve(podeSair()).then(ok=>{
      consultando=false;const destino=history.state;
      if(!atual||destino?.marca!==chave)return;
      if(!ok){const delta=atual.indice-destino.indice;if(delta){repondo=true;history.go(delta);}return;}
      atual=destino;restaurando=true;try{abrir(destino.destino);}finally{restaurando=false;}
    }).catch(()=>{consultando=false;});
  });
}
module.exports={registrar,salvarRota,instalar};

