// @ts-check
'use strict';

const { ESQUEMA_RELACIONAL, MAX_REGISTROS, camposProprios, validarColecao } = require('./esquema.cjs');

/** Migração de ensaio v1→v2: acrescenta a versão do registro e valida todos os vínculos.
 * A v1 relacional é uma fixture de compatibilidade; não é o banco sintético simples da r01.
 * @param {unknown} entradas @param {number} origem @param {number} destino
 */
function migrarColecao(entradas, origem, destino = ESQUEMA_RELACIONAL) {
  if (destino !== ESQUEMA_RELACIONAL || ![1, ESQUEMA_RELACIONAL].includes(origem)) throw new Error('VERSAO_NAO_SUPORTADA');
  if (!Array.isArray(entradas) || entradas.length > MAX_REGISTROS) throw new Error('CONJUNTO_INVALIDO');
  if (origem === ESQUEMA_RELACIONAL) return validarColecao(entradas);
  const migrados = Array.from(entradas, (entrada) => {
    const r = camposProprios(entrada);
    if (!r || Object.hasOwn(r, 'esquema')) throw new Error('LEGADO_INVALIDO');
    return { ...r, esquema: ESQUEMA_RELACIONAL };
  });
  return validarColecao(migrados);
}

module.exports = { migrarColecao };
