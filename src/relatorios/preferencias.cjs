// @ts-check
'use strict';
const {camposProprios}=require('../armazenamento/esquema.cjs');
/** @typedef {{nome:string,cref:string,estabelecimento:string,contato:string,cor:string,logo:string}} Preferencias */
/** Valores iniciais sem identificação profissional fixa. @returns {Preferencias} */
function padrao(){return {nome:'',cref:'',estabelecimento:'',contato:'',cor:'#17568c',logo:''};}
/** Lê preferências limitadas. O logotipo opcional é JPEG convertido localmente.
 * @param {unknown} entrada @returns {Preferencias}
 */
function validar(entrada){
  const p=camposProprios(entrada);
  if(!p||Object.keys(p).length!==6||!['nome','cref','estabelecimento','contato','cor','logo'].every(k=>typeof p[k]==='string')||
    ['nome','cref','estabelecimento','contato'].some(k=>String(p[k]).length>150)||
    !/^#[0-9a-fA-F]{6}$/.test(String(p.cor))||String(p.logo).length>180000||
    (p.logo!==''&&!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(String(p.logo))))throw Error('PREFERENCIAS_INVALIDAS');
  return /** @type {Preferencias} */({...p});
}
module.exports={padrao,validar};
