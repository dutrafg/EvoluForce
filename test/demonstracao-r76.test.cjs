'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {amostra,contemDemonstracao,prepararAmostra}=require('../src/demonstracao/amostra.cjs');
const {validarRegistros,simularRestauracao}=require('../src/armazenamento/repositorio.cjs');
const {serie}=require('../src/longitudinal/motor.cjs');
const {sinteticos}=require('../src/diagnostico/dados.cjs');
test('R76: três cadastros fictícios, nove concluídas, um rascunho e vínculos canônicos',()=>{
 const d=amostra('2026-12-21');assert.equal(validarRegistros(d).size,21);
 assert.equal(d.filter(r=>r.tipo==='avaliado').length,3);assert.equal(d.filter(r=>r.tipo==='sessao'&&r.dados.estado==='concluida').length,9);assert.equal(d.filter(r=>r.tipo==='sessao'&&r.dados.estado==='rascunho').length,1);
 for(const p of d.filter(r=>r.tipo==='avaliado'))assert.equal(serie(d.filter(r=>r.tipo==='sessao'),p.id,'sft-cadeira-30s-v1').length,3);
 assert.deepEqual(d,amostra('2026-12-21'));
});
test('R76: identidade reservada reconhece cópia de demonstração e não dados normais',()=>{
 const d=amostra('2026-12-21');assert.equal(contemDemonstracao(d),true);assert.equal(contemDemonstracao(sinteticos(3)),false);
 assert.equal(simularRestauracao(d,d).novos.length,0);
});
test('R76: preenche apenas banco vazio e nunca modifica registros existentes',async()=>{
 let dados=[],chamadas=0;const repo={exportar:()=>dados,restaurar:async itens=>{chamadas++;dados=itens}};
 assert.equal(await prepararAmostra(repo),true);assert.equal(dados.length,21);assert.equal(await prepararAmostra(repo),false);assert.equal(chamadas,1);
 dados=[...sinteticos(1)];assert.equal(await prepararAmostra(repo),false);assert.equal(dados.length,1);
});
