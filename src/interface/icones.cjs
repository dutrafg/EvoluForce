// @ts-check
'use strict';

// Desenhos vetoriais locais, sem fontes de ícones ou bibliotecas externas.
const ICONES = Object.freeze({
  inicio: 'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
  avaliados: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',
  avaliacoes: 'M8 4H5v17h14V4h-3 M9 2h6v5H9Z M8 12h8 M8 16h8',
  avaliar: 'M8 4H5v17h14V4h-3 M9 2h6v5H9Z M8 12h8 M8 16h8',
  fisica: 'M3 8h18v8H3Z M7 8v3 M11 8v5 M15 8v3 M19 8v5',
  muscular: 'M6 8v8 M3 10v4 M6 12h12 M18 8v8 M21 10v4',
  funcional: 'M16 5a2 2 0 1 0-4 0 2 2 0 0 0 4 0 M7 10l5-3 4 5 5 1 M12 7l-2 7 5 3 2 4 M10 14l-3 6H3',
  evolucao: 'M3 3v18h18 M6 15l5-5 4 3 6-7 M17 6h4v4',
  estatistica: 'M3 3v18h18 M7 17v-5h3v5 M12 17V8h3v9 M17 17V5h3v12',
  laboratorio: 'M9 3h6 M10 3v8L4 20q0 1 2 1h12q2 0 2-1l-6-9V3 M8 16h8',
  biblioteca: 'M9 3h6 M10 3v8L4 20q0 1 2 1h12q2 0 2-1l-6-9V3 M8 16h8',
  configuracoes: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
});

/** Constrói ícone decorativo por APIs SVG, sem inserir HTML arbitrário. */
/** @param {Document} doc @param {string} id */
function criarIcone(doc, id) {
  if (!Object.hasOwn(ICONES, id)) return null;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  const caminho = doc.createElementNS(ns, 'path');
  for (const [chave, valor] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'icone-menu' })) {
    svg.setAttribute(chave, valor);
  }
  caminho.setAttribute('d', ICONES[/** @type {keyof typeof ICONES} */ (id)]);
  svg.append(caminho);
  return svg;
}

module.exports = { ICONES, criarIcone };
