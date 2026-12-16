// @ts-check
'use strict';
// Fachada da sessão de inspeção; não seleciona nem migra o cadastro ativo.
const acesso=require('./acesso-incremental-ensaio.cjs');
const servico=require('./servico-incremental.cjs');
module.exports=Object.freeze({...acesso,...servico});
