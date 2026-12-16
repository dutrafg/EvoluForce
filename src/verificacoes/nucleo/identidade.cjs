'use strict';
const { gerarIdentidade, planejarCadastro } = require('../../armazenamento/identidade.cjs');
const { planejarAlteracao } = require('../../armazenamento/esquema.cjs');
const { fixture } = require('../armazenamento/relacional.cjs');
/** @param {number} n */
function id(n) { return '12345678-1234-4123-8123-' + String(n).padStart(12, '0'); }
/** @param {()=>unknown} fn @param {string} codigo */
function recusa(fn, codigo) { try { fn(); return false; } catch (e) { return e instanceof Error && e.message === codigo; } }
module.exports = [
  ['ID01', 'Colisão forçada exige novo UUID', () => { const fila = [id(1), id(7)]; return planejarCadastro(fixture(), () => fila.shift() ?? '').id === id(7); }],
  ['ID02', 'Colisões persistentes abortam sem sobrescrever', () => recusa(() => planejarCadastro(fixture(), () => id(1)), 'COLISAO_ID')],
  ['ID03', 'Gerador inválido não usa fallback inseguro', () => recusa(() => gerarIdentidade(() => '123', new Set()), 'GERADOR_ID_INVALIDO')],
  ['ID04', 'Identidade retirada permanece reservada quando informada', () => { const fila = [id(7), id(8)]; return planejarCadastro(fixture(), () => fila.shift() ?? '', new Set([id(7)])).id === id(8); }],
  ['ID05', 'Tentativa de inclusão duplicada não altera cadastro anterior', () => { const f = fixture(); const antes = JSON.stringify(f); return recusa(() => planejarAlteracao(f, [f[0]]), 'CONFLITO_REVISAO') && JSON.stringify(f) === antes; }],
  ['ID06', 'Avaliação não pode trocar de avaliado por edição', () => { const f = fixture(); const novo = planejarCadastro(f, () => id(7)).plano.salvar[0]; return recusa(() => planejarAlteracao([...f, novo], [{ ...f[1], revisao: 2, avaliadoId: novo.id }]), 'VINCULO_IMUTAVEL'); }],
];
