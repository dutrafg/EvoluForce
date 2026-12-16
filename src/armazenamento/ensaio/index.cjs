// @ts-check
'use strict';
// Entrada pública do armazenamento experimental. Os módulos internos usam suas dependências diretas.
const transacao=require('./incremental-transacao.cjs');
const migracao=require('./migracao-incremental.cjs');
const diagnostico=require('./ensaio-incremental.cjs');
module.exports=Object.freeze({...transacao,...migracao,...diagnostico});
