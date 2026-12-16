// Testes independentes de referência e regressão da fundação.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto: crypto } = require('node:crypto');
const { diagnostico } = require('../src/diagnostico.cjs');
const { imc, rcq } = require('../src/antropometria.cjs');
const { massas } = require('../src/numeros.cjs');
const { gerarIdentidade } = require('../src/armazenamento/identidade.cjs');
const { validarEstado } = require('../src/armazenamento/repositorio.cjs');
const { sessaoBackup, importar } = require('../src/seguranca/backup.cjs');

/** Estado sintético de tamanho configurável para medir operações de backup. */
function estadoTeste(n) {
  const registros = [], reservas = {};
  for (let i = 0; i < n; i++) {
    const id = crypto.randomUUID();
    registros.push({ id, esquema: 2, revisao: 1, tipo: 'avaliado' });
    reservas[id] = crypto.randomUUID();
  }
  return { formato: 1, banco: 1, aplicativo: 'EvoluForce', linhagem: crypto.randomUUID(),
    revisao: 0, registros, reservas, excluidos: [], configuracoes: { tema: 'sistema' } };
}

test('Catálogo herdado executa todos os casos sem falha', () => {
  const r = diagnostico();
  assert.equal(r.fail, 0, JSON.stringify(r.resultados.filter(x => x.status === 'FAIL')));
  assert.ok(r.pass >= 207);
});
test('Referências matemáticas independentes e ausência', () => {
  assert.equal(imc(81, 180), 25);
  assert.equal(rcq(90, 100), 0.9);
  assert.deepEqual(massas(80, 25), { gordura: 20, livreDeGordura: 60 });
  assert.equal(massas(null, 25), null);
});
for (const n of [100, 1000, 10000, 50000]) {
  test('UUID v4 e unicidade amostral ' + n, () => {
    const ids = new Set();
    for (let i = 0; i < n; i++) {
      const id = gerarIdentidade(() => crypto.randomUUID(), ids);
      ids.add(id);
    }
    assert.equal(ids.size, n);
  });
}
test('Colisões repetidas encerram inclusão', () => {
  const id = crypto.randomUUID();
  assert.throws(() => gerarIdentidade(() => id, new Set([id])), /COLISAO_ID/);
});
test('Reservas e referências inconsistentes são recusadas', () => {
  const e = estadoTeste(2);
  delete e.reservas[e.registros[0].id];
  assert.throws(() => validarEstado(e), /RESERVAS_INVALIDAS/);
});
test('Backup autenticado recusa senha incorreta, truncamento e adulteração', async () => {
  const sessao = await sessaoBackup(crypto, 'senha-sintetica-123');
  const e = estadoTeste(100);
  const arquivo = await sessao.exportar(e);
  assert.deepEqual(await importar(crypto, 'senha-sintetica-123', JSON.stringify(arquivo)), e);
  await assert.rejects(importar(crypto, 'senha-incorreta-123', JSON.stringify(arquivo)), /NAO_AUTENTICADO/);
  await assert.rejects(importar(crypto, 'senha-sintetica-123', '{'));
  const alterado = { ...arquivo, cifra: (arquivo.cifra[0] === 'A' ? 'B' : 'A') + arquivo.cifra.slice(1) };
  await assert.rejects(importar(crypto, 'senha-sintetica-123', JSON.stringify(alterado)), /NAO_AUTENTICADO/);
  await assert.rejects(importar(crypto, 'senha-sintetica-123', JSON.stringify({ ...arquivo, app: 'Outro' })), /INCOMPATIVEL/);
  await assert.rejects(importar(crypto, 'senha-sintetica-123', JSON.stringify({ ...arquivo, formato: 9 })), /INCOMPATIVEL/);
  sessao.bloquear();
  await assert.rejects(sessao.exportar(e), /BLOQUEADO/);
});
test('Backup e restauração em memória com volumes suportados', async () => {
  const sessao = await sessaoBackup(crypto, 'senha-sintetica-123');
  const medidas = [];
  for (const n of [0, 100, 1000, 10000]) {
    const e = estadoTeste(n);
    const inicio = performance.now();
    const arquivo = await sessao.exportar(e);
    const meio = performance.now();
    const volta = await importar(crypto, 'senha-sintetica-123', JSON.stringify(arquivo));
    assert.equal(volta.registros.length, n);
    medidas.push({ n, backupMs: +(meio-inicio).toFixed(2), restauracaoComKdfMs: +(performance.now()-meio).toFixed(2),
      bytes: Buffer.byteLength(JSON.stringify(arquivo)), memoriaRss: process.memoryUsage().rss });
  }
  require('node:fs').mkdirSync('evidencias', { recursive: true });
  require('node:fs').writeFileSync('evidencias/desempenho.json', JSON.stringify(medidas, null, 2));
  sessao.bloquear();
});

test('Cofre bloqueia senha incorreta, adulteração e operações após bloqueio', async () => {
  const { criarCofre, abrirCofre } = require('../src/seguranca/cofre.cjs');
  const { fixture } = require('../src/verificacoes/relacional.cjs');
  const id = crypto.randomUUID(), senha = 'senha-sintetica-123';
  const sessao = await criarCofre(crypto, senha, id, fixture());
  const original = sessao.exportar();
  assert.equal((await sessao.listar()).length, 6);
  await assert.rejects(abrirCofre(crypto, 'senha-incorreta-123', original, id), /NAO_AUTENTICADO/);
  await assert.rejects(abrirCofre(crypto, senha, { ...original, revisao: 2 }, id), /NAO_AUTENTICADO/);
  await assert.rejects(abrirCofre(crypto, senha, original, crypto.randomUUID()), /INVALIDO/);
  const novo = await sessao.alterar([], fixture().map(({ id, revisao }) => ({ id, revisao })));
  assert.equal(novo.revisao, 2);
  assert.notEqual(novo.iv, original.iv);
  sessao.bloquear();
  await assert.rejects(sessao.listar(), /BLOQUEADO/);
  const reaberto = await abrirCofre(crypto, senha, novo, id);
  assert.equal((await reaberto.listar()).length, 0);
  reaberto.bloquear();
});
test('Datas civis independentes de fuso e limites numéricos', () => {
  const { formatarData } = require('../src/datas.cjs');
  for (const [entrada, esperado] of [
    ['2000-02-29', '29/02/2000'], ['1900-02-29', ''], ['2024-02-29', '29/02/2024'],
    ['2023-02-29', ''], ['0000-01-01', ''], ['0099-01-01', '01/01/0099'],
    ['2026-04-31', ''], ['2026-13-01', ''], ['2026-01-00', ''], [null, ''], ['01/01/2026', '']
  ]) assert.equal(formatarData(entrada), esperado);
});

test('Gerador de IV recusa repetição persistente', () => {
  const { criarGeradorIV } = require('../src/seguranca/envelope.cjs');
  const gerador = criarGeradorIV({ getRandomValues: bytes => bytes.fill(7) });
  assert.equal(gerador().length, 12);
  assert.throws(() => gerador(), /COLISAO_IV/);
});
