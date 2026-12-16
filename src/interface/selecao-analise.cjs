// @ts-check
'use strict';

/** Mantém a seleção compartilhada dos módulos principais. Uma ficha aberta
 * apenas sugere a seleção inicial; nunca substitui a escolha do profissional.
 * Ao trocar o cofre, a seleção anterior deve ser esquecida.
 */
function criarSelecaoAnalise(){
  let atual='';
  return Object.freeze({
    consultar:()=>atual,
    /** @param {string} id */
    selecionar(id){atual=id;},
    /** @param {string} id */
    sugerir(id){if(!atual)atual=id;},
    limpar(){atual='';}
  });
}
module.exports={criarSelecaoAnalise};
