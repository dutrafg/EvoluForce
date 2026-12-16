// @ts-check
'use strict';

const { numero } = require('./numeros.cjs');

/**
 * Calcula o IMC com peso em kg e estatura em cm.
 * Não classifica risco, idade ou condição clínica; não estima estatura ausente.
 * @param {unknown} peso Peso em kg.
 * @param {unknown} estaturaCm Estatura em cm.
 * @returns {number|null} IMC em kg/m² ou null se a entrada for inválida.
 */
function imc(peso, estaturaCm) {
  const massa = numero(peso);
  const altura = numero(estaturaCm);
  if (massa === null || altura === null || massa <= 0 || altura <= 0) {
    return null;
  }

  const resultado = massa / (altura / 100) ** 2;
  return Number.isFinite(resultado) && resultado > 0 ? resultado : null;
}

/**
 * Calcula a relação cintura-quadril usando duas medidas em centímetros.
 * Não substitui a padronização dos pontos anatômicos ou a avaliação profissional.
 * @param {unknown} cinturaCm Circunferência em cm.
 * @param {unknown} quadrilCm Circunferência em cm.
 * @returns {number|null} Razão adimensional ou null para entradas inválidas.
 */
function rcq(cinturaCm, quadrilCm) {
  const cintura = numero(cinturaCm);
  const quadril = numero(quadrilCm);
  if (cintura === null || quadril === null || cintura <= 0 || quadril <= 0) {
    return null;
  }

  const resultado = cintura / quadril;
  return Number.isFinite(resultado) && resultado > 0 ? resultado : null;
}

module.exports = { imc, rcq };
