// @ts-check
'use strict';

const { VERSAO_ESQUEMA, LIMITE_LOTE, idValido, valorValido, revisaoValida, normalizarRegistro } = require('./contrato.cjs');
const STORE = 'registros-sinteticos';
const PREFIXO = 'evoluforce-f04-sandbox-';
/** @typedef {import('./contrato.cjs').RegistroSintetico} RegistroSintetico */

/** Abre somente um banco de ensaio identificado por UUID; nunca acessa bancos de produção. @param {IDBFactory} fabrica @param {string} id @returns {Promise<IDBDatabase>} */
function abrirBanco(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.open(PREFIXO + id, VERSAO_ESQUEMA);
    let recusado = false;
    pedido.onupgradeneeded = () => {
      if (recusado) { pedido.transaction?.abort(); return; }
      if (!pedido.result.objectStoreNames.contains(STORE)) pedido.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    pedido.onerror = () => reject(new Error('ABERTURA_FALHOU'));
    pedido.onblocked = () => { recusado = true; reject(new Error('BANCO_BLOQUEADO')); };
    pedido.onsuccess = () => {
      const banco = pedido.result;
      if (recusado) { banco.close(); return; }
      banco.onversionchange = () => banco.close();
      resolve(banco);
    };
  });
}

/** Executa operação e confirma somente após commit; abortos nunca retornam sucesso. @template T @param {IDBDatabase} banco @param {IDBTransactionMode} modo @param {(loja:IDBObjectStore, confirmar:(valor:T)=>void, abortar:(codigo:string)=>void)=>void} operar @returns {Promise<T>} */
function transacao(banco, modo, operar) {
  return new Promise((resolve, reject) => {
    const tx = banco.transaction(STORE, modo);
    /** @type {T} */
    let resultado;
    let codigo = 'TRANSACAO_ABORTADA';
    tx.oncomplete = () => resolve(resultado);
    tx.onabort = () => reject(new Error(codigo));
    try {
      operar(tx.objectStore(STORE), (valor) => { resultado = valor; }, (motivo) => { codigo = motivo; tx.abort(); });
    } catch {
      codigo = 'OPERACAO_INVALIDA';
      tx.abort();
    }
  });
}

/** Repositório de ensaio. A criação não aceita dados clínicos nem troca de nome de banco. @param {IDBDatabase} banco */
function criarRepositorio(banco) {
  if (!banco.name.startsWith(PREFIXO) || !idValido(banco.name.slice(PREFIXO.length)) || banco.version !== VERSAO_ESQUEMA) throw new Error('SANDBOX_INVALIDO');
  /** Insere lote inteiro de forma atômica; duplicatas abortam todas as gravações. @param {unknown[]} entradas */
  function inserirLote(entradas) {
    if (!Array.isArray(entradas) || entradas.length < 1 || entradas.length > LIMITE_LOTE) return Promise.reject(new Error('LOTE_INVALIDO'));
    const registros = Array.from(entradas, normalizarRegistro);
    if (registros.some((r) => !r || r.revisao !== 1)) return Promise.reject(new Error('REGISTRO_INVALIDO'));
    return transacao(banco, 'readwrite', (loja, confirmar) => {
      for (const registro of registros) loja.add(registro);
      confirmar(registros.length);
    });
  }

  /** Consulta um registro por chave imutável e valida a saída. @param {string} id @returns {Promise<RegistroSintetico|null>} */
  function buscar(id) {
    if (!idValido(id)) return Promise.reject(new Error('ID_INVALIDO'));
    return transacao(banco, 'readonly', (loja, confirmar, abortar) => {
      const req = loja.get(id);
      req.onsuccess = () => {
        const registro = normalizarRegistro(req.result);
        if (req.result !== undefined && !registro) { abortar('REGISTRO_CORROMPIDO'); return; }
        confirmar(registro);
      };
    });
  }

  /** Conta sem carregar registros inteiros. @returns {Promise<number>} */
  function contar() {
    return transacao(banco, 'readonly', (loja, confirmar) => {
      const req = loja.count();
      req.onsuccess = () => confirmar(req.result);
    });
  }

  /** Atualiza ou exclui com revisão esperada dentro da mesma transação. @param {string} id @param {number} revisao @param {number|null} valor @returns {Promise<RegistroSintetico|null>} */
  function modificar(id, revisao, valor) {
    if (!idValido(id) || !revisaoValida(revisao) || (valor !== null && !valorValido(valor))) return Promise.reject(new Error('ALTERACAO_INVALIDA'));
    return transacao(banco, 'readwrite', (loja, confirmar, abortar) => {
      const req = loja.get(id);
      req.onsuccess = () => {
        const atual = normalizarRegistro(req.result);
        if (!atual) { abortar(req.result === undefined ? 'NAO_ENCONTRADO' : 'REGISTRO_CORROMPIDO'); return; }
        if (atual.revisao !== revisao) { abortar('CONFLITO_REVISAO'); return; }
        if (valor === null) { loja.delete(id); confirmar(null); return; }
        const novo = { id, revisao: revisao + 1, valor };
        if (!revisaoValida(novo.revisao)) { abortar('LIMITE_REVISAO'); return; }
        loja.put(novo);
        confirmar(novo);
      };
    });
  }
  return Object.freeze({ inserirLote, buscar, contar, modificar });
}

/** Remove exclusivamente o banco descartável; resolve após exclusão efetiva. @param {IDBFactory} fabrica @param {string} id @returns {Promise<void>} */
function removerBanco(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.deleteDatabase(PREFIXO + id);
    pedido.onsuccess = () => resolve();
    pedido.onerror = () => reject(new Error('EXCLUSAO_FALHOU'));
    pedido.onblocked = () => reject(new Error('EXCLUSAO_BLOQUEADA'));
  });
}

module.exports = { abrirBanco, criarRepositorio, removerBanco };
