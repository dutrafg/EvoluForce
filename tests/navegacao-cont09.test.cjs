'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { resolverRota, DESTINOS, LEGADOS, destinoAtivo } = require('../src/nucleo/modulos.cjs');
const { criarEstado } = require('../src/nucleo/estado.cjs');

// Acessos antigos convergem para a coleta atual sem criar um módulo paralelo.
test('CONT09: atalhos muscular e funcional resolvem para a avaliação unificada', () => {
  for (const rota of ['muscular','funcional','avaliacao-unificada']) {
    assert.equal(resolverRota('#'+rota), 'avaliar');
    assert.equal(criarEstado('#'+rota).consultar().rota, 'avaliar');
  }
  assert.equal(destinoAtivo('avaliar'), 'avaliacoes');
  assert.deepEqual(LEGADOS.map(m=>m.id), ['fisica']);
  assert.equal(resolverRota('#fisica'), 'fisica');
});

test('CONT09: sete destinos permanecem acessíveis e entradas não autorizadas são recusadas', () => {
  assert.deepEqual(DESTINOS.map(m=>m.id), ['inicio','avaliados','avaliacoes','evolucao','estatistica','biblioteca','configuracoes']);
  for (const rota of ['#muscular?id=1','#funcional/extra','https://example.com/#muscular','#__proto__']) {
    assert.equal(resolverRota(rota), 'inicio');
  }
  const estado = criarEstado('#muscular');
  let notificacoes = 0;
  estado.assinar(()=>notificacoes++);
  assert.equal(estado.navegar('#funcional'), false);
  assert.equal(notificacoes, 0);
  assert.equal(estado.navegar('#avaliacoes'), true);
  assert.equal(notificacoes, 1);
});
