// @ts-check
'use strict';
/** Calcula o destino do teclado sem depender de DOM ou dados de avaliados.
 * @param {number} atual @param {number} total @param {string} tecla
 */
function destinoTeclado(atual,total,tecla){
  if(!Number.isInteger(total)||total<=0||!Number.isInteger(atual)||atual<0||atual>=total)return -1;
  if(tecla==='Home')return 0;
  if(tecla==='End')return total-1;
  if(['ArrowRight','ArrowDown'].includes(tecla))return (atual+1)%total;
  if(['ArrowLeft','ArrowUp'].includes(tecla))return (atual+total-1)%total;
  return -1;
}
/** Componente de abas: seleção, semântica e teclado em uma única implementação.
 * Os painéis permanecem no contêiner de origem e preservam seus ouvintes.
 * @param {Document} doc @param {HTMLElement} nav
 * @param {{nome:string,painel:HTMLElement}[]} areas
 * @param {{orientacao?:'horizontal'|'vertical',aoSelecionar?:(indice:number)=>void}} [opcoes]
 */
function criarAbas(doc,nav,areas,opcoes={}){
  nav.setAttribute('role','tablist');
  nav.setAttribute('aria-orientation',opcoes.orientacao||'horizontal');
  nav.replaceChildren();
  const botoes=areas.map(({nome,painel})=>{
    const botao=doc.createElement('button');
    botao.type='button';botao.className='secundario';botao.textContent=nome;
    botao.id=painel.id+'-aba';botao.setAttribute('role','tab');
    botao.setAttribute('aria-controls',painel.id);
    painel.setAttribute('role','tabpanel');painel.setAttribute('aria-labelledby',botao.id);
    nav.append(botao);return botao;
  });
  /** @param {number} indice @param {boolean} [notificar] */
  function selecionar(indice,notificar=true){
    if(!Number.isInteger(indice)||!areas[indice])return false;
    areas.forEach(({painel},i)=>{painel.hidden=i!==indice;});
    botoes.forEach((b,i)=>{b.setAttribute('aria-selected',String(i===indice));b.tabIndex=i===indice?0:-1;});
    if(notificar)opcoes.aoSelecionar?.(indice);
    return true;
  }
  botoes.forEach((b,i)=>{
    b.addEventListener('click',()=>selecionar(i));
    b.addEventListener('keydown',e=>{
      const destino=destinoTeclado(i,botoes.length,e.key);
      if(destino<0)return;
      e.preventDefault();selecionar(destino);botoes[destino].focus();
    });
  });
  selecionar(0,false);
  return Object.freeze({selecionar});
}
module.exports={criarAbas,destinoTeclado};
