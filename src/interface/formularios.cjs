// @ts-check
'use strict';

const { numero } = require('../numeros.cjs');
const CAMPOS = Object.freeze(['peso', 'altura', 'gordura', 'cintura', 'quadril']);

/** Valida somente a entrada matemática opcional; não classifica valores clínicos. */
/** @param {string} id @param {unknown} texto */
function validarMedida(id, texto) {
  if (!CAMPOS.includes(id)) return 'Campo desconhecido.';
  if (typeof texto === 'string' && !texto.trim()) return '';
  const valor = numero(texto);
  if (valor === null) return 'Informe um número válido.';
  if (id === 'gordura') {
    return valor < 0 || valor > 100 ? 'Informe um percentual de 0 a 100.' : '';
  }
  return valor <= 0 ? 'Informe um valor maior que zero.' : '';
}

/** Filtra resultados técnicos sem alterar a lista integral do relatório exportado. */
/** @template {{status:string}} T @param {T[]} resultados @param {string} filtro @returns {T[]} */
function filtrarResultados(resultados, filtro) {
  if (!Array.isArray(resultados)) return [];
  return resultados.filter((item) => !['PASS', 'FAIL', 'WARN', 'BLOCKED', 'NOT_APPLICABLE'].includes(filtro) || item.status === filtro);
}

module.exports = { CAMPOS, validarMedida, filtrarResultados };
