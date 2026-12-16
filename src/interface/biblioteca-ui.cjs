// @ts-check
'use strict';
const {exigirElemento}=require('./dom.cjs');
const {criarAbas}=require('./abas.cjs');
const AREAS=Object.freeze([['equipamentos','Equipamentos'],['protocolos','Protocolos'],['calculadoras','Calculadoras']].map(x=>Object.freeze(x)));
/** Localiza áreas pelo identificador estável, sem depender da quantidade ou posição dos filhos.
 * @param {HTMLElement} painel
 */
function localizarAreas(painel){
  return AREAS.flatMap(([chave,nome])=>{
    const secao=painel.querySelector(`[data-aba="${chave}"]`);
    return secao instanceof HTMLElement&&secao.id?[{nome,painel:secao}]:[];
  });
}
/** A ausência do menu de abas não oculta as áreas disponíveis nem derruba a aplicação.
 * @param {Document} doc
 */
function iniciarBiblioteca(doc){
  const painel=exigirElemento(doc,'painel-biblioteca',HTMLElement);
  const nav=painel.querySelector('.abas-biblioteca');
  const areas=localizarAreas(painel);
  if(!(nav instanceof HTMLElement)){
    for(const area of areas)area.painel.hidden=false;
    return null;
  }
  nav.hidden=areas.length===0;
  return criarAbas(doc,nav,areas);
}
module.exports={iniciarBiblioteca,localizarAreas};
