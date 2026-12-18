'use strict';
require('fake-indexeddb/auto');
const test=require('node:test'),assert=require('node:assert/strict');
const idb=require('../src/armazenamento/indexeddb.cjs');
const {Repositorio}=require('../src/armazenamento/repositorio.cjs');
const {sinteticos}=require('../src/diagnostico/central.cjs');
const {novoId}=require('../src/nucleo/contratos.cjs');
/** Banco exclusivo por cenário; fake-indexeddb não substitui Chromium. */
async function banco(){return idb.abrirBanco('teste-'+novoId());}
test('Adaptador IDB simulado: restauração aditiva atômica e snapshot anterior',async()=>{
  const db=await banco(),r=new Repositorio(db);await r.desbloquear('senha-ficticia-123');
  const [a,b]=sinteticos(2);await r.restaurar([a]);
  assert.deepEqual(r.simularRestauracao([a,b]),{novos:1,iguais:1,conflitos:0,total:2});
  await r.restaurar([a,b]);assert.equal(r.exportar().length,2);
  const dia=(await r.diasSnapshot()).find(x=>x.includes('pre-restauro'));assert.ok(dia);
  assert.deepEqual(await r.abrirSnapshot(dia),[a]);
  assert.equal(r.simularRestauracao([{...a,dados:{...a.dados,nome:'Divergente'}}]).conflitos,1);
  await assert.rejects(r.restaurar([{...a,dados:{...a.dados,nome:'Divergente'}}]),{codigo:'CONFLITO'});
  assert.equal(r.exportar().length,2);db.close();
});
test('Adaptador IDB: falha de conflito não grava snapshot nem alteração',async()=>{
  const db=await banco(),r=new Repositorio(db),outro=new Repositorio(db);
  await r.desbloquear('senha-ficticia-123');await outro.desbloquear('senha-ficticia-123');
  const [a,b]=sinteticos(2);await r.restaurar([a]);
  await assert.rejects(outro.restaurar([b]),{codigo:'CONFLITO'});
  assert.equal((await idb.ler(db)).registros.length,1);db.close();
});
test('Migração do esquema 1 para 2 preserva os registros',async()=>{
  const nome='mig-'+novoId();
  const antigo=await new Promise((resolve,reject)=>{const req=indexedDB.open(nome,1);req.onupgradeneeded=()=>{req.result.createObjectStore('meta');req.result.createObjectStore('registros',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const tx=antigo.transaction('registros','readwrite');tx.objectStore('registros').put({id:'sintetico',valor:1});
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject;});antigo.close();
  const db=await idb.abrirBanco(nome);assert.equal(db.version,2);assert.ok(db.objectStoreNames.contains('snapshots'));assert.equal((await idb.ler(db)).registros[0].valor,1);db.close();
});
test('QuotaExceededError traduzido sem ocultar demais falhas',()=>{
  const e=new DOMException('Quota exhausted','QuotaExceededError');
  assert.equal(idb.erroPersistencia(e).codigo,'QUOTA');
  const outro=new DOMException('Invalid','DataError');
  assert.equal(idb.erroPersistencia(outro),outro);
});
