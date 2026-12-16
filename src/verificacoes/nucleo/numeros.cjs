'use strict';

const { numero, massas } = require('../../numeros.cjs');

/** Testa a conservação da massa corporal em 10 mil entradas sintéticas. */
function testarConservacaoDeMassa() {
  for (let indice = 0; indice < 10000; indice++) {
    const peso = 40 + indice % 150;
    const percentual = indice % 101;
    const resultado = massas(peso, percentual);

    if (!resultado || Math.abs(resultado.gordura + resultado.livreDeGordura - peso) > 1e-9) {
      return false;
    }
  }
  return true;
}

// Casos de regressão: ausência, zero, limites e consistência matemática.
module.exports = [
  ['NUM01', 'Decimais em português', () => numero('12,5') === 12.5],
  ['NUM02', 'Ausência não vira zero', () => numero('') === null],
  ['NUM03', 'Zero preservado', () => numero('0') === 0],
  ['NUM04', 'Rejeita entrada parcial', () => numero('12kg') === null],
  ['NUM05', 'Rejeita infinito', () => numero(Infinity) === null],
  ['BIA01', 'Massas complementares', () => {
    const resultado = massas(80, 25);
    return resultado !== null && resultado.gordura === 20 && resultado.livreDeGordura === 60;
  }],
  ['BIA02', 'Percentual inválido', () => massas(80, 101) === null],
  ['BIA03', 'Peso inválido', () => massas(0, 20) === null],
  ['BIA04', 'Medida ausente', () => massas(80, null) === null],
  ['EST01', '10.000 cálculos sintéticos', testarConservacaoDeMassa],
];
