// @ts-check
'use strict';

const { CHAVES_COMPARAVEIS, normalizarMedicao } = require('./nucleo/contratos.cjs');

/**
 * Compara duas medições da mesma pessoa, grandeza e origem.
 * Não substitui a validação clínica do protocolo e das condições de coleta.
 * @param {unknown} a Medição de referência, com valor e metadados obrigatórios.
 * @param {unknown} b Medição atual, com valor e metadados obrigatórios.
 * @returns {{comparavel:true, delta:number, unidade:string, relativo:number|null}|{comparavel:false, motivo:string}} Resultado ou bloqueio.
 */
function comparar(a, b) {
  const base = normalizarMedicao(a);
  const corrente = normalizarMedicao(b);
  if (!base || !corrente || CHAVES_COMPARAVEIS.some((chave) => base[chave] !== corrente[chave])) {
    return { comparavel: false, motivo: 'Identidade, origem ou medida incompatível/ausente' };
  }

  const ordinal = base.ordinal;
  if (ordinal !== corrente.ordinal) {
    return { comparavel: false, motivo: 'Escalas incompatíveis' };
  }
  const inicial = base.valor;
  const atual = corrente.valor;

  // Percentuais de composição corporal devem estar entre 0 e 100.
  // A regra se aplica somente a essas métricas, não a percentuais genéricos.
  const composicao = ['gordura', 'massaLivreDeGordura', 'musculoEsqueletico'];
  if (base.unidade === '%' && composicao.includes(base.metrica) &&
    (inicial < 0 || inicial > 100 || atual < 0 || atual > 100)) {
    return { comparavel: false, motivo: 'Percentual corporal inválido' };
  }

  if (ordinal && (!Number.isInteger(inicial) || !Number.isInteger(atual))) {
    return { comparavel: false, motivo: 'Nível ordinal inválido' };
  }

  const delta = atual - inicial;
  // Uma referência zero não permite calcular a variação relativa.
  const relativo = ordinal || inicial === 0 ? null : delta / inicial * 100;

  if (!Number.isFinite(delta) || (relativo !== null && !Number.isFinite(relativo))) {
    return { comparavel: false, motivo: 'Resultado numérico fora do limite' };
  }

  return {
    comparavel: true,
    delta,
    unidade: base.unidade === '%' ? 'p.p.' : base.unidade,
    relativo,
  };
}

module.exports = { comparar };
