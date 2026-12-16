// @ts-check
'use strict';

const { idValido } = require('./contrato.cjs');
const { ESQUEMA_RELACIONAL, MAX_REGISTROS, validarColecao, planejarAlteracao, normalizarEntidade, normalizarExclusao } = require('./esquema.cjs');
const { migrarColecao } = require('./migracoes.cjs');
const PREFIXO = 'evoluforce-f04-relacional-';
const LOJA = 'entidades';

/** Abre exclusivamente um banco de ensaio; migra em transação de versão, sem excluir dados. @param {IDBFactory} fabrica @param {string} id @returns {Promise<IDBDatabase>} */
function abrirRelacional(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.open(PREFIXO + id, ESQUEMA_RELACIONAL);
    let recusado = false;
    pedido.onblocked = () => { recusado = true; reject(new Error('BANCO_BLOQUEADO')); };
    pedido.onerror = () => reject(new Error('ABERTURA_OU_MIGRACAO_FALHOU'));
    pedido.onupgradeneeded = (evento) => {
      const tx = pedido.transaction;
      if (!tx) return;
      if (recusado) { tx.abort(); return; }
      try {
        if (evento.oldVersion === 0) {
          pedido.result.createObjectStore(LOJA, { keyPath: 'id' }).createIndex('tipo', 'tipo');
          return;
        }
        if (evento.oldVersion !== 1) { tx.abort(); return; }
        const loja = tx.objectStore(LOJA);
        if (loja.keyPath !== 'id' || loja.autoIncrement) { tx.abort(); return; }
        const contagem = loja.count();
        contagem.onsuccess = () => {
          if (contagem.result > MAX_REGISTROS) { tx.abort(); return; }
          const leitura = loja.getAll();
          leitura.onsuccess = () => {
            try {
              const migrados = migrarColecao(leitura.result, 1);
              loja.createIndex('tipo', 'tipo');
              for (const r of migrados) loja.put(r);
            } catch { tx.abort(); }
          };
        };
      } catch { tx.abort(); }
    };
    pedido.onsuccess = () => {
      const banco = pedido.result;
      if (recusado) { banco.close(); return; }
      banco.onversionchange = () => banco.close();
      resolve(banco);
    };
  });
}

/** Repositório isolado e limitado; leitura e validação do conjunto ocorrem na mesma transação.
 * A estratégia de coleção integral é apenas para ensaio, não para grandes bases clínicas.
 * @param {IDBDatabase} banco
 */
function criarRelacional(banco) {
  if (!banco.name.startsWith(PREFIXO) || !idValido(banco.name.slice(PREFIXO.length)) || banco.version !== ESQUEMA_RELACIONAL) throw new Error('SANDBOX_INVALIDO');
  /** @template T @param {IDBTransactionMode} modo @param {(loja:IDBObjectStore, registros:unknown[])=>T} operar @returns {Promise<T>} */
  function executar(modo, operar) {
    return new Promise((resolve, reject) => {
      const tx = banco.transaction(LOJA, modo);
      const loja = tx.objectStore(LOJA);
      /** @type {T} */
      let resultado;
      let codigo = 'TRANSACAO_ABORTADA';
      tx.oncomplete = () => resolve(resultado);
      tx.onabort = () => reject(new Error(codigo));
      const contagem = loja.count();
      contagem.onsuccess = () => {
        if (contagem.result > MAX_REGISTROS) { codigo = 'LIMITE_REGISTROS'; tx.abort(); return; }
        const leitura = loja.getAll();
        leitura.onsuccess = () => {
          try { resultado = operar(loja, leitura.result); }
          catch (erro) { codigo = erro instanceof Error ? erro.message : 'OPERACAO_INVALIDA'; tx.abort(); }
        };
      };
    });
  }
  /** Retorna registros validados e independentes; falha se houver corrupção. */
  function listar() { return executar('readonly', (_, registros) => validarColecao(registros)); }
  /** Efetiva lote com revisão e referências conferidas, somente após commit. @param {unknown[]} entradas @param {unknown[]} [exclusoes] */
  function alterar(entradas, exclusoes = []) {
    // Captura uma cópia validada na fronteira para evitar mutação enquanto aguarda a transação.
    // O planejamento definitivo é realizado novamente com o estado persistido.
    /** @type {unknown[]} */
    let salvar, apagar;
    try {
      if (!Array.isArray(entradas) || !Array.isArray(exclusoes) || entradas.length + exclusoes.length > MAX_REGISTROS) throw new Error('LOTE_INVALIDO');
      salvar = Array.from(entradas, (r) => { const n = normalizarEntidade(r); if (!n) throw new Error('ENTIDADE_INVALIDA'); return n; });
      apagar = Array.from(exclusoes, (r) => { const n = normalizarExclusao(r); if (!n) throw new Error('EXCLUSAO_INVALIDA'); return n; });
    } catch (erro) { return Promise.reject(erro); }
    return executar('readwrite', (loja, registros) => {
      const plano = planejarAlteracao(registros, salvar, apagar);
      for (const id of plano.excluir) loja.delete(id);
      for (const r of plano.salvar) loja.put(r);
      return plano.total;
    });
  }
  return Object.freeze({ listar, alterar });
}

/** Exclui exclusivamente um banco descartável, após fechamento das conexões. @param {IDBFactory} fabrica @param {string} id @returns {Promise<void>} */
function removerRelacional(fabrica, id) {
  if (!idValido(id)) return Promise.reject(new Error('SANDBOX_INVALIDO'));
  return new Promise((resolve, reject) => {
    const pedido = fabrica.deleteDatabase(PREFIXO + id);
    pedido.onsuccess = () => resolve();
    pedido.onerror = () => reject(new Error('EXCLUSAO_FALHOU'));
    pedido.onblocked = () => reject(new Error('EXCLUSAO_BLOQUEADA'));
  });
}

module.exports = { abrirRelacional, criarRelacional, removerRelacional };
