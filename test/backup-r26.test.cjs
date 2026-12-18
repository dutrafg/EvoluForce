'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const backup=require('../src/backup/arquivo.cjs');
const {sinteticos}=require('../src/diagnostico/dados.cjs');
test('r26: verifica backup sem retornar registros e rejeita senha incorreta',async()=>{
 const senha='senha-sintetica-r26-123',arquivo=await backup.exportar(sinteticos(2),senha);
 assert.deepEqual(await backup.verificar(arquivo,senha),{registros:2});
 await assert.rejects(backup.verificar(arquivo,'senha-incorreta-123'));
});
