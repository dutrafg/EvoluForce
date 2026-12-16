// @ts-check
'use strict';

const { criarCofre, abrirCofre } = require('./cofre.cjs');
const { abrirPersistencia, criarPersistencia, removerPersistencia } = require('./persistencia.cjs');
const { criarFixture } = require('../armazenamento/ensaio-relacional.cjs');

/** Ensaio real de Web Crypto e IndexedDB, com segredo aleatório descartável e registros fictícios. @param {Crypto} crypto @param {IDBFactory} fabrica */
async function ensaiarCofre(crypto, fabrica) {
  const id = crypto.randomUUID();
  const senha = crypto.randomUUID() + crypto.randomUUID();
  /** @type {IDBDatabase|null} */
  let banco = null;
  /** @type {ReturnType<typeof criarCofre> extends Promise<infer T> ? T|null : never} */
  let sessao = null;
  try {
    const dados = criarFixture(() => crypto.randomUUID());
    sessao = await criarCofre(crypto, senha, id, dados);
    banco = await abrirPersistencia(fabrica, id);
    const persistencia = criarPersistencia(banco);
    const original = sessao.exportar();
    await persistencia.gravar(original);
    const novo = await sessao.alterar([], dados.map(({ id, revisao }) => ({ id, revisao })));
    await persistencia.gravar(novo, original);
    sessao.bloquear();
    banco.close();
    banco = await abrirPersistencia(fabrica, id);
    const salvo = await criarPersistencia(banco).ler();
    sessao = await abrirCofre(crypto, senha, salvo, id);
    return (await sessao.listar()).length === 0 && salvo?.revisao === 2;
  } finally {
    sessao?.bloquear();
    banco?.close();
    await removerPersistencia(fabrica, id);
  }
}

module.exports = { ensaiarCofre };
