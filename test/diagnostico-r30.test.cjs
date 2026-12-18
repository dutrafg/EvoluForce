'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const n=require('../src/diagnostico/novos-cenarios.cjs');
const {executar,contar}=require('../src/diagnostico/central.cjs');
test('r30: cenários novos e bloqueios explícitos da auditoria',async()=>{
 assert.equal(n.anterior(),true);assert.equal(n.grafico(),true);assert.equal(n.referencias(),true);
 assert.equal(await n.privacidade(),true);assert.equal(await n.pastaTardia(),true);
 const r=await executar('auditoria',()=>true);assert.equal(contar(r).BLOQUEADO,7);assert.equal(contar(r).FAIL,0);
});
