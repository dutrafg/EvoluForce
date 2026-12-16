// Ensaios de regressão do worker distribuído em VM; não homologam o navegador nativo.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { build } = require('../tools/build.cjs');
const ESCOPO = 'https://ensaio.example/app/';
/** Carrega o worker efetivamente distribuído e observa seus eventos. */
function ambiente() {
  const eventos = new Map(), pedidos = [], apagados = [];
  let ativacoes = 0;
  const cache = { addAll: async itens => { pedidos.push(...itens); }, match: async () => new Response('local') };
  const self = { registration: { scope: ESCOPO }, addEventListener: (nome, fn) => eventos.set(nome, fn),
    skipWaiting: async () => { ativacoes++; }, clients: { claim: async () => {} } };
  const caches = { open: async () => cache, keys: async () => ['outro-app', 'evoluforce-pwa:'+encodeURIComponent(ESCOPO)+':antigo'], delete: async nome => { apagados.push(nome); } };
  vm.runInNewContext(fs.readFileSync('dist/pwa/sw.js','utf8'), { self, caches, Request, Response, URL, fetch });
  /** Dispara evento e aguarda o trabalho declarado pelo worker. */
  async function emitir(nome, dados = {}) {
    let espera;
    eventos.get(nome)({...dados, waitUntil: p => { espera = p; }, respondWith: p => { espera = p; }});
    return espera;
  }
  return { emitir, pedidos, apagados, ativacoes: () => ativacoes };
}
build();
test('Worker: instalação recusa redirecionamento de recursos', async () => {
  const a = ambiente(); await a.emitir('install');
  assert.equal(a.pedidos.length,5);
  assert.ok(a.pedidos.every(p => p.redirect === 'error' && p.credentials === 'same-origin' && p.url.startsWith(ESCOPO)));
});
test('Worker: mensagem externa ou malformada não ativa revisão', async () => {
  const a = ambiente();
  for (const source of [null, {url:'https://outro.example/'}, {url:'https://ensaio.example/fora/index.html'}, {url:ESCOPO+'backup.json'}, {url:ESCOPO+'index.html?x=1'}]) {
    await a.emitir('message',{data:{tipo:'EVOLUFORCE_ATIVAR'},source});
  }
  await a.emitir('message',{data:null,source:{url:ESCOPO+'index.html'}});
  assert.equal(a.ativacoes(),0);
});
test('Worker: comando válido da interface ativa revisão uma vez', async () => {
  const a = ambiente(); await a.emitir('message',{data:{tipo:'EVOLUFORCE_ATIVAR'},source:{url:ESCOPO+'index.html#avaliados'}}); assert.equal(a.ativacoes(),1);
});
test('Worker: não intercepta dados e preserva cache de outro app', async () => {
  const a = ambiente();
  for(const request of [new Request(ESCOPO+'backup.json'),new Request(ESCOPO+'index.html?x=1'),new Request('https://outro.example/index.html'),new Request(ESCOPO+'index.html',{method:'POST'})]) assert.equal(await a.emitir('fetch',{request}),undefined);
  assert.equal(await (await a.emitir('fetch',{request:new Request(ESCOPO+'index.html')})).text(),'local');
  await a.emitir('activate'); assert.deepEqual(a.apagados,['evoluforce-pwa:'+encodeURIComponent(ESCOPO)+':antigo']);
});
