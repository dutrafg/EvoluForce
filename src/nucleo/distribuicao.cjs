// @ts-check
'use strict';

/** Perfil de distribuição imutável. A build substitui este módulo no candidato.
 * O diagnóstico sintético continua disponível nos dois canais; o candidato
 * nunca seleciona o banco de inspeção nem ativa o piloto interativo.
 */
/** @type {{canal:'inspecao'|'candidato',piloto:boolean,bancoCadastro:string}} */
const perfil = Object.freeze({
  canal: 'inspecao', piloto: true, bancoCadastro: 'evoluforce-f05-cadastro-ensaio-v1'
});
module.exports = perfil;
