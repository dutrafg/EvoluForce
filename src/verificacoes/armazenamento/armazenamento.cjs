'use strict';

const { normalizarRegistro, idValido, valorValido, revisaoValida, VERSAO_ESQUEMA, LIMITE_LOTE } = require('../../armazenamento/contrato.cjs');
const BASE = Object.freeze({ id: '12345678-1234-4123-8123-123456789abc', revisao: 1, valor: 42 });

// Casos puros: a execução de IndexedDB real é separada e assíncrona.
module.exports = [
  ['ARM01', 'Esquema de armazenamento independente', () => VERSAO_ESQUEMA === 1],
  ['ARM02', 'Registro sintético válido', () => normalizarRegistro(BASE)?.valor === 42],
  ['ARM03', 'UUID v4 canônico obrigatório', () => idValido(BASE.id) && !idValido('nome')],
  ['ARM04', 'Rejeita dados adicionais', () => normalizarRegistro({ ...BASE, nome: 'ficticio' }) === null],
  ['ARM05', 'Rejeita propriedades herdadas', () => normalizarRegistro(Object.create(BASE)) === null],
  ['ARM06', 'Rejeita chave de protótipo', () => normalizarRegistro({ ...BASE, ['__proto__']: {} }) === null],
  ['ARM07', 'Rejeita getters sem executá-los', () => {
    let chamadas = 0;
    const entrada = { ...BASE, get valor() { chamadas++; return 42; } };
    return normalizarRegistro(entrada) === null && chamadas === 0;
  }],
  ['ARM08', 'Revisão otimista válida', () => revisaoValida(1) && !revisaoValida(0) && !revisaoValida(Number.MAX_SAFE_INTEGER)],
  ['ARM09', 'Valores sintéticos limitados', () => valorValido(0) && !valorValido(-1) && !valorValido(Infinity) && !valorValido('1')],
  ['ARM10', 'Limite de lote definido', () => LIMITE_LOTE === 10000],
  ['ARM11', 'Normalização independente', () => normalizarRegistro(BASE) !== BASE && Object.isFrozen(BASE)],
  ['ARM12', 'Rejeita símbolos e arrays', () => normalizarRegistro({ ...BASE, [Symbol('x')]: 1 }) === null && normalizarRegistro([]) === null],
];
