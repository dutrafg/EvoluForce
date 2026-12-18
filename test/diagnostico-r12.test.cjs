'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {executar,contar,porModulo}=require('../src/diagnostico/central.cjs');
const {criarAutosave}=require('../src/sessoes/autosave.cjs');
const {pdf,longitudinal,permissoes}=require('../src/diagnostico/cenarios.cjs');
test('R12: três PDFs, séries isoladas e recusa simulada',async()=>{
  for(const m of ['completo','executivo','periodo'])assert.equal(pdf(m),true);
  assert.equal(longitudinal(),true);assert.equal(await permissoes(),true);
});
test('R12: cancelamento inclui todos os cenários, IDs únicos e contagens por módulo',async()=>{
  let parar=false,callbacks=0;
  const r=await executar('auditoria',()=>parar,(_r,i,total)=>{assert.ok(i<=total);callbacks++;parar=true;});
  assert.equal(r[0].estado,'PASS');assert.equal(contar(r).FAIL,0);assert.ok(contar(r).NAO_EXECUTADO>30);
  assert.equal(new Set(r.map(x=>x.id)).size,r.length);
  assert.equal(Object.values(porModulo(r)).reduce((n,x)=>n+Object.values(x).reduce((a,b)=>a+b,0),0),r.length);
  assert.equal(callbacks,r.filter(x=>x.natureza!=='EXTERNO').length);
});
test('R12: autosave invalida agendamentos antigos e permite cancelamento',async()=>{
  const a=criarAutosave(10);let chamadas=0;
  a.agendar(()=>chamadas+=100);
  await new Promise(ok=>a.agendar(()=>{chamadas++;ok();}));
  a.agendar(()=>chamadas+=100);a.cancelar();await new Promise(ok=>setTimeout(ok,25));
  assert.equal(chamadas,1);
});
