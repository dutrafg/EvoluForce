'use strict';
require('fake-indexeddb/auto');
const test=require('node:test'),assert=require('node:assert/strict');
const {validarRegistros,Repositorio}=require('../src/armazenamento/repositorio.cjs');
const {sinteticos}=require('../src/diagnostico/central.cjs');
const {novoId}=require('../src/nucleo/contratos.cjs');
const {sessao}=require('../src/sessoes/contrato.cjs');
const {cadastro}=require('../src/avaliados/cadastro.cjs');
const {equipamento}=require('../src/equipamentos/contrato.cjs');
const idb=require('../src/armazenamento/indexeddb.cjs');
const backup=require('../src/backup/arquivo.cjs');
const senha='senha-ficticia-123';

/** Exercita a rejeição de formas que nunca seriam geradas pelo fluxo normal. */
test('R11: importação rejeita reservas proibidas e campos desconhecidos',()=>{
  const [a]=sinteticos(1);
  for(const tipo of ['sessao','equipamento'])assert.throws(()=>validarRegistros([{id:novoId(),tipo,rev:1,excluido:true,dados:null}]),{codigo:'RETENCAO'});
  assert.throws(()=>validarRegistros([{...a,extra:true}]),{codigo:'REGISTRO'});
  assert.throws(()=>validarRegistros([{...a,excluido:true,dados:null,historico:[]}]),{codigo:'RETENCAO'});
});
test('R11: contratos recusam objetos inválidos e coleções substituídas por lista',()=>{
  for(const entrada of [null,[],47,'texto'])for(const fn of [sessao,cadastro,equipamento])assert.throws(()=>fn(entrada),{codigo:'REGISTRO'});
  const base={avaliadoId:novoId(),data:'2025-01-01',modelo:'observacional',estado:'rascunho'};
  assert.throws(()=>sessao({...base,resultados:[]}),{codigo:'REGISTRO'});
  assert.throws(()=>sessao({...base,testeIds:[]}),{codigo:'REGISTRO'});
  assert.throws(()=>sessao({...base,equipamento:{tipo:'outro',nome:'Teste',edicao:'A',rev:1}}),{codigo:'EQUIPAMENTO'});
});
test('R11: backup congela entrada antes da derivação criptográfica',async()=>{
  const dados=sinteticos(2),original=structuredClone(dados);
  const tarefa=backup.exportar(dados,senha);dados[0].dados.nome='Mutação externa';dados.pop();
  assert.deepEqual(await backup.importar(await tarefa,senha),original);
});
test('R11: backup completo 50.000 registros autentica e recupera conteúdo',async()=>{
  const dados=sinteticos(50000),arquivo=await backup.exportar(dados,senha);
  assert.deepEqual(await backup.importar(arquivo,senha),dados);
});
test('R11: lote de gravação congela a entrada antes de cifrar',async()=>{
  const db=await idb.abrirBanco('r11-'+novoId()),repo=new Repositorio(db);
  await repo.desbloquear(senha);
  const dados=sinteticos(2),mudancas=dados.map(a=>({...a,rev:0})),original=structuredClone(dados);
  const tarefa=repo.salvar(mudancas);mudancas[1].dados.nome='Mutação externa';mudancas.pop();
  await tarefa;
  assert.deepEqual(repo.exportar(),original);
  assert.equal((await repo.verificarIntegridade()).estado,'PASS');
  repo.bloquear();db.close();
});
test('R11: revisão adulterada não desbloqueia o cofre',async()=>{
  const db=await idb.abrirBanco('r11-'+novoId()),repo=new Repositorio(db);
  await repo.desbloquear(senha);const {meta}=await idb.ler(db);
  await idb.gravar(db,meta.revisao,{...meta,revisao:-1},[]);
  repo.bloquear();
  await assert.rejects(repo.desbloquear(senha),{codigo:'INTEGRIDADE'});
  assert.throws(()=>repo.exportar(),{codigo:'BLOQUEADO'});db.close();
});
