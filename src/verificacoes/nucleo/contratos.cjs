'use strict';

const { numero, massas } = require('../../numeros.cjs');
const { formatarData } = require('../../datas.cjs');
const { comparar } = require('../../comparacao.cjs');

// Fixture exclusivamente sintética para testar o contrato de origem.
const BASE = Object.freeze({
  avaliadoId: 'teste', metodo: 'BIA', protocolo: 'teste-v1',
  metrica: 'gordura', unidade: '%', equipamentoId: 'teste', valor: 25,
});

/** Verifica se a comparação mantém os registros originais intactos. */
function preservarOriginais() {
  const atual = Object.freeze({ ...BASE, valor: 20 });
  const antes = JSON.stringify([BASE, atual]);
  const resultado = comparar(BASE, atual);
  return resultado.comparavel && JSON.stringify([BASE, atual]) === antes;
}

// Inclui os dez testes de regressão r02 no diagnóstico visível e doze novos.
module.exports = [
  ['REG01', 'Decimal com espaços', () => numero(' 12,50 ') === 12.5],
  ['REG02', 'Rejeita agrupamento misto', () => numero('1.234,56') === null],
  ['REG03', 'Rejeita booleano', () => numero(false) === null],
  ['REG04', 'Rejeita notação científica textual', () => numero('1e2') === null],
  ['REG05', 'Massa com 0% matemático', () => massas(80, 0)?.livreDeGordura === 80],
  ['REG06', 'Massa com 100% matemático', () => massas(80, 100)?.livreDeGordura === 0],
  ['REG07', 'Rejeita gordura negativa', () => massas(80, -1) === null],
  ['REG08', 'Rejeita dia impossível', () => formatarData('2026-04-31') === ''],
  ['REG09', 'Rejeita horário na data civil', () => formatarData('2026-12-15T00:00:00Z') === ''],
  ['REG10', 'Rejeita medições nulas', () => !comparar(null, null).comparavel],
  ['CT01', 'Escalas ordinal e contínua distintas', () => !comparar(BASE, { ...BASE, ordinal: true }).comparavel],
  ['CT02', 'Rejeita tipo inválido de escala', () => !comparar(BASE, { ...BASE, ordinal: 'true' }).comparavel],
  ['CT03', 'Rejeita nível ordinal fracionário', () => !comparar({ ...BASE, ordinal: true }, { ...BASE, ordinal: true, valor: 1.5 }).comparavel],
  ['CT04', 'Percentual corporal acima de 100', () => !comparar(BASE, { ...BASE, valor: 101 }).comparavel],
  ['CT05', 'Percentual corporal negativo', () => !comparar(BASE, { ...BASE, valor: -1 }).comparavel],
  ['CT06', 'Métricas distintas', () => !comparar(BASE, { ...BASE, metrica: 'musculoEsqueletico' }).comparavel],
  ['CT07', 'Versão de protocolo diferente', () => !comparar(BASE, { ...BASE, protocolo: 'teste-v2' }).comparavel],
  ['CT08', 'Preserva dados originais', preservarOriginais],
  ['CT09', 'Rejeita ano civil zero', () => formatarData('0000-01-01') === ''],
  ['CT10', 'Rejeita entrada numérica NaN', () => numero(NaN) === null],
  ['CT11', 'Rejeita resultado infinito', () => !comparar({ ...BASE, metrica: 'teste', unidade: 'N', valor: -Number.MAX_VALUE }, { ...BASE, metrica: 'teste', unidade: 'N', valor: Number.MAX_VALUE }).comparavel],
  ['CT12', 'Não mistura massa muscular com massa livre de gordura', () => !comparar({ ...BASE, metrica: 'musculoEsqueletico', unidade: 'kg' }, { ...BASE, metrica: 'massaLivreDeGordura', unidade: 'kg' }).comparavel],
];
