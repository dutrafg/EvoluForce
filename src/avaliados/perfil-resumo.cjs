// @ts-check
'use strict';
const { avaliacoesVigentes } = require('../fisica/contrato.cjs');
/** Resumo de consulta: filtra por UUID antes de calcular; não mistura métodos nem conta eventos de auditoria como medições vigentes.
 * @param {import('./cadastro.cjs').Avaliado} avaliado
 * @param {import('../fisica/contrato.cjs').Avaliacao[]} registros
 */
function resumoPerfil(avaliado, registros) {
  const proprio = registros.filter(r => r.avaliadoId === avaliado.id);
  const vigentes = avaliacoesVigentes(proprio, avaliado.perfil.nascimento);
  const ordenados = [...vigentes].sort((a,b) => b.data.localeCompare(a.data));
  return Object.freeze({
    total: proprio.length,
    vigentes: vigentes.length,
    bia: vigentes.filter(r => r.metodo === 'bia').length,
    antropometria: vigentes.filter(r => r.metodo === 'antropometria').length,
    ultimaData: ordenados[0]?.data || null,
  });
}
module.exports = { resumoPerfil };
