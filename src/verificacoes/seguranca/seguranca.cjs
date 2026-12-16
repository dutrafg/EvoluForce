'use strict';

const { normalizarMedicao, VERSAO_CONTRATO } = require('../../nucleo/contratos.cjs');
const { comparar } = require('../../comparacao.cjs');
const { recursoLocal } = require('../../pwa/politica.cjs');

// Registros fictícios para verificar as fronteiras de dados sem tocar em dados reais.
const BASE = Object.freeze({ avaliadoId: 'teste', metodo: 'BIA', protocolo: 'v1',
  metrica: 'gordura', unidade: '%', equipamentoId: 'teste', valor: 25 });
const ESCOPO = 'https://teste.invalid/ef/';

/** Verifica que um getter obrigatório não seja executado. */
function rejeitarGetter() {
  let acessos = 0;
  const entrada = { ...BASE };
  Object.defineProperty(entrada, 'valor', { get() { acessos++; return 25; } });
  return normalizarMedicao(entrada) === null && acessos === 0;
}

module.exports = [
  ['SEG01', 'Contrato de comparação versionado', () => VERSAO_CONTRATO === 1],
  ['SEG02', 'Recusa campos de origem herdados', () => !comparar(Object.create(BASE), BASE).comparavel],
  ['SEG03', 'Recusa acessores sem executá-los', rejeitarGetter],
  ['SEG04', 'Recusa chave de poluição de protótipo', () => normalizarMedicao({ ...BASE, ['__proto__']: {} }) === null],
  ['SEG05', 'Recusa chave constructor', () => normalizarMedicao({ ...BASE, constructor: {} }) === null],
  ['SEG06', 'Normaliza decimal sem transportar campos extras', () => {
    const resultado = normalizarMedicao({ ...BASE, valor: '25,5', extra: 'sintético' });
    return resultado?.valor === 25.5 && !Object.hasOwn(resultado, 'extra');
  }],
  ['SEG07', 'Preserva origem e entrada original', () => {
    const dado = { ...BASE, valor: '25,5' };
    return normalizarMedicao(dado)?.valor === 25.5 && dado.valor === '25,5';
  }],
  ['SEG08', 'Recusa arrays como medição', () => normalizarMedicao(Object.assign([], BASE)) === null],
  ['SEG09', 'Recusa acessor na escala ordinal', () => normalizarMedicao(Object.defineProperty({ ...BASE }, 'ordinal', { get() { throw Error('não deve executar'); } })) === null],
  ['SEG10', 'Recusa URL com credenciais', () => recursoLocal('https://usuario@teste.invalid/ef/index.html', ESCOPO) === null],
  ['SEG11', 'Recusa escopo sem separador final', () => recursoLocal(ESCOPO + 'index.html', ESCOPO.slice(0, -1)) === null],
  ['SEG12', 'Recusa protocolo de arquivo no cache', () => recursoLocal('file:///ef/index.html', 'file:///ef/') === null],
  ['SEG13', 'Recusa escopo com consulta', () => recursoLocal(ESCOPO, ESCOPO + '?x=1') === null],
  ['SEG14', 'Recusa chave prototype', () => normalizarMedicao({ ...BASE, prototype: {} }) === null],
];
