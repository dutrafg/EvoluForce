// @ts-check
'use strict';
const {exigirElemento}=require('./dom.cjs');
// Mantém a abertura reservada até o evento close, que é assíncrono.
const ativos=new WeakSet();
/** Confirma uma ação no próprio aplicativo. Uma confirmação concorrente é recusada.
 * O fechamento por Escape ou Cancelar nunca confirma a operação. Não usa window.confirm.
 * @param {Document} doc @param {string} texto @param {string} [rotulo] @param {boolean} [perigo]
 * @returns {Promise<boolean>}
 */
function confirmarAcao(doc,texto,rotulo='Confirmar ação',perigo=true){
  const dialogo=exigirElemento(doc,'confirmacao',HTMLDialogElement);
  if(ativos.has(dialogo)||dialogo.open||typeof dialogo.showModal!=='function')return Promise.resolve(false);
  const sim=exigirElemento(doc,'confirmacao-sim',HTMLButtonElement);
  const nao=exigirElemento(doc,'confirmacao-nao',HTMLButtonElement);
  exigirElemento(doc,'confirmacao-texto',HTMLElement).textContent=texto;
  sim.textContent=rotulo;sim.className=perigo?'perigo':'';
  return new Promise(resolve=>{
    // A resposta pertence somente a esta abertura do diálogo.
    ativos.add(dialogo);
    let resposta=false;const anterior=doc.activeElement;
    const encerrar=()=>{ativos.delete(dialogo);sim.onclick=null;nao.onclick=null;try{if(anterior instanceof HTMLElement&&anterior.isConnected)anterior.focus();}catch{/* Restauração de foco é auxiliar; não impede a confirmação. */}finally{resolve(resposta);}};
    dialogo.addEventListener('close',encerrar,{once:true});
    sim.onclick=()=>{resposta=true;dialogo.close();};
    nao.onclick=()=>dialogo.close();
    try{dialogo.showModal();nao.focus();}catch{dialogo.removeEventListener('close',encerrar);encerrar();}
  });
}
module.exports={confirmarAcao};
