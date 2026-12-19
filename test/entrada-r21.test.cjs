'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('fake-indexeddb/auto');
const {Repositorio}=require('../src/armazenamento/repositorio.cjs');
const idb=require('../src/armazenamento/indexeddb.cjs');
const {cadastro}=require('../src/avaliados/cadastro.cjs');
/** Instalações e migrações isoladas, sem tocar dados do usuário. */
test('R21 entrada direta concorrente cria uma única chave não exportável',async()=>{
  const nome='r21-'+crypto.randomUUID(),a=new Repositorio(await idb.abrirBanco(nome)),b=new Repositorio(await idb.abrirBanco(nome));
  assert.deepEqual(await Promise.all([a.abrirLocal(),b.abrirLocal()]),['aberto','aberto']);
  const id=a.gerarId();await a.salvar([{id,tipo:'avaliado',rev:0,dados:cadastro({nome:'Pessoa fictícia',nascimento:'1980-01-01'})}]);
  b.bloquear();assert.equal(await b.abrirLocal(),'aberto');assert.equal(b.obter(id).dados.nome,'Pessoa fictícia');
  assert.equal(b.chaveAtiva().extractable,false);assert.equal(b.meta.modoEntrada,'local');a.db.close();b.db.close();
});
test('R21 migração autentica senha antiga e preserva envelopes e snapshots',async()=>{
  const db=await idb.abrirBanco('r21-'+crypto.randomUUID()),r=new Repositorio(db),senha='senha-antiga-ficticia';
  await r.desbloquear(senha);const id=r.gerarId();
  await r.salvar([{id,tipo:'avaliado',rev:0,dados:cadastro({nome:'Pessoa fictícia',nascimento:'1980-01-01'})}]);
  const dias=await r.diasSnapshot(),antes=await idb.ler(db);r.bloquear();
  assert.equal(await r.abrirLocal(),'senha-legada');await assert.rejects(r.abrirLocal('senha-incorreta-123'));
  assert.deepEqual(await idb.ler(db),antes);assert.equal(await r.abrirLocal(senha),'aberto');
  const depois=await idb.ler(db);assert.equal(depois.meta.revisao,antes.meta.revisao+1);assert.deepEqual(depois.registros,antes.registros);
  r.bloquear();assert.equal(await r.abrirLocal(),'aberto');assert.equal(r.obter(id).dados.nome,'Pessoa fictícia');
  assert.equal((await r.abrirSnapshot(dias[0]))[0].id,id);
  assert.equal((await r.verificarIntegridade()).estado,'PASS');db.close();
});
test('R21 chave local ausente nunca reinicializa banco',async()=>{
  const db=await idb.abrirBanco('r21-'+crypto.randomUUID()),r=new Repositorio(db);
  await r.abrirLocal();r.bloquear();const a=await idb.ler(db);
  const meta={...a.meta,chaveLocal:null};await idb.gravar(db,a.meta.revisao,meta,[]);
  await assert.rejects(r.abrirLocal(),/Chave local indisponível/);assert.deepEqual(await idb.ler(db),{meta,registros:[]});db.close();
});
