// @ts-check
'use strict';
/** Recursos transitórios pertencem ao nó da tela, nunca a uma lista global forte. */
/** @type {WeakMap<Element,Array<()=>void>>} */
const recursos=new WeakMap();
/** Vincula a liberação ao ciclo de vida de um componente. @param {HTMLElement} no @param {()=>void} liberar */
function vincular(no,liberar){no.dataset.ciclo='true';const lista=recursos.get(no)||[];lista.push(liberar);recursos.set(no,lista);}
/** Libera timers, listeners externos e referências antes de substituir a árvore. @param {Element} raiz */
function liberarTela(raiz){for(const no of raiz.querySelectorAll('[data-ciclo]')){const lista=recursos.get(no)||[];recursos.delete(no);for(const fn of lista)try{fn();}catch{/* A limpeza de um recurso não impede os demais. */}}}
module.exports={vincular,liberarTela};
