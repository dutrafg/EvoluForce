'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('fake-indexeddb/auto');

const { decimal, novoId } = require('../src/nucleo/contratos.cjs');
const { analisar } = require('../src/longitudinal/motor.cjs');
const { vo2Cooper } = require('../src/cientifico/motor.cjs');
const { auditarNormas } = require('../src/funcional/sft-normas.cjs');
const { abrirBanco } = require('../src/armazenamento/indexeddb.cjs');
const { Repositorio } = require('../src/armazenamento/repositorio.cjs');
const diagnostico = require('../src/diagnostico/central.cjs');

const RAIZ = path.resolve(__dirname, '..');

test('beta.2 HOM05: percentual bloqueado quando linha de base é negativa ou zero', () => {
  const negativo = analisar([
    { data: '2025-01-01', valor: -10, origem: 'a' },
    { data: '2025-02-01', valor: -5, origem: 'a' }
  ]);
  assert.equal(negativo.diferenca, 5);
  assert.equal(negativo.percentual, null);

  const cruzaZero = analisar([
    { data: '2025-01-01', valor: -2, origem: 'a' },
    { data: '2025-02-01', valor: 2, origem: 'a' }
  ]);
  assert.equal(cruzaZero.diferenca, 4);
  assert.equal(cruzaZero.percentual, null);

  const positivo = analisar([
    { data: '2025-01-01', valor: 10, origem: 'a' },
    { data: '2025-02-01', valor: 15, origem: 'a' }
  ]);
  assert.equal(positivo.diferenca, 5);
  assert.equal(positivo.percentual, 50);
});

test('beta.2 HOM05: espaços em branco tratados como ausência em decimal() e limites de Cooper/SFT', () => {
  assert.equal(decimal('   '), null);
  assert.equal(decimal('\t\n '), null);
  assert.equal(vo2Cooper(505), null);
  const v = vo2Cooper(2400);
  assert.ok(v && v.estimativa === true && Math.abs(v.valor - 42.3544) < 0.01);
  const sft = auditarNormas();
  assert.equal(sft.integridade, true);
  assert.equal(sft.encontrados.length, 8);
});

test('beta.2 HOM02: cabeçalhos HTTP de segurança no vercel.json e limpeza de avisoBackup ao bloquear', async () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
  const globalRule = vercel.headers.find((h) => h.source === '/(.*)');
  assert.ok(globalRule, 'Regra global de cabeçalhos ausente');
  const map = Object.fromEntries(globalRule.headers.map((h) => [h.key, h.value]));
  assert.ok(map['Content-Security-Policy']?.includes("frame-ancestors 'none'"));
  assert.equal(map['X-Content-Type-Options'], 'nosniff');
  assert.equal(map['Referrer-Policy'], 'no-referrer');
  assert.ok(map['Permissions-Policy']?.includes('camera=()'));

  const db = await abrirBanco('ef-beta2-lock-' + novoId());
  const repo = new Repositorio(db);
  await repo.desbloquear('senha-ficticia-beta2-123');
  repo.avisoBackup = 'Aviso simulado de sessão anterior';
  repo.bloquear();
  assert.equal(repo.avisoBackup, null);
  db.close();
});

test('beta.2 HOM07: Service Worker possui fallback offline para navegações', () => {
  const sw = fs.readFileSync(path.join(RAIZ, 'public/sw.js'), 'utf8');
  assert.ok(sw.includes("evento.request.mode==='navigate'"));
  assert.ok(sw.includes("cache.match('./index.html')"));
});

test('beta.2 HOM08/Diagnóstico: todos os itens retornam contrato completo de metadados', async () => {
  const itens = await diagnostico.executar('rapido');
  assert.ok(itens.length >= 15);
  for (const item of itens) {
    assert.ok(typeof item.id === 'string' && item.id.startsWith('D'));
    assert.ok(typeof item.nome === 'string' && item.nome.length > 0);
    assert.ok(typeof item.modulo === 'string' && item.modulo.length > 0);
    assert.ok(typeof item.objetivo === 'string' && item.objetivo.length > 0);
    assert.ok(['SINTETICO', 'SIMULADO', 'NATIVO', 'AMBIENTAL', 'EXTERNO'].includes(String(item.natureza)));
    assert.ok(['PASS', 'FAIL', 'WARN', 'BLOQUEADO', 'NAO_EXECUTADO'].includes(item.estado));
    assert.ok(typeof item.evidencia === 'string' && item.evidencia.length > 0);
  }
  const externos = itens.filter((i) => i.natureza === 'EXTERNO');
  assert.equal(externos.length, 7);
  assert.ok(externos.every((e) => e.estado === 'BLOQUEADO' && typeof e.limitacoes === 'string'));
});
