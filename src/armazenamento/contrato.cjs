// @ts-check
'use strict';

const VERSAO_ESQUEMA = 1;
const LIMITE_LOTE = 10000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** @typedef {{id:string,revisao:number,valor:number}} RegistroSintetico */

/** Confere apenas UUID v4 canônico; não aceita identificadores de pessoas. @param {unknown} id @returns {id is string} */
function idValido(id) {
  return typeof id === 'string' && UUID.test(id);
}

/** Valida números artificiais limitados para o ensaio, sem nomes ou campos clínicos. @param {unknown} valor @returns {valor is number} */
function valorValido(valor) {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0 && valor <= 1000000;
}

/** Valida revisão otimista; reserva espaço para o incremento. @param {unknown} revisao @returns {revisao is number} */
function revisaoValida(revisao) {
  return typeof revisao === 'number' && Number.isSafeInteger(revisao) && revisao >= 1 && revisao < Number.MAX_SAFE_INTEGER;
}

/** Normaliza somente registros sintéticos com campos próprios de dados, sem executar getters. @param {unknown} entrada @returns {RegistroSintetico|null} */
function normalizarRegistro(entrada) {
  try {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return null;
    const proto = Object.getPrototypeOf(entrada);
    if (proto !== Object.prototype && proto !== null) return null;
    const campos = Object.getOwnPropertyDescriptors(entrada);
    const chaves = Reflect.ownKeys(campos);
    if (chaves.length !== 3 || !['id', 'revisao', 'valor'].every((chave) => Object.hasOwn(campos, chave) && Object.hasOwn(campos[chave], 'value'))) return null;
    const { id, revisao, valor } = Object.fromEntries(Object.entries(campos).map(([chave, descritor]) => [chave, descritor.value]));
    if (!idValido(id) || !revisaoValida(revisao) || !valorValido(valor)) return null;
    return { id, revisao, valor };
  } catch {
    return null;
  }
}

module.exports = { VERSAO_ESQUEMA, LIMITE_LOTE, idValido, valorValido, revisaoValida, normalizarRegistro };
