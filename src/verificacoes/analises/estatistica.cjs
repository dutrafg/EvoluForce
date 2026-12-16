'use strict';

const { obterModulo, resolverRota } = require('../../nucleo/modulos.cjs');
const { criarEstado } = require('../../nucleo/estado.cjs');
const { criarTelemetria } = require('../../nucleo/telemetria.cjs');
const { ICONES } = require('../../interface/icones.cjs');

// Confere a nova rota sem criar dados ou antecipar os cálculos estatísticos.
module.exports = [
  ['STA01', 'Estatística é independente de Evolução', () => obterModulo('estatistica') !== obterModulo('evolucao') && Boolean(obterModulo('estatistica'))],
  ['STA02', 'Estatística possui rota própria disponível', () => obterModulo('estatistica')?.estado === 'base' && obterModulo('estatistica')?.fase === 'F17–F18'],
  ['STA03', 'Rota estatística resolvida', () => resolverRota('#estatistica') === 'estatistica'],
  ['STA04', 'Navegação estatística atualiza o estado', () => { const estado = criarEstado(); return estado.navegar('estatistica') && estado.consultar().rota === 'estatistica'; }],
  ['STA05', 'Ícone estatístico próprio', () => Boolean(ICONES.estatistica) && String(ICONES.estatistica) !== String(ICONES.evolucao)],
  ['STA06', 'Estatística preservada como módulo individual', () => obterModulo('estatistica')?.estado==='base' && criarTelemetria().registrar('estatistica', 'navegacao')],
];
