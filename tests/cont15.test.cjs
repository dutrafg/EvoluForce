'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {paginar}=require('../src/interface/avaliados/lista.cjs');
const {catalogo,diagnostico}=require('../src/diagnostico.cjs');
const {html,validarCanal}=require('../tools/build.cjs');

test('CONT15: paginação limita o índice ao reduzir registros e não ultrapassa última página',()=>{
 assert.deepEqual(paginar(51,1),{paginas:2,indice:1,inicio:50,fim:100});
 assert.deepEqual(paginar(50,1),{paginas:1,indice:0,inicio:0,fim:50});
 assert.deepEqual(paginar(0,3),{paginas:1,indice:0,inicio:0,fim:50});
 assert.equal(paginar(100,-1).indice,0);assert.equal(paginar(101,100).indice,2);
});
test('CONT15: componentes de lista, backup e piloto não criam sessão persistente paralela',()=>{
 for(const [arquivo,funcao] of [['listagem-ui','criarListagem'],['backup-ui','criarBackup'],['ensaio-ui','criarEnsaio']]){
  const local='../src/interface/avaliados/'+arquivo+'.cjs';
  assert.equal(typeof require(local)[funcao],'function');
  assert.doesNotMatch(fs.readFileSync(require.resolve(local),'utf8'),/\b(?:abrirBanco|abrirServico|abrirServicoIncremental|indexedDB)\s*\(/);
 }
});
test('CONT15: consolidação física preserva regras de segurança e bloqueio de produção',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../tools/estilos.css'),'utf8');
 assert.equal((css.match(/@media --ef-compacto/g)||[]).length,5);
 assert.doesNotMatch(html().split('<style>')[1].split('</style>')[0],/:has\s*\(/);
 assert.throws(()=>validarCanal('producao'),/BUILD_PRODUCAO_NAO_HOMOLOGADA/);
});
test('CONT15: 487 contratos históricos preservam identidade e ordem',()=>{
 const anteriores=catalogo().slice(0,487).map(([id,nome])=>[id,nome]);
 assert.equal(createHash('sha256').update(JSON.stringify(anteriores)).digest('hex'),'9200a0d1d82826fbdd46225eddd95fd70015b57165b58fd51208169d8b1af9e0');
 const d=diagnostico();assert.equal(d.pass,488);assert.equal(d.fail,0);
});

test('CONT15: servidor de ensaio aceita a revisão CONT e recusa injeção na versão do worker',()=>{
 const {revisaoValida}=require('../tools/servidor.cjs');
 assert.equal(revisaoValida('0.20.49-cont.15'),true);
 assert.equal(revisaoValida('0.20.49-cont.16'),true);
 assert.equal(revisaoValida('0.20.49'),true);
 assert.equal(revisaoValida("0.20.49';throw Error()"),false);
 assert.equal(revisaoValida('1.2.3\n'),false);
 assert.equal(revisaoValida('...'),false);
});
