// @ts-check
'use strict';

/**
 * Formata uma data civil ISO em DD/MM/AAAA, sem deslocamento por fuso horário.
 * A comparação com o calendário UTC rejeita datas inexistentes.
 * @param {unknown} valor Data no formato AAAA-MM-DD.
 * @returns {string} Data formatada ou texto vazio para uma entrada inválida.
 */
function formatarData(valor) {
  if (typeof valor !== 'string') {
    return '';
  }

  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!partes) {
    return '';
  }

  const [, ano, mes, dia] = partes;
  // O calendário civil usado pelo cadastro não admite o ano zero.
  if (ano === '0000') {
    return '';
  }

  const data = new Date(`${ano}-${mes}-${dia}T00:00:00.000Z`);

  if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== valor) {
    return '';
  }

  return `${dia}/${mes}/${ano}`;
}

module.exports = { formatarData };
