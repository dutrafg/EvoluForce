'use strict';

const { formatarData } = require('../../datas.cjs');

// Verifica datas válidas, impossíveis e independência do fuso horário.
module.exports = [
  ['DAT01', 'Ano bissexto', () => formatarData('2024-02-29') === '29/02/2024'],
  ['DAT02', 'Data impossível', () => formatarData('2025-02-29') === ''],
  ['DAT03', 'Data sem fuso', () => formatarData('2026-12-15') === '15/12/2026'],
];
