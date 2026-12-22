'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {executar,contar,relatorioDiagnostico}=require('../src/diagnostico/central.cjs');
const {rapidos,completos}=require('../src/diagnostico/regressoes-r03.cjs');
// Executa os novos contratos diretamente, incluindo o código de erro esperado.
const ux=require('../src/diagnostico/regressoes-r20.cjs');
const consolidacao=require('../src/diagnostico/regressoes-r30.cjs');
const r45=require('../src/diagnostico/regressoes-r45.cjs');
const r60=require('../src/diagnostico/regressoes-r60.cjs');
const r75=require('../src/diagnostico/regressoes-r75.cjs');
for(const [id,nome,,fn,natureza] of [...rapidos,...completos,...ux.rapidos,...ux.completos,...consolidacao.rapidos,...consolidacao.completos,...r45.rapidos,...r45.completos,...r60.rapidos,...r60.completos,...r75.rapidos,...r75.completos]){
  if(natureza==='NATIVO')continue;
  test(id+' '+nome,async()=>assert.equal(await fn(),true));
}
test('R20: modos preservam IDs históricos, resultados completos e contagens',async()=>{
 for(const [modo,total] of [['rapido',85],['completo',156],['auditoria',164]]){
  const inicio=new Date().toISOString(),r=await executar(modo),json=relatorioDiagnostico(modo,inicio,false,r);
  assert.equal(r.length,total);assert.equal(new Set(r.map(x=>x.id)).size,total);
  assert.equal(contar(r).FAIL,0);assert.equal(Object.values(json.contagem).reduce((a,b)=>a+b,0),total);
  assert.equal(JSON.parse(JSON.stringify(json)).resultados.length,total);
  if(modo==='auditoria')assert.deepEqual(r.filter(x=>x.natureza==='EXTERNO').map(x=>x.id),['D061','D062','D063','D064','D065','D066','D067']);
 }
});
test('R20: cancelamento não converte bloqueios nem testes pendentes em PASS',async()=>{
 const r=await executar('auditoria',()=>true),c=contar(r);
 assert.equal(c.PASS,0);assert.equal(c.BLOQUEADO,7);assert.equal(c.NAO_EXECUTADO,157);assert.ok(r.every(x=>x.evidencia));
});
