// @ts-check
'use strict';
/** Enfileira até duas gravações por vez, sem suspender a transação IndexedDB.
 * A continuação acontece dentro do evento de sucesso de uma requisição ativa.
 * Não confirma nem publica uma geração parcial: o chamador mantém uma única
 * transação e só escreve o manifesto quando todos os pares forem aceitos.
 * @template T
 * @param {T[]} itens
 * @param {(item:T)=>IDBRequest} gravar
 * @param {()=>void} concluir
 * @param {()=>void} abortar
 */
function gravarEmPares(itens,gravar,concluir,abortar){
  let posicao=0,parado=false;
  function falhar(){if(!parado){parado=true;abortar();}}
  function proximo(){
    if(parado)return;
    try{
      if(posicao===itens.length){concluir();parado=true;return;}
      let restantes=Math.min(2,itens.length-posicao);
      const fim=posicao+restantes;
      while(posicao<fim){
        const pedido=gravar(itens[posicao++]);
        pedido.onsuccess=()=>{if(!parado&&--restantes===0)proximo();};
        pedido.onerror=falhar;
      }
    }catch{falhar();}
  }
  proximo();
}
module.exports={gravarEmPares};
