// @ts-check
'use strict';
const {exigirElemento}=require('./dom.cjs');
const {criarAbas}=require('./abas.cjs');
/** Localiza áreas por identificador estável; blocos adicionais não impedem a inicialização. @param {Document} doc */
function iniciarBiblioteca(doc){
  const painel=exigirElemento(doc,'painel-biblioteca',HTMLElement);
  const nav=/** @type {HTMLElement} */(painel.querySelector('.abas-biblioteca'));
  const areas=[['equipamentos','Equipamentos'],['protocolos','Protocolos'],['calculadoras','Calculadoras']].flatMap(([chave,nome])=>{
    const secao=painel.querySelector(`[data-aba="${chave}"]`);
    return secao instanceof HTMLElement?[{nome,painel:secao}]:[];
  });
  criarAbas(doc,nav,areas);
}
module.exports={iniciarBiblioteca};
