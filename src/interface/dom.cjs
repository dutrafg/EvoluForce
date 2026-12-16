// @ts-check
'use strict';

/**
 * Obtém um elemento HTML obrigatório, validando seu tipo quando informado.
 * @template {HTMLElement} T
 * @param {Document} doc Documento da interface.
 * @param {string} id Identificador estático.
 * @param {{new(): T}} tipo Construtor do elemento esperado.
 * @returns {T} Elemento válido.
 */
function exigirElemento(doc, id, tipo) {
  const elemento = doc.getElementById(id);
  if (!(elemento instanceof tipo)) throw new Error('Contrato de interface inválido: ' + id);
  return elemento;
}

module.exports = { exigirElemento };
