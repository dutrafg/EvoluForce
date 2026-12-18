'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {REFERENCIAS}=require('../src/cientifico/referencias.cjs');
const {TESTES}=require('../src/funcional/protocolos.cjs');
const {vo2Cooper}=require('../src/cientifico/motor.cjs');
const {auditarNormas}=require('../src/funcional/sft-normas.cjs');
test('r28: referências cobrem todos os sete testes e mantêm bloqueios',()=>{
 const ids=REFERENCIAS.flatMap(x=>x.protocolos);assert.ok(TESTES.every(t=>ids.includes(t.id)));
 assert.ok(REFERENCIAS.every(r=>r.estado&&r.fonte));
 assert.equal(auditarNormas().encontrados.length,8);
 assert.ok(Math.abs(vo2Cooper(2400).valor-(22.351*2.4-11.288))<1e-9);
});
