// @ts-check
'use strict';
const { SFT_ATUAIS, PROTOCOLOS } = require('./contrato.cjs');
const { avaliar, iafg } = require('./sft-normas.cjs');

/** Resume os seis testes em ordem oficial, sem imputar zero a uma medida ausente.
 * A porcentagem é da pontuação máxima do teste, não um percentil populacional.
 * @param {import('./contrato.cjs').Teste[]} testes
 * @param {number|null} idade
 * @param {string} sexo
 */
function perfilSft(testes, idade, sexo) {
  const linhas = SFT_ATUAIS.map(protocolo => {
    const encontrados = testes.filter(t => t.protocolo === protocolo);
    const r = encontrados.length === 1 ? avaliar(encontrados[0], idade, sexo) : null;
    const maximo = protocolo === 'sft-agilidade-v1' || protocolo === 'sft-caminhada-v1' ? 25 : 12.5;
    const pontos = r?.pontos ?? null;
    return {
      protocolo, nome: PROTOCOLOS[protocolo].nome.replace(/^SFT · /, ''),
      unidade: PROTOCOLOS[protocolo].unidade, resultado: r?.valorBruto ?? null,
      classe: r?.classe ?? null, pontos, maximo,
      percentual: pontos === null ? null : 100 * pontos / maximo,
      motivo: r?.motivo || (encontrados.length > 1 ? 'Mais de um registro: confira o protocolo.' : encontrados.length ? '' : 'Não realizado.'),
    };
  });
  return { linhas, total: iafg(testes, idade, sexo), classificados: linhas.filter(l => l.pontos !== null).length };
}
module.exports = { perfilSft };
