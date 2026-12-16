// @ts-check
'use strict';
/** Copia dados de domínio serializáveis em JSON, já validados pelo contrato de origem.
 * O fallback não é um sanitizador de entradas externas.
 * @template T @param {T} valor @returns {T}
 */
function clonar(valor) {
  if (typeof globalThis.structuredClone === 'function') return globalThis.structuredClone(valor);
  if (valor === undefined) return valor;
  return JSON.parse(JSON.stringify(valor));
}
module.exports = { clonar };
