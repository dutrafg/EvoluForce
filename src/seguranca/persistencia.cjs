// @ts-check
'use strict';

const { idValido } = require('../armazenamento/contrato.cjs');
const { normalizarEnvelope } = require('./envelope.cjs');
/** @typedef {import('./envelope.cjs').Envelope} Envelope */
const PREFIXO = 'evoluforce-f04-cofre-ensaio-';
const LOJA = 'cofre';

/** Abre banco exclusivo de ensaio. Nunca migra ou acessa os bancos de dados anteriores. @param {IDBFactory} fabrica @param {string} id @returns {Promise<IDBDatabase>} */
function abrirPersistencia(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.open(PREFIXO + id, 1);
    let bloqueado = false;
    pedido.onblocked = () => { bloqueado = true; reject(new Error('BANCO_BLOQUEADO')); };
    pedido.onerror = () => reject(new Error('ABERTURA_FALHOU'));
    pedido.onupgradeneeded = () => {
      if (bloqueado) { pedido.transaction?.abort(); return; }
      pedido.result.createObjectStore(LOJA);
    };
    pedido.onsuccess = () => {
      if (bloqueado) { pedido.result.close(); return; }
      pedido.result.onversionchange = () => pedido.result.close();
      resolve(pedido.result);
    };
  });
}

/** Persiste somente envelopes; comparação integral da versão anterior ocorre na mesma transação. @param {IDBDatabase} banco */
function criarPersistencia(banco) {
  const id = banco.name.slice(PREFIXO.length);
  if (!banco.name.startsWith(PREFIXO) || !idValido(id) || banco.version !== 1) throw new Error('SANDBOX_INVALIDO');
  /** @template T @param {IDBTransactionMode} modo @param {(loja:IDBObjectStore, atual:Envelope|null)=>T} operar @returns {Promise<T>} */
  function executar(modo, operar) {
    return new Promise((resolve, reject) => {
      const tx = banco.transaction(LOJA, modo);
      const loja = tx.objectStore(LOJA);
      /** @type {T} */
      let resultado;
      let codigo = 'TRANSACAO_ABORTADA';
      tx.oncomplete = () => resolve(resultado);
      tx.onabort = () => reject(new Error(codigo));
      const pedido = loja.get('snapshot');
      pedido.onsuccess = () => {
        try {
          const atual = pedido.result === undefined ? null : normalizarEnvelope(pedido.result);
          if (pedido.result !== undefined && (!atual || atual.cofreId !== id)) throw new Error('COFRE_INVALIDO');
          resultado = operar(loja, atual);
        } catch (erro) { codigo = erro instanceof Error ? erro.message : 'OPERACAO_INVALIDA'; tx.abort(); }
      };
    });
  }
  return Object.freeze({
    ler() { return executar('readonly', (_, atual) => atual); },
    /** Não aceita gravação cega nem envelope de outro cofre. @param {unknown} entrada @param {unknown} anterior */
    gravar(entrada, anterior = null) {
      const novo = normalizarEnvelope(entrada);
      const esperado = anterior === null ? null : normalizarEnvelope(anterior);
      if (!novo || novo.cofreId !== id || (anterior !== null && (!esperado || esperado.cofreId !== id)) || novo.revisao !== (esperado?.revisao ?? 0) + 1 || (esperado && (novo.sal !== esperado.sal || novo.iv === esperado.iv))) return Promise.reject(new Error('ENVELOPE_INVALIDO'));
      return executar('readwrite', (loja, atual) => {
        if (JSON.stringify(atual) !== JSON.stringify(esperado)) throw new Error('CONFLITO_REVISAO');
        loja.put(novo, 'snapshot');
        return novo.revisao;
      });
    },
  });
}

/** Remove somente banco descartável. @param {IDBFactory} fabrica @param {string} id @returns {Promise<void>} */
function removerPersistencia(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.deleteDatabase(PREFIXO + id);
    pedido.onsuccess = () => resolve();
    pedido.onerror = () => reject(new Error('EXCLUSAO_FALHOU'));
    pedido.onblocked = () => reject(new Error('EXCLUSAO_BLOQUEADA'));
  });
}

module.exports = { abrirPersistencia, criarPersistencia, removerPersistencia };
