'use strict';

const { MODULOS, LEGADOS, DESTINOS, destinoAtivo, obterModulo, resolverRota } = require('../../nucleo/modulos.cjs');
const { criarEstado } = require('../../nucleo/estado.cjs');
const { criarTelemetria, LIMITE } = require('../../nucleo/telemetria.cjs');
const versao = require('../../nucleo/versao.cjs');

// Todos os casos usam instâncias descartáveis e não tocam nos dados da interface.
module.exports = [
  ['ARQ01', 'Sete destinos diretos e uma rota de avaliação', () => DESTINOS.map(m=>m.id).join(',') === 'inicio,avaliados,avaliacoes,evolucao,estatistica,biblioteca,configuracoes' && MODULOS.length===8],
  ['ARQ02', 'Identificadores únicos', () => new Set([...MODULOS,...LEGADOS].map(m=>m.id)).size === MODULOS.length+LEGADOS.length],
  ['ARQ03', 'Catálogo e registros imutáveis', () => Object.isFrozen(MODULOS) && MODULOS.every(Object.isFrozen)],
  ['ARQ04', 'Rotas conhecidas resolvidas', () => MODULOS.every((m) => resolverRota('#' + m.id) === m.id) && destinoAtivo('avaliar')==='avaliacoes' && destinoAtivo('fisica')==='avaliacoes'],
  ['ARQ05', 'Rota desconhecida volta ao início', () => resolverRota('#inexistente') === 'inicio'],
  ['ARQ06', 'URL externa não é rota', () => resolverRota('https://example.com') === 'inicio'],
  ['ARQ07', 'Entrada não textual rejeitada', () => resolverRota({ id: 'fisica' }) === 'inicio'],
  ['ARQ08', 'Identificador de protótipo rejeitado', () => obterModulo('__proto__') === null],
  ['ARQ09', 'Estado inicial válido', () => criarEstado('#muscular').consultar().rota === 'avaliar' && criarEstado('#funcional').consultar().rota === 'avaliar'],
  ['ARQ10', 'Estado inicial inválido retorna início', () => criarEstado('x').consultar().rota === 'inicio'],
  ['ARQ11', 'Navegação atualiza estado', () => {
    const estado = criarEstado();
    return estado.navegar('fisica') && estado.consultar().rota === 'fisica';
  }],
  ['ARQ12', 'Repetição não emite evento', () => !criarEstado().navegar('inicio')],
  ['ARQ13', 'Notificação de mudança', () => {
    const estado = criarEstado();
    let total = 0;
    estado.assinar(() => total++);
    estado.navegar('fisica');
    estado.navegar('fisica');
    return total === 1;
  }],
  ['ARQ14', 'Cancelamento de assinatura', () => {
    const estado = criarEstado();
    let total = 0;
    const cancelar = estado.assinar(() => total++);
    cancelar();
    estado.navegar('fisica');
    return total === 0;
  }],
  ['ARQ15', 'Estado imutável', () => Object.isFrozen(criarEstado().consultar())],
  ['ARQ16', 'Instâncias independentes', () => {
    const a = criarEstado();
    const b = criarEstado();
    a.navegar('fisica');
    return b.consultar().rota === 'inicio';
  }],
  ['ARQ17', 'Assinante inválido rejeitado', () => {
    try { criarEstado().assinar(/** @type {never} */ (null)); } catch { return true; }
    return false;
  }],
  ['LOG01', 'Evento técnico permitido', () => {
    const log = criarTelemetria();
    return log.registrar('inicio', 'navegacao') && log.consultar().length === 1;
  }],
  ['LOG02', 'Conteúdo arbitrário rejeitado', () => {
    const log = criarTelemetria();
    return !log.registrar('inicio', 'nome de teste') && log.consultar().length === 0;
  }],
  ['LOG03', 'Módulo desconhecido rejeitado', () => !criarTelemetria().registrar('x', 'navegacao')],
  ['LOG04', 'Sem campos de dados pessoais', () => {
    const log = criarTelemetria();
    log.registrar('inicio', 'navegacao');
    return Object.keys(log.consultar()[0]).sort().join(',') === 'evento,modulo,sequencia';
  }],
  ['LOG05', 'Cópia de logs independente', () => {
    const log = criarTelemetria();
    log.registrar('inicio', 'navegacao');
    log.consultar()[0].evento = 'alterado';
    return log.consultar()[0].evento === 'navegacao';
  }],
  ['LOG06', 'Limite e ordem em 10.000 eventos sintéticos', () => {
    const log = criarTelemetria();
    for (let i = 0; i < 10000; i++) log.registrar('inicio', 'navegacao');
    const lista = log.consultar();
    return lista.length === LIMITE && lista[0].sequencia === 9901 && lista.at(-1)?.sequencia === 10000;
  }],
  ['LOG07', 'Logs isolados por instância', () => {
    const a = criarTelemetria();
    a.registrar('inicio', 'navegacao');
    return criarTelemetria().consultar().length === 0;
  }],
  ['VER01', 'Identidade independente e canal de inspeção', () => versao.aplicativo === 'EvoluForce' && /^F(?:0[1-9]|1[0-9]|20)$/.test(versao.fase) && versao.canal === 'inspecao'],
  ['VER02', 'Atalhos legados apontam para funções disponíveis', () => LEGADOS.length === 1 && resolverRota('#fisica') === 'fisica' && resolverRota('#muscular') === 'avaliar' && resolverRota('#funcional') === 'avaliar'],
];
