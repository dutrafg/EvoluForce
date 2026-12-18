'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {executar,porNatureza}=require('../src/diagnostico/central.cjs');
const {estatistica,memoria}=require('../src/diagnostico/cenarios.cjs');
test('r15: revisão efetivada, período inclusivo, média e variação',()=>assert.equal(estatistica(),true));
test('r15: natureza de evidência e heap não equivalem a homologação física',async()=>{
  assert.equal(memoria().estado,'WARN');
  const r=await executar('auditoria',()=>true);
  const a=porNatureza(r);assert.ok(a.EXTERNO.BLOQUEADO>=5);
  assert.equal(Object.values(a).flatMap(x=>Object.values(x)).reduce((a,b)=>a+b,0),r.length);
});
