'use strict';

const { normalizarEntidade, validarColecao, planejarAlteracao, MAX_REGISTROS } = require('../../armazenamento/esquema.cjs');
const { migrarColecao } = require('../../armazenamento/migracoes.cjs');

/** Gera somente identificadores e registros artificiais para diagnóstico e testes. */
/** @param {number} n */
function id(n) { return '12345678-1234-4123-8123-' + String(n).padStart(12, '0'); }
const { criarFixture } = require('../../armazenamento/ensaio-relacional.cjs');
function fixture() { let n = 0; return criarFixture(() => id(++n)); }
/** @param {()=>unknown} fn @param {string} codigo */
function recusa(fn, codigo) { try { fn(); return false; } catch (e) { return e instanceof Error && e.message === codigo; } }
function legado() { return fixture().map(({ esquema, ...r }) => r); }
const casos = [
  ['REL01', 'Seis entidades sintéticas e vínculos válidos', () => validarColecao(fixture()).length === 6],
  ['REL02', 'Não aceita campos pessoais extras', () => normalizarEntidade({ ...fixture()[0], nome: 'teste' }) === null],
  ['REL03', 'Data civil impossível rejeitada', () => normalizarEntidade({ ...fixture()[1], data: '2026-02-30' }) === null],
  ['REL04', 'Unidade incompatível rejeitada', () => normalizarEntidade({ ...fixture()[3], unidade: 'kg' }) === null],
  ['REL05', 'Avaliado órfão bloqueia avaliação', () => recusa(() => validarColecao(fixture().slice(1)), 'VINCULO_AVALIADO_INVALIDO')],
  ['REL06', 'Tipo de referência incorreto rejeitado', () => { const f = fixture(); Object.assign(f[4], { equipamentoId: id(1) }); return recusa(() => validarColecao(f), 'VINCULO_MEDICAO_INVALIDO'); }],
  ['REL07', 'Equipamento incompatível bloqueado', () => { const f = fixture(); Object.assign(f[2], { equipamentoTipo: 'preensao' }); return recusa(() => validarColecao(f), 'EQUIPAMENTO_INCOMPATIVEL'); }],
  ['REL08', 'Tentativa duplicada bloqueada', () => { const f = fixture(); return recusa(() => validarColecao([...f, { ...f[4], id: id(7) }]), 'TENTATIVA_DUPLICADA'); }],
  ['REL09', 'Resultado sem medição rejeitado', () => { const f = fixture(); return recusa(() => validarColecao(f.filter((r) => r.tipo !== 'medicao')), 'VINCULO_RESULTADO_INVALIDO'); }],
  ['REL10', 'Lote aceita ordem independente', () => planejarAlteracao([], fixture().reverse()).total === 6],
  ['REL11', 'Revisão concorrente recusada', () => { const f = fixture(); return recusa(() => planejarAlteracao(f, [f[1]]), 'CONFLITO_REVISAO'); }],
  ['REL12', 'Exclusão de pai com dependente rejeitada', () => recusa(() => planejarAlteracao(fixture(), [], [{ id: id(1), revisao: 1 }]), 'VINCULO_AVALIADO_INVALIDO')],
  ['REL13', 'Exclusão explícita de todo conjunto aceita', () => planejarAlteracao(fixture(), [], fixture().map(({ id, revisao }) => ({ id, revisao }))).total === 0],
  ['REL14', 'Protocolo imutável exige novo identificador', () => { const f = fixture(); return recusa(() => planejarAlteracao(f, [{ ...f[3], revisao: 2 }]), 'ENTIDADE_IMUTAVEL'); }],
  ['REL15', 'Medição alterada exige remoção de resultado antigo', () => { const f = fixture(); return recusa(() => planejarAlteracao(f, [{ ...f[4], revisao: 2, valor: 43 }]), 'RESULTADO_DESATUALIZADO'); }],
  ['REL16', 'Medição editada e resultado removido atomicamente', () => { const f = fixture(); return planejarAlteracao(f, [{ ...f[4], revisao: 2, valor: 43 }], [{ id: id(6), revisao: 1 }]).total === 5; }],
  ['REL17', 'Getter de entidade não é executado', () => { let n = 0; const r = { ...fixture()[0], get tipo() { n++; return 'avaliado'; } }; return !normalizarEntidade(r) && n === 0; }],
  ['REL18', 'Migração preserva IDs e revisões', () => JSON.stringify(migrarColecao(legado(), 1)) === JSON.stringify(validarColecao(fixture()))],
  ['REL19', 'Migração não altera coleção original', () => { const f = legado(); const antes = JSON.stringify(f); migrarColecao(f, 1); return JSON.stringify(f) === antes; }],
  ['REL20', 'Migração rejeita versão desconhecida', () => recusa(() => migrarColecao(legado(), 3), 'VERSAO_NAO_SUPORTADA')],
  ['REL21', 'Migração rejeita coleção órfã', () => recusa(() => migrarColecao(legado().slice(1), 1), 'VINCULO_AVALIADO_INVALIDO')],
  ['REL22', 'Limite de coleção verificado antes da validação', () => recusa(() => validarColecao(new Array(MAX_REGISTROS + 1)), 'CONJUNTO_INVALIDO')],
  ['REL23', 'IDs duplicados bloqueados', () => recusa(() => validarColecao([fixture()[0], fixture()[0]]), 'ENTIDADE_INVALIDA_OU_DUPLICADA')],
  ['REL24', 'Migração v2 valida sem reescrever a origem', () => JSON.stringify(migrarColecao(fixture(), 2)) === JSON.stringify(validarColecao(fixture()))],
];
module.exports = { casos, fixture, legado };
