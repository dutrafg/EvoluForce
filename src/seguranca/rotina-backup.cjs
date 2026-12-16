// @ts-check
'use strict';
const { alterar } = require('../armazenamento/repositorio.cjs');
const { snapshot } = require('./backup.cjs');

/** Agrupa mudanças confirmadas para evitar cópias integrais a cada edição.
 * O último snapshot completo permanece disponível durante o intervalo.
 * @param {IDBDatabase} banco @param {Crypto} crypto
 * @param {Awaited<ReturnType<typeof import('./backup.cjs').sessaoBackup>>} sessao
 */
function criarRotinaBackup(banco, crypto, sessao) {
  /** @type {ReturnType<typeof setTimeout>|null} */
  let timer = null;
  /** @type {ReturnType<typeof setTimeout>|null} */
  let limite = null;
  /** @type {Promise<number>|null} */
  let emCurso = null;
  let pendente = false;
  let encerrada = false;

  /** Confirma o snapshot atual e mantém o anterior em caso de falha. */
  async function confirmar() {
    if (timer) clearTimeout(timer);
    if (limite) clearTimeout(limite);
    timer = limite = null;
    if (emCurso) {
      await emCurso;
      if (pendente) return confirmar();
      return;
    }
    if (!pendente) return;
    pendente = false;
    emCurso = snapshot(banco, sessao);
    try { await emCurso; }
    catch (erro) { pendente = true; throw erro; }
    finally { emCurso = null; }
    if (pendente) agendar();
  }

  /** Agrupa alterações por até dez segundos. Falhas ficam disponíveis para nova tentativa. */
  function agendar() {
    pendente = true;
    if (timer) clearTimeout(timer);
    const executar = () => { void confirmar().catch(() => { /* Mantém o estado pendente. */ }); };
    timer = setTimeout(executar, 1500);
    if (!limite) limite = setTimeout(executar, 10000);
  }

  return Object.freeze({
    /** Confirma a escrita no banco e agenda a cópia cifrada. @param {Parameters<typeof alterar>[2]} lote */
    async alterar(lote) {
      if (encerrada) throw new Error('ROTINA_ENCERRADA');
      const estado = await alterar(banco, crypto, lote);
      agendar();
      return estado;
    },
    confirmar,
    pendente() { return pendente || !!emCurso; },
    /** Aguarda a cópia antes de fechar a sessão. */
    async encerrar() {
      encerrada = true;
      await confirmar();
    },
  });
}
module.exports = { criarRotinaBackup };
