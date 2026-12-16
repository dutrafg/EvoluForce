'use strict';

const { comparar } = require('../../comparacao.cjs');

// Referência fictícia: nenhuma informação pessoal ou registro real.
const BASE = Object.freeze({
  avaliadoId: 'demo',
  metodo: 'BIA',
  protocolo: 'demo-v1',
  metrica: 'gordura',
  unidade: '%',
  equipamentoId: 'demo',
  valor: 25,
});

// Verifica comparabilidade, unidades, ausência e tratamento de base zero.
module.exports = [
  ['CMP01', 'Diferença em pontos percentuais', () => {
    const resultado = comparar(BASE, { ...BASE, valor: 20 });
    return resultado.comparavel && resultado.delta === -5 &&
      resultado.unidade === 'p.p.' && resultado.relativo === -20;
  }],
  ['CMP02', 'Métodos diferentes', () => !comparar(BASE, { ...BASE, metodo: 'Dobras' }).comparavel],
  ['CMP03', 'Identidade diferente', () => !comparar(BASE, { ...BASE, avaliadoId: 'outro' }).comparavel],
  ['CMP04', 'Protocolo ausente', () => !comparar(BASE, { ...BASE, protocolo: '' }).comparavel],
  ['CMP05', 'Equipamento diferente', () => !comparar(BASE, { ...BASE, equipamentoId: 'outro' }).comparavel],
  ['CMP06', 'Zero sem divisão', () => (()=>{ const r = comparar({ ...BASE, valor: 0 }, BASE); return r.comparavel && r.relativo === null; })()],
  ['CMP07', 'Valor ausente', () => !comparar(BASE, { ...BASE, valor: null }).comparavel],
  ['CMP08', 'Nível ordinal sem variação relativa', () => (()=>{ const r = comparar({ ...BASE, ordinal: true }, { ...BASE, ordinal: true }); return r.comparavel && r.relativo === null; })()],
  ['CMP09', 'Unidades distintas', () => !comparar(BASE, { ...BASE, unidade: 'kg' }).comparavel],
];
