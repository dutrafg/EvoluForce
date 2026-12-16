// @ts-check
'use strict';

/**
 * Converte números finitos e decimais com ponto ou vírgula.
 * Não interpreta separadores de milhares nem unidades anexadas ao valor.
 * @param {unknown} valor Entrada original, sem alteração.
 * @returns {number|null} Número válido ou null para ausência/erro.
 */
function numero(valor) {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? valor : null;
  }

  if (typeof valor !== 'string') {
    return null;
  }

  const texto = valor.trim();
  const formatoDecimal = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;

  if (!formatoDecimal.test(texto)) {
    return null;
  }

  const convertido = Number(texto.replace(',', '.'));
  return Number.isFinite(convertido) ? convertido : null;
}

/**
 * Estima massa gorda e massa livre de gordura a partir de medidas do mesmo método.
 * Massa livre de gordura não equivale a massa muscular esquelética.
 * @param {unknown} peso Peso em kg, maior que zero.
 * @param {unknown} percentual Gordura corporal em porcentagem, entre 0 e 100.
 * @returns {{gordura:number, livreDeGordura:number}|null} Massas em kg ou null.
 */
function massas(peso, percentual) {
  const pesoKg = numero(peso);
  const gorduraPercentual = numero(percentual);

  if (
    pesoKg === null || gorduraPercentual === null ||
    pesoKg <= 0 || gorduraPercentual < 0 || gorduraPercentual > 100
  ) {
    return null;
  }

  const gordura = pesoKg * (gorduraPercentual / 100);
  return { gordura, livreDeGordura: pesoKg - gordura };
}

module.exports = { numero, massas };
