// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');

/** Controla apenas a apresentação do menu; as rotas continuam no núcleo da aplicação.
 * Em telas estreitas, recolhe a navegação após selecionar um módulo ou pressionar Escape.
 * @param {Document} doc
 * @param {Window} ambiente
 */
function iniciarMenuCompacto(doc, ambiente) {
  const botao = exigirElemento(doc, 'menu-compacto', HTMLButtonElement);
  const menu = exigirElemento(doc, 'menu', HTMLElement);
  const contenedor = menu.closest('.lateral');
  if (!(contenedor instanceof HTMLElement)) throw new Error('MENU_SEM_CONTEXTO');
  const lateral = contenedor;
  const estreito = ambiente.matchMedia('(max-width: 760px), (max-width: 950px) and (max-height: 500px)');
  /** @param {boolean} aberto */
  function aplicar(aberto) {
    botao.setAttribute('aria-expanded', String(aberto));
    lateral.dataset.menuAberto = String(aberto);
  }
  function fechar() { aplicar(false); }
  botao.addEventListener('click', () => aplicar(botao.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', evento => {
    if (evento.target instanceof Element && evento.target.closest('a[href]') && estreito.matches) {
      fechar(); botao.focus();
    }
  });
  // Não rouba foco nem impede a ação de um toque no conteúdo.
  doc.addEventListener('click', evento => {
    if(estreito.matches && botao.getAttribute('aria-expanded')==='true' && evento.target instanceof Node && !menu.contains(evento.target) && !botao.contains(evento.target))fechar();
  });
  doc.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && estreito.matches && botao.getAttribute('aria-expanded') === 'true') {
      fechar(); botao.focus();
    }
  });
  estreito.addEventListener('change', fechar);
  fechar();
  return fechar;
}
module.exports = { iniciarMenuCompacto };
