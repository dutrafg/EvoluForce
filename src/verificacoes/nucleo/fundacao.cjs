// @ts-check
'use strict';
const { validarEstado } = require('../../armazenamento/repositorio.cjs');
const { normalizarEnvelope } = require('../../seguranca/envelope.cjs');
const { validarColecao } = require('../../armazenamento/esquema.cjs');

/** Cria uma estrutura fictícia independente para verificar reservas. */
/** @returns {{formato:number,banco:number,aplicativo:string,linhagem:string,revisao:number,registros:{id:string,esquema:number,revisao:number,tipo:string}[],reservas:Record<string,string>,excluidos:string[]}} */
function exemplo() {
  const id = '12345678-1234-4123-8123-123456789001';
  const origem = '12345678-1234-4123-8123-123456789002';
  return { formato: 1, banco: 1, aplicativo: 'EvoluForce', linhagem: origem, revisao: 1,
    registros: [{ id, revisao: 1, esquema: 2, tipo: 'avaliado' }], reservas: { [id]: origem }, excluidos: [] };
}
/** Confere rejeições sem expor dados. @param {()=>unknown} fn */
function rejeita(fn) {
  try { fn(); return false; } catch { return true; }
}
module.exports = [
  ['FUN01', 'Estado sintético válido', () => validarEstado(exemplo()).registros.length === 1],
  ['FUN02', 'Reserva ausente bloqueia estado', () => { const e = exemplo(); e.reservas = {}; return rejeita(() => validarEstado(e)); }],
  ['FUN03', 'Exclusão mantém reserva', () => { const e = exemplo(); e.excluidos = [e.registros[0].id]; e.registros = []; return validarEstado(e).excluidos.length === 1; }],
  ['FUN04', 'ID ativo não pode ser excluído simultaneamente', () => { const e = exemplo(); e.excluidos = [e.registros[0].id]; return rejeita(() => validarEstado(e)); }],
  ['FUN05', 'Origem repetida é recusada', () => { const e = exemplo(); e.reservas['12345678-1234-4123-8123-123456789003'] = Object.values(e.reservas)[0]; return rejeita(() => validarEstado(e)); }],
  ['FUN06', 'Coleção com ID repetido é recusada', () => { const e = exemplo(); return rejeita(() => validarColecao([...e.registros, ...e.registros])); }],
  ['FUN07', 'Envelope incompleto é recusado', () => normalizarEnvelope({ formato: 1 }) === null],
  ['FUN08', 'Versão de banco desconhecida é recusada', () => rejeita(() => validarEstado({ ...exemplo(), banco: 99 }))],
];
