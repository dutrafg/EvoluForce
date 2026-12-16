// @ts-check
'use strict';
/** Faixas de navegação compartilhadas pelo CSS e pelo controlador do menu. */
const CONSULTAS=Object.freeze({
  compacto:'(max-width: 760px), (max-width: 950px) and (max-height: 500px)',
  medio:'(max-width: 1050px)',
  largo:'(min-width: 1051px)',
  'nao-compacto':'(min-width: 761px) and (min-height: 501px), (min-width: 951px)'
});
/** Expande os marcadores de media query sem deslocar as regras na cascata.
 * @param {string} css
 */
function expandirConsultas(css){return css.replace(/@media --ef-([a-z-]+)/g,(_,chave)=>{
  if(!Object.hasOwn(CONSULTAS,chave))throw Error('BREAKPOINT_DESCONHECIDO');
  return '@media '+CONSULTAS[/** @type {keyof typeof CONSULTAS} */(chave)];
});}
module.exports={CONSULTAS,expandirConsultas};
