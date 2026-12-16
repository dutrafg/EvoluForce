// @ts-check
'use strict';

const { obterModulo } = require('./modulos.cjs');
const EVENTOS = Object.freeze(['navegacao', 'diagnostico_executado', 'diagnostico_download_solicitado', 'assinante_falhou', 'limite_navegacao', 'operacao_confirmada', 'operacao_recusada', 'sessao_gravada', 'sessao_recusada', 'equipamento_gravado', 'equipamento_recusado', 'relatorio_configurado', 'relatorio_recusado']);
const LIMITE = 100;

/**
 * Cria um registro volátil de eventos técnicos. Aceita somente códigos e módulos
 * conhecidos, nunca objetos livres, nomes, medições, mensagens ou dados pessoais.
 */
function criarTelemetria() {
  /** @type {Readonly<{sequencia:number, modulo:string, evento:string}>[]} */
  const registros = [];
  let sequencia = 0;

  /** Registra um evento permitido, descartando o mais antigo quando necessário. */
  /** @param {unknown} modulo @param {unknown} evento */
  function registrar(modulo, evento) {
    if (typeof modulo !== 'string' || typeof evento !== 'string' ||
      !obterModulo(modulo) || !EVENTOS.includes(evento)) return false;
    registros.push(Object.freeze({ sequencia: ++sequencia, modulo, evento }));
    if (registros.length > LIMITE) registros.shift();
    return true;
  }

  /** Devolve uma cópia independente do registro; não expõe o array interno. */
  function consultar() {
    return registros.map((registro) => ({ ...registro }));
  }

  return Object.freeze({ registrar, consultar });
}

module.exports = { criarTelemetria, LIMITE };
