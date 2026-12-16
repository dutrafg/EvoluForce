'use strict';

const { imc, rcq } = require('../../antropometria.cjs');

// Valores fictícios e tolerância apenas para aritmética de ponto flutuante.
module.exports = [
  ['ANT01', 'IMC com referência aritmética', () => Math.abs((imc(81, 180) ?? NaN) - 25) < 1e-10],
  ['ANT02', 'IMC com vírgula decimal', () => Math.abs((imc('72,5', '170,5') ?? NaN) - 72.5 / 1.705 ** 2) < 1e-10],
  ['ANT03', 'IMC sem peso', () => imc(null, 180) === null],
  ['ANT04', 'IMC com estatura zero', () => imc(80, 0) === null],
  ['ANT05', 'IMC com massa negativa', () => imc(-80, 180) === null],
  ['ANT06', 'IMC não aceita unidade textual', () => imc('80 kg', 180) === null],
  ['ANT07', 'IMC rejeita overflow', () => imc(Number.MAX_VALUE, 1) === null],
  ['ANT08', 'RCQ com referência aritmética', () => rcq(90, 100) === 0.9],
  ['ANT09', 'RCQ com decimal brasileiro', () => Math.abs((rcq('85,5', '100') ?? NaN) - 0.855) < 1e-10],
  ['ANT10', 'RCQ sem quadril', () => rcq(90, '') === null],
  ['ANT11', 'RCQ rejeita cintura zero ou negativa', () => rcq(0, 100) === null && rcq(-5, 100) === null],
  ['ANT12', 'RCQ rejeita divisão por zero', () => rcq(90, 0) === null],
  ['ANT13', 'RCQ rejeita overflow', () => rcq(Number.MAX_VALUE, 0.01) === null],
  ['ANT14', 'IMC rejeita resultado subnormal nulo', () => imc(Number.MIN_VALUE, 1e150) === null],
];
