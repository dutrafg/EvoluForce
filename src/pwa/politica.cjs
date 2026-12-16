// @ts-check
'use strict';

// Lista fechada: o cache não recebe avaliações, backups ou endereços externos.
const RECURSOS = Object.freeze(['index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-maskable-512.png']);

/** Verifica se a distribuição e o contexto permitem registrar um Service Worker. */
/** @param {string} distribuicao @param {string} protocolo @param {boolean} seguro @param {boolean} suporte */
function permitePwa(distribuicao, protocolo, seguro, suporte) {
  return distribuicao === 'pwa' && ['https:', 'http:'].includes(protocolo) && seguro === true && suporte === true;
}

/** Identifica exclusivamente recursos estáticos da distribuição, dentro do escopo. */
/** @param {string} endereco @param {string} escopo */
function recursoLocal(endereco, escopo) {
  try {
    const base = new URL(escopo);
    const url = new URL(endereco);
    if (!['https:', 'http:'].includes(base.protocol) || !base.pathname.endsWith('/') ||
      base.username || base.password || base.search || base.hash || url.username || url.password ||
      url.origin !== base.origin || url.search || url.hash) return null;
    if (url.pathname === base.pathname) return 'index.html';
    return RECURSOS.find((nome) => new URL(nome, base).pathname === url.pathname) || null;
  } catch {
    return null;
  }
}

/** Isola caches de instalações distintas, inclusive em subdiretórios do mesmo domínio. */
/** @param {string} escopo */
function prefixoCache(escopo) {
  return `evoluforce-pwa:${encodeURIComponent(new URL(escopo).href)}:`;
}

/** Retorna somente caches antigos desta instalação, nunca de outro aplicativo. */
/** @param {string[]} nomes @param {string} escopo @param {string} atual */
function cachesAntigos(nomes, escopo, atual) {
  const prefixo = prefixoCache(escopo);
  return nomes.filter((nome) => nome.startsWith(prefixo) && nome !== atual);
}

module.exports = { RECURSOS, permitePwa, recursoLocal, prefixoCache, cachesAntigos };
