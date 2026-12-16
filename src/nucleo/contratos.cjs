// @ts-check
'use strict';

const { numero } = require('../numeros.cjs');

// Campos de origem exigidos para comparar duas medições da mesma grandeza.
const CHAVES_COMPARAVEIS = Object.freeze(/** @type {const} */ ([
  'avaliadoId', 'metodo', 'protocolo', 'metrica', 'unidade', 'equipamentoId',
]));
const VERSAO_CONTRATO = 1;

/** @typedef {{avaliadoId:string, metodo:string, protocolo:string, metrica:string, unidade:string, equipamentoId:string, valor:number, ordinal:boolean}} MedicaoComparavel */

/**
 * Lê somente uma propriedade de dados própria, sem executar getters herdados ou próprios.
 * @param {object} registro Objeto recebido na fronteira de domínio.
 * @param {string} chave Campo permitido pelo contrato.
 * @returns {unknown} Valor ou undefined quando ausente.
 */
function lerCampo(registro, chave) {
  const descritor = Object.getOwnPropertyDescriptor(registro, chave);
  return descritor && Object.hasOwn(descritor, 'value') ? descritor.value : undefined;
}

/**
 * Normaliza uma medição comparável sem alterar o original nem transportar campos extras.
 * Não é um validador de importação de backups nem um registro clínico completo.
 * @param {unknown} entrada Objeto de dados (JSON), ainda não confiável.
 * @returns {MedicaoComparavel|null} Cópia com valores canônicos ou null se inválida.
 */
function normalizarMedicao(entrada) {
  if (entrada === null || typeof entrada !== 'object') return null;
  try {
    if (Array.isArray(entrada)) return null;
    const prototipo = Object.getPrototypeOf(entrada);
    if (prototipo !== Object.prototype && prototipo !== null) return null;
    // Campos desconhecidos não são transferidos; chaves perigosas são recusadas.
    for (const chave of ['__proto__', 'constructor', 'prototype']) {
      if (Object.hasOwn(entrada, chave)) return null;
    }
    const origem = CHAVES_COMPARAVEIS.map((chave) => lerCampo(entrada, chave));
    if (!origem.every((valor) => typeof valor === 'string' && valor.trim().length > 0)) return null;
    const [avaliadoId, metodo, protocolo, metrica, unidade, equipamentoId] = /** @type {string[]} */ (origem);
    const descritor = Object.getOwnPropertyDescriptor(entrada, 'ordinal');
    if (descritor && !Object.hasOwn(descritor, 'value')) return null;
    const ordinal = lerCampo(entrada, 'ordinal');
    if (ordinal !== undefined && typeof ordinal !== 'boolean') return null;
    const valor = numero(lerCampo(entrada, 'valor'));
    if (valor === null) return null;
    return { avaliadoId, metodo, protocolo, metrica, unidade, equipamentoId, valor, ordinal: ordinal === true };
  } catch {
    // Objetos exóticos não são aceitos; nunca propaga conteúdo da entrada.
    return null;
  }
}

module.exports = { CHAVES_COMPARAVEIS, VERSAO_CONTRATO, normalizarMedicao };
