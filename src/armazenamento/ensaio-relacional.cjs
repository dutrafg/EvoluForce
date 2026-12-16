// @ts-check
'use strict';

const { abrirRelacional, criarRelacional, removerRelacional } = require('./relacional.cjs');

/** Produz seis entidades artificiais com vínculos válidos. @param {()=>string} gerarId */
function criarFixture(gerarId) {
  /** @param {string} tipo */
  const base = (tipo) => ({ id: gerarId(), revisao: 1, esquema: 2, tipo });
  const avaliado = base('avaliado');
  const avaliacao = { ...base('avaliacao'), avaliadoId: avaliado.id, data: '2026-01-01' };
  const equipamento = { ...base('equipamento'), equipamentoTipo: 'fita' };
  const protocolo = { ...base('protocolo'), equipamentoTipo: 'fita', metrica: 'perimetro', unidade: 'cm', edicao: 1 };
  const medicao = { ...base('medicao'), avaliacaoId: avaliacao.id, equipamentoId: equipamento.id, protocoloId: protocolo.id, valor: 42, lado: 'na', tentativa: 1 };
  const resultado = { ...base('resultado'), medicaoId: medicao.id, algoritmo: 'ensaio', valor: 42 };
  return [avaliado, avaliacao, equipamento, protocolo, medicao, resultado];
}

/** Testa os vínculos e o commit em banco descartável, sem acessar banco real. @param {IDBFactory} fabrica @param {()=>string} gerarId */
async function ensaiarRelacional(fabrica, gerarId) {
  const id = gerarId();
  /** @type {IDBDatabase|null} */
  let banco = null;
  try {
    banco = await abrirRelacional(fabrica, id);
    const repo = criarRelacional(banco);
    const registros = criarFixture(gerarId);
    if (await repo.alterar(registros) !== 6) throw new Error('ENSAIO_INCONSISTENTE');
    let recusado = false;
    try { await repo.alterar([], [{ id: registros[0].id, revisao: 1 }]); }
    catch (erro) { recusado = erro instanceof Error && erro.message === 'VINCULO_AVALIADO_INVALIDO'; }
    if (!recusado || (await repo.listar()).length !== 6) throw new Error('ENSAIO_INCONSISTENTE');
    if (await repo.alterar([], registros.map(({ id, revisao }) => ({ id, revisao }))) !== 0) throw new Error('ENSAIO_INCONSISTENTE');
    return (await repo.listar()).length === 0;
  } finally {
    banco?.close();
    await removerRelacional(fabrica, id);
  }
}

module.exports = { criarFixture, ensaiarRelacional };
