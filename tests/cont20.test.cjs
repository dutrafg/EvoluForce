'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {normalizarModo}=require('../src/interface/aparencia.cjs');
const {prioridadeInicio,posicaoRascunho}=require('../src/interface/dashboard-ui.cjs');
const {html,validarCanal}=require('../tools/build.cjs');
const {catalogo,diagnostico}=require('../src/diagnostico.cjs');
test('CONT18: preferência visual normaliza valores desconhecidos sem mudar contratos',()=>{
 for(const v of [undefined,null,{},'essencial','invalido'])assert.equal(normalizarModo(v),'essencial');
 assert.equal(normalizarModo('avancado'),'avancado');
});
test('CONT20: prioridade não apresenta base fechada ou rascunho como nova sessão',()=>{
 assert.equal(prioridadeInicio(false,true,true,2,3),'acesso');
 assert.equal(prioridadeInicio(true,true,true,2,3),'retomar');
 assert.equal(prioridadeInicio(true,false,true,2,3),'protecao');
 assert.equal(prioridadeInicio(true,false,false,2,3),'reavaliar');
 assert.equal(prioridadeInicio(true,false,true,0,0),'cadastro');
 assert.equal(prioridadeInicio(true,false,false,0,3),'nova');
});
test('CONT20: posição do rascunho segue as etapas realmente habilitadas',()=>{
 assert.deepEqual(posicaoRascunho({etapas:'000110111110',etapaRascunho:'6'}),{posicao:3,total:10});
 assert.deepEqual(posicaoRascunho({etapas:'000000000000',etapaRascunho:'14'}),{posicao:3,total:3});
 assert.deepEqual(posicaoRascunho({etapas:'000000000000',etapaRascunho:'99'}),{posicao:1,total:3});
});
test('CONT17–20: escala e modos aparecem em ambos canais e a produção segue bloqueada',()=>{
 for(const canal of ['inspecao','candidato']){
  const doc=html(false,false,canal),css=doc.split('<style>')[1].split('</style>')[0];
  for(const t of ['xs','sm','md','lg','xl','2xl'])assert.match(css,new RegExp('--t-'+t+':'));
  assert.match(doc,/id="modo-interface"/);assert.match(doc,/data-modo="essencial"/);
  assert.match(doc,/id="run"/);assert.match(doc,/somente dados fictícios/);
  assert.doesNotMatch(css,/:has\s*\(/);
 }
 assert.throws(()=>validarCanal('producao'),/BUILD_PRODUCAO_NAO_HOMOLOGADA/);
});
test('CONT20: nenhum contrato do diagnóstico CONT16 foi removido ou renomeado',()=>{
 const casos=catalogo().slice(0,489).map(([id,nome])=>[id,nome]);
 assert.equal(createHash('sha256').update(JSON.stringify(casos)).digest('hex'),'217ddaf30e86f3fc3c41ec5c3bb93594d0608b7ae24913cff4f8b6f6aae4b654');
 const d=diagnostico();assert.equal(d.fail,0);assert.ok(d.pass>=491);
});
