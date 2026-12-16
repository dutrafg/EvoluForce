// @ts-check
'use strict';

const { idValido } = require('./contrato.cjs');
const { validarColecao, planejarAlteracao } = require('./esquema.cjs');

/** Seleciona um UUID v4 livre com tentativas limitadas; não substitui a restrição atômica do banco.
 * A F05 deverá fornecer crypto.randomUUID e IDs reservados, inclusive os excluídos.
 * @param {()=>string} gerarId @param {ReadonlySet<string>} reservados
 */
function gerarIdentidade(gerarId, reservados) {
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const id = gerarId();
    if (!idValido(id)) throw new Error('GERADOR_ID_INVALIDO');
    if (!reservados.has(id)) return id;
  }
  throw new Error('COLISAO_ID');
}

/** Planeja exclusivamente uma inclusão de avaliado sintético, sem atualizar cadastro existente.
 * O estado e o conjunto de reservas precisam ser lidos na mesma transação na F05.
 * @param {unknown} atuais @param {()=>string} gerarId @param {ReadonlySet<string>} [retirados]
 */
function planejarCadastro(atuais, gerarId, retirados = new Set()) {
  const registros = validarColecao(atuais);
  const reservados = new Set([...registros.map((r) => r.id), ...retirados]);
  const id = gerarIdentidade(gerarId, reservados);
  const plano = planejarAlteracao(registros, [{ id, esquema: 2, revisao: 1, tipo: 'avaliado' }]);
  return { id, plano };
}

module.exports = { gerarIdentidade, planejarCadastro };
