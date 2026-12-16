// @ts-check
'use strict';
// O build inclui a política central de recursos e isolamento de cache.
/* POLITICA */
const contexto = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));
const ESCOPO = contexto.registration.scope;
const PREFIXO = prefixoCache(ESCOPO);
const CACHE = PREFIXO + '0.20.49-cont.14';

// A instalação só é confirmada se todos os recursos locais estiverem disponíveis.
contexto.addEventListener('install', evento => {
  evento.waitUntil(caches.open(CACHE).then(cache => cache.addAll(RECURSOS.map(nome =>
    new Request(new URL(nome, ESCOPO), { cache: 'reload', redirect: 'error', credentials: 'same-origin' })))));
});

// Preserva caches de outros aplicativos e de outras instalações.
contexto.addEventListener('activate', evento => {
  evento.waitUntil((async () => {
    await Promise.all(cachesAntigos(await caches.keys(), ESCOPO, CACHE).map(nome => caches.delete(nome)));
    await contexto.clients.claim();
  })());
});

// Ativação manual aceita exclusivamente mensagem da interface no mesmo escopo.
contexto.addEventListener('message', evento => {
  const dados = evento.data, origem = evento.source;
  if (!dados || typeof dados !== 'object' || Array.isArray(dados) ||
    !Object.hasOwn(dados, 'tipo') || dados.tipo !== 'EVOLUFORCE_ATIVAR' ||
    !origem || !('url' in origem) || typeof origem.url !== 'string') return;
  try {
    const url = new URL(origem.url);
    url.hash = '';
    if (recursoLocal(url.href, ESCOPO) === 'index.html') evento.waitUntil(contexto.skipWaiting());
  } catch { /* Uma origem inválida não pode ativar a versão. */ }
});

// Não intercepta gravações, backups ou informações de avaliados.
contexto.addEventListener('fetch', evento => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const nome = recursoLocal(pedido.url, ESCOPO);
  if (!nome) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(new URL(nome, ESCOPO)) || fetch(pedido);
  })());
});
